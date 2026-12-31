import * as THREE from "three";

/**
 * Pure all-quad closed manifold mesh container used prior to GPU triangulation.
 * Every face is strictly a 4-vertex quad `[a, b, c, d]` in counter-clockwise outward order.
 */
export interface QuadMesh {
  positions: number[]; // flat [x, y, z, ...]
  uvs: number[];       // flat [u, v, ...]
  colors: number[];    // flat [r, g, b, ...]
  quads: number[];     // flat [a, b, c, d, ...]
}

export interface ClosedLoftQuadOptions {
  /** Number of longitudinal rings (station count = ringsX + 1). Must be >= 2. */
  ringsX: number;
  /** Number of radial quads per closed ring. Automatically snapped to even >= 8. */
  radialQuads: number;
  /** Flat positions array of size `(ringsX + 1) * radialQuads * 3` (welded seam, NO duplicate j=radialQuads column). */
  positions: Float32Array | number[];
  /** Flat UV array of size `(ringsX + 1) * radialQuads * 2`. */
  uvs: Float32Array | number[];
  /** Flat RGB color array of size `(ringsX + 1) * radialQuads * 3`. */
  colors: Float32Array | number[];
  /** Outward dome bulge (mm) added to end-cap rings to eliminate flat end walls before subdivision. */
  endCapBulgeMm?: number;
}

/**
 * Builds a 100% watertight, pole-free ALL-QUAD closed manifold mesh from a lofted tube
 * of welded rings.
 *
 * Key topological guarantees:
 * - Zero triangle-fan poles at the bowl head point or handle end (uses a structured
 *   `M - 1` strip of quads per cap connecting the upper arc directly to the lower arc).
 * - Zero duplicate seam vertices so Catmull-Clark sees a true closed genus-0 manifold.
 * - Intended to be paired with half-step radial angles `theta = (j + 0.5) * 2*PI / R`
 *   so no vertices collide or pinch on the extreme lateral rims (`theta = 0` / `PI`).
 */
export function buildPoleFreeClosedQuadMesh(opts: ClosedLoftQuadOptions): QuadMesh {
  const S = Math.max(2, Math.round(opts.ringsX));
  let R = Math.max(8, Math.round(opts.radialQuads));
  if (R % 2 !== 0) R += 1;
  const M = R >> 1;

  const positions = Array.from(opts.positions);
  const uvs = Array.from(opts.uvs);
  const colors = Array.from(opts.colors);
  const quads: number[] = [];

  // 1) Body quad tube (exact outward CCW winding when theta increases +Z across top)
  for (let i = 0; i < S; i++) {
    const r0 = i * R;
    const r1 = (i + 1) * R;
    for (let j = 0; j < R; j++) {
      const jNext = (j + 1) % R;
      const a = r0 + j;
      const b = r1 + j;
      const c = r1 + jNext;
      const d = r0 + jNext;
      quads.push(a, d, c, b);
    }
  }

  // Helper to optionally inset an intermediate pillowed quad ring at either end
  // so rounded bowl head points & handle butts smoothly close without sharp creases.
  const bulge = Math.max(0, opts.endCapBulgeMm ?? 0);

  const appendCap = (ringStartIdx: number, isEndCap: boolean) => {
    let activeBase = ringStartIdx;

    if (bulge > 0.02) {
      // Compute ring centroid and average outward axis
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let j = 0; j < R; j++) {
        const p = (ringStartIdx + j) * 3;
        cx += positions[p];
        cy += positions[p + 1];
        cz += positions[p + 2];
      }
      cx /= R;
      cy /= R;
      cz /= R;

      // Inset 1 rounded quad ring before bridging (eliminates boxy edges & adds rounded tip thickness)
      const dirX = isEndCap ? 1 : -1;
      const insetBase = Math.floor(positions.length / 3);
      for (let j = 0; j < R; j++) {
        const src = ringStartIdx + j;
        const p = src * 3;
        const u = src * 2;
        const shrink = 0.56;
        positions.push(
          positions[p] + dirX * bulge,
          cy + (positions[p + 1] - cy) * shrink,
          cz + (positions[p + 2] - cz) * shrink
        );
        uvs.push(uvs[u], uvs[u + 1]);
        colors.push(colors[p], colors[p + 1], colors[p + 2]);
      }

      // Connect outer ring to inset ring with R pure quads
      for (let j = 0; j < R; j++) {
        const jNext = (j + 1) % R;
        const a = ringStartIdx + j;
        const b = ringStartIdx + jNext;
        const c = insetBase + jNext;
        const d = insetBase + j;
        if (isEndCap) {
          quads.push(a, b, c, d);
        } else {
          quads.push(a, d, c, b);
        }
      }
      activeBase = insetBase;
    }

    // Pole-free all-quad strip cap: pairs upper arc [0..M-1] directly with lower arc [R-1..M]
    // Zero central pole vertex, zero triangles, only M-1 clean quads!
    for (let k = 0; k < M - 1; k++) {
      const t0 = activeBase + k;
      const t1 = activeBase + k + 1;
      const b0 = activeBase + (R - 1 - k);
      const b1 = activeBase + (R - 2 - k);
      if (isEndCap) {
        // Outward +X normal
        quads.push(t0, t1, b1, b0);
      } else {
        // Outward -X normal
        quads.push(t0, b0, b1, t1);
      }
    }
  };

  // Start cap (head tip, outward -X) & End cap (handle butt, outward +X)
  appendCap(0, false);
  appendCap(S * R, true);

  return { positions, uvs, colors, quads };
}

/**
 * Performs one exact Catmull-Clark quad subdivision pass on a closed all-quad mesh.
 * - Replaces every quad with 4 smooth child quads (pure-quad invariant preserved 100%).
 * - Every newly inserted vertex has ideal valence 4 (interior of quads & edge midpoints).
 * - Smoothly relaxes high-curvature areas (rounded bowl rim, head point, handle end)
 *   into a C2-continuous organic surface with zero pinching or pole artifacts.
 */
export function subdivideCatmullClark(mesh: QuadMesh): QuadMesh {
  const { positions, uvs, colors, quads } = mesh;
  const origVertCount = Math.floor(positions.length / 3);
  const faceCount = Math.floor(quads.length / 4);

  const outPos: number[] = new Array(origVertCount * 3).fill(0);
  const outUv: number[] = new Array(origVertCount * 2).fill(0);
  const outCol: number[] = new Array(origVertCount * 3).fill(0);

  // 1) Face points (centroid of each quad)
  const facePointStart = origVertCount;
  for (let f = 0; f < faceCount; f++) {
    const q0 = quads[f * 4];
    const q1 = quads[f * 4 + 1];
    const q2 = quads[f * 4 + 2];
    const q3 = quads[f * 4 + 3];
    const fx = (positions[q0 * 3] + positions[q1 * 3] + positions[q2 * 3] + positions[q3 * 3]) * 0.25;
    const fy = (positions[q0 * 3 + 1] + positions[q1 * 3 + 1] + positions[q2 * 3 + 1] + positions[q3 * 3 + 1]) * 0.25;
    const fz = (positions[q0 * 3 + 2] + positions[q1 * 3 + 2] + positions[q2 * 3 + 2] + positions[q3 * 3 + 2]) * 0.25;
    outPos.push(fx, fy, fz);

    outUv.push(
      (uvs[q0 * 2] + uvs[q1 * 2] + uvs[q2 * 2] + uvs[q3 * 2]) * 0.25,
      (uvs[q0 * 2 + 1] + uvs[q1 * 2 + 1] + uvs[q2 * 2 + 1] + uvs[q3 * 2 + 1]) * 0.25
    );
    outCol.push(
      (colors[q0 * 3] + colors[q1 * 3] + colors[q2 * 3] + colors[q3 * 3]) * 0.25,
      (colors[q0 * 3 + 1] + colors[q1 * 3 + 1] + colors[q2 * 3 + 1] + colors[q3 * 3 + 1]) * 0.25,
      (colors[q0 * 3 + 2] + colors[q1 * 3 + 2] + colors[q2 * 3 + 2] + colors[q3 * 3 + 2]) * 0.25
    );
  }

  // 2) Edge table (numeric key safe for up to 1,048,576 vertices)
  interface EdgeRec {
    a: number;
    b: number;
    f0: number;
    f1: number; // -1 if boundary
    edgeVertIdx: number;
  }
  const edgeMap = new Map<number, EdgeRec>();
  const edges: EdgeRec[] = [];
  const STRIDE = 1048576; // 2^20
  const getEdgeKey = (a: number, b: number) => (a < b ? a * STRIDE + b : b * STRIDE + a);

  const vertFaceSum = new Float64Array(origVertCount * 3);
  const vertEdgeMidSum = new Float64Array(origVertCount * 3);
  const vertUvSum = new Float64Array(origVertCount * 2);
  const vertColSum = new Float64Array(origVertCount * 3);
  const vertValence = new Int32Array(origVertCount);

  for (let f = 0; f < faceCount; f++) {
    const fpIdx = facePointStart + f;
    const fx = outPos[fpIdx * 3];
    const fy = outPos[fpIdx * 3 + 1];
    const fz = outPos[fpIdx * 3 + 2];

    for (let e = 0; e < 4; e++) {
      const va = quads[f * 4 + e];
      const vb = quads[f * 4 + ((e + 1) & 3)];

      vertFaceSum[va * 3] += fx;
      vertFaceSum[va * 3 + 1] += fy;
      vertFaceSum[va * 3 + 2] += fz;
      vertValence[va]++;

      const key = getEdgeKey(va, vb);
      let rec = edgeMap.get(key);
      if (!rec) {
        rec = { a: va, b: vb, f0: f, f1: -1, edgeVertIdx: -1 };
        edgeMap.set(key, rec);
        edges.push(rec);
      } else {
        rec.f1 = f;
      }
    }
  }

  // 3) Create edge points & accumulate edge midpoint averages per original vertex
  const vertEdgeCount = new Int32Array(origVertCount);
  for (let i = 0; i < edges.length; i++) {
    const rec = edges[i];
    const { a, b, f0, f1 } = rec;
    const mx = (positions[a * 3] + positions[b * 3]) * 0.5;
    const my = (positions[a * 3 + 1] + positions[b * 3 + 1]) * 0.5;
    const mz = (positions[a * 3 + 2] + positions[b * 3 + 2]) * 0.5;

    let ex = mx;
    let ey = my;
    let ez = mz;
    if (f1 >= 0) {
      const fp0 = facePointStart + f0;
      const fp1 = facePointStart + f1;
      ex = (positions[a * 3] + positions[b * 3] + outPos[fp0 * 3] + outPos[fp1 * 3]) * 0.25;
      ey = (positions[a * 3 + 1] + positions[b * 3 + 1] + outPos[fp0 * 3 + 1] + outPos[fp1 * 3 + 1]) * 0.25;
      ez = (positions[a * 3 + 2] + positions[b * 3 + 2] + outPos[fp0 * 3 + 2] + outPos[fp1 * 3 + 2]) * 0.25;
    }

    rec.edgeVertIdx = Math.floor(outPos.length / 3);
    outPos.push(ex, ey, ez);
    outUv.push(
      (uvs[a * 2] + uvs[b * 2]) * 0.5,
      (uvs[a * 2 + 1] + uvs[b * 2 + 1]) * 0.5
    );
    outCol.push(
      (colors[a * 3] + colors[b * 3]) * 0.5,
      (colors[a * 3 + 1] + colors[b * 3 + 1]) * 0.5,
      (colors[a * 3 + 2] + colors[b * 3 + 2]) * 0.5
    );

    vertEdgeMidSum[a * 3] += mx;
    vertEdgeMidSum[a * 3 + 1] += my;
    vertEdgeMidSum[a * 3 + 2] += mz;
    vertEdgeCount[a]++;

    vertEdgeMidSum[b * 3] += mx;
    vertEdgeMidSum[b * 3 + 1] += my;
    vertEdgeMidSum[b * 3 + 2] += mz;
    vertEdgeCount[b]++;

    vertUvSum[a * 2] += uvs[a * 2];
    vertUvSum[a * 2 + 1] += uvs[a * 2 + 1];
    vertUvSum[b * 2] += uvs[b * 2];
    vertUvSum[b * 2 + 1] += uvs[b * 2 + 1];

    vertColSum[a * 3] += colors[a * 3];
    vertColSum[a * 3 + 1] += colors[a * 3 + 1];
    vertColSum[a * 3 + 2] += colors[a * 3 + 2];
    vertColSum[b * 3] += colors[b * 3];
    vertColSum[b * 3 + 1] += colors[b * 3 + 1];
    vertColSum[b * 3 + 2] += colors[b * 3 + 2];
  }

  // 4) Update original vertices using exact Catmull-Clark rule: (F + 2R + (n-3)P) / n
  for (let v = 0; v < origVertCount; v++) {
    const n = vertValence[v];
    const ec = vertEdgeCount[v];
    if (n >= 3 && ec === n) {
      const fx = vertFaceSum[v * 3] / n;
      const fy = vertFaceSum[v * 3 + 1] / n;
      const fz = vertFaceSum[v * 3 + 2] / n;
      const rx = vertEdgeMidSum[v * 3] / ec;
      const ry = vertEdgeMidSum[v * 3 + 1] / ec;
      const rz = vertEdgeMidSum[v * 3 + 2] / ec;
      const px = positions[v * 3];
      const py = positions[v * 3 + 1];
      const pz = positions[v * 3 + 2];
      outPos[v * 3] = (fx + 2 * rx + (n - 3) * px) / n;
      outPos[v * 3 + 1] = (fy + 2 * ry + (n - 3) * py) / n;
      outPos[v * 3 + 2] = (fz + 2 * rz + (n - 3) * pz) / n;
    } else {
      outPos[v * 3] = positions[v * 3];
      outPos[v * 3 + 1] = positions[v * 3 + 1];
      outPos[v * 3 + 2] = positions[v * 3 + 2];
    }
    outUv[v * 2] = uvs[v * 2];
    outUv[v * 2 + 1] = uvs[v * 2 + 1];
    outCol[v * 3] = colors[v * 3];
    outCol[v * 3 + 1] = colors[v * 3 + 1];
    outCol[v * 3 + 2] = colors[v * 3 + 2];
  }

  // 5) Emit 4 child quads per parent quad (preserving exact outward CCW winding)
  const outQuads: number[] = new Array(faceCount * 16);
  let qPtr = 0;
  for (let f = 0; f < faceCount; f++) {
    const v0 = quads[f * 4];
    const v1 = quads[f * 4 + 1];
    const v2 = quads[f * 4 + 2];
    const v3 = quads[f * 4 + 3];
    const fp = facePointStart + f;
    const e01 = edgeMap.get(getEdgeKey(v0, v1))!.edgeVertIdx;
    const e12 = edgeMap.get(getEdgeKey(v1, v2))!.edgeVertIdx;
    const e23 = edgeMap.get(getEdgeKey(v2, v3))!.edgeVertIdx;
    const e30 = edgeMap.get(getEdgeKey(v3, v0))!.edgeVertIdx;

    outQuads[qPtr++] = v0;  outQuads[qPtr++] = e01; outQuads[qPtr++] = fp; outQuads[qPtr++] = e30;
    outQuads[qPtr++] = v1;  outQuads[qPtr++] = e12; outQuads[qPtr++] = fp; outQuads[qPtr++] = e01;
    outQuads[qPtr++] = v2;  outQuads[qPtr++] = e23; outQuads[qPtr++] = fp; outQuads[qPtr++] = e12;
    outQuads[qPtr++] = v3;  outQuads[qPtr++] = e30; outQuads[qPtr++] = fp; outQuads[qPtr++] = e23;
  }

  return { positions: outPos, uvs: outUv, colors: outCol, quads: outQuads };
}

/**
 * Triangulates a pure-quad mesh into a Three.js BufferGeometry and attaches
 * exact pure-quad wireframe edge segments (`geometry.userData.quadEdges`) so overlays
 * never display diagonal triangulation clutter or high-valence poles.
 */
export function quadMeshToBufferGeometry(
  mesh: QuadMesh,
  subdivLevels: number
): {
  geometry: THREE.BufferGeometry;
  quadCount: number;
  edgeCount: number;
  avgEdgeMm: number;
  quadAspectScore: number;
  maxValence: number;
} {
  const { positions, uvs, colors, quads } = mesh;
  const vertCount = Math.floor(positions.length / 3);
  const quadCount = Math.floor(quads.length / 4);

  // Use shorter diagonal for each quad so curved spoon bowl dishes shade cleanly with minimal twist
  const indices = new Uint32Array(quadCount * 6);
  const edgeSet = new Set<number>();
  const edgeLines: number[] = [];
  const valence = new Int32Array(vertCount);
  const STRIDE = 1048576;

  let edgeLenSum = 0;
  let aspectSum = 0;
  let quadSamples = 0;
  const sampleStep = Math.max(1, Math.floor(quadCount / 900));

  for (let q = 0; q < quadCount; q++) {
    const a = quads[q * 4];
    const b = quads[q * 4 + 1];
    const c = quads[q * 4 + 2];
    const d = quads[q * 4 + 3];

    valence[a]++;
    valence[b]++;
    valence[c]++;
    valence[d]++;

    // Split along shorter diagonal (a-c vs b-d)
    const dac2 =
      (positions[a * 3] - positions[c * 3]) ** 2 +
      (positions[a * 3 + 1] - positions[c * 3 + 1]) ** 2 +
      (positions[a * 3 + 2] - positions[c * 3 + 2]) ** 2;
    const dbd2 =
      (positions[b * 3] - positions[d * 3]) ** 2 +
      (positions[b * 3 + 1] - positions[d * 3 + 1]) ** 2 +
      (positions[b * 3 + 2] - positions[d * 3 + 2]) ** 2;

    const iOff = q * 6;
    if (dac2 <= dbd2) {
      indices[iOff] = a; indices[iOff + 1] = b; indices[iOff + 2] = c;
      indices[iOff + 3] = a; indices[iOff + 4] = c; indices[iOff + 5] = d;
    } else {
      indices[iOff] = a; indices[iOff + 1] = b; indices[iOff + 2] = d;
      indices[iOff + 3] = b; indices[iOff + 4] = c; indices[iOff + 5] = d;
    }

    // Collect unique quad perimeter edges (omitting diagonals!)
    const pairs: Array<[number, number]> = [
      [a, b],
      [b, c],
      [c, d],
      [d, a],
    ];
    for (let p = 0; p < 4; p++) {
      const u = pairs[p][0];
      const v = pairs[p][1];
      const key = u < v ? u * STRIDE + v : v * STRIDE + u;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edgeLines.push(
          positions[u * 3], positions[u * 3 + 1], positions[u * 3 + 2],
          positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]
        );
      }
    }

    if (q % sampleStep === 0) {
      const du = Math.hypot(
        positions[b * 3] - positions[a * 3],
        positions[b * 3 + 1] - positions[a * 3 + 1],
        positions[b * 3 + 2] - positions[a * 3 + 2]
      );
      const dv = Math.hypot(
        positions[d * 3] - positions[a * 3],
        positions[d * 3 + 1] - positions[a * 3 + 1],
        positions[d * 3 + 2] - positions[a * 3 + 2]
      );
      if (du > 1e-4 && dv > 1e-4) {
        edgeLenSum += 0.5 * (du + dv);
        aspectSum += Math.min(du, dv) / Math.max(du, dv);
        quadSamples++;
      }
    }
  }

  let maxValence = 0;
  for (let v = 0; v < vertCount; v++) {
    if (valence[v] > maxValence) maxValence = valence[v];
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  geometry.userData.quadSubdiv = {
    source: "catmull-clark",
    levels: subdivLevels,
    quadCount,
    maxValence,
    poleFreeCaps: true,
  };
  geometry.userData.quadEdges = new Float32Array(edgeLines);

  return {
    geometry,
    quadCount,
    edgeCount: edgeSet.size,
    avgEdgeMm: quadSamples > 0 ? Number((edgeLenSum / quadSamples).toFixed(2)) : 0,
    quadAspectScore: quadSamples > 0 ? Math.round((aspectSum / quadSamples) * 100) : 0,
    maxValence,
  };
}

/**
 * Verifies closed manifold quad-mesh topology invariants (useful for diagnostics & tests).
 */
export function auditQuadMeshTopology(mesh: QuadMesh): {
  vertices: number;
  quads: number;
  edges: number;
  openEdges: number;
  nonManifoldEdges: number;
  maxValence: number;
  minValence: number;
  signedVolume: number;
  degenerateQuads: number;
} {
  const { positions, quads } = mesh;
  const vertCount = Math.floor(positions.length / 3);
  const quadCount = Math.floor(quads.length / 4);
  const edgeCounts = new Map<number, number>();
  const valence = new Int32Array(vertCount);
  const STRIDE = 1048576;
  let signedVolume = 0;
  let degenerateQuads = 0;

  const triVol = (a: number, b: number, c: number) => {
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const bx = positions[b * 3], by = positions[b * 3 + 1], bz = positions[b * 3 + 2];
    const cx = positions[c * 3], cy = positions[c * 3 + 1], cz = positions[c * 3 + 2];
    return (
      (ax * (by * cz - bz * cy) +
        ay * (bz * cx - bx * cz) +
        az * (bx * cy - by * cx)) /
      6
    );
  };

  for (let q = 0; q < quadCount; q++) {
    const a = quads[q * 4];
    const b = quads[q * 4 + 1];
    const c = quads[q * 4 + 2];
    const d = quads[q * 4 + 3];
    valence[a]++; valence[b]++; valence[c]++; valence[d]++;

    const pairs: Array<[number, number]> = [[a, b], [b, c], [c, d], [d, a]];
    let badEdge = false;
    for (let p = 0; p < 4; p++) {
      const u = pairs[p][0];
      const v = pairs[p][1];
      const key = u < v ? u * STRIDE + v : v * STRIDE + u;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
      const len = Math.hypot(
        positions[u * 3] - positions[v * 3],
        positions[u * 3 + 1] - positions[v * 3 + 1],
        positions[u * 3 + 2] - positions[v * 3 + 2]
      );
      if (len < 1e-4) badEdge = true;
    }
    if (badEdge) degenerateQuads++;
    signedVolume += triVol(a, b, c) + triVol(a, c, d);
  }

  let openEdges = 0;
  let nonManifoldEdges = 0;
  edgeCounts.forEach((cnt) => {
    if (cnt === 1) openEdges++;
    else if (cnt > 2) nonManifoldEdges++;
  });

  let maxValence = 0;
  let minValence = Infinity;
  for (let v = 0; v < vertCount; v++) {
    if (valence[v] > maxValence) maxValence = valence[v];
    if (valence[v] < minValence) minValence = valence[v];
  }

  return {
    vertices: vertCount,
    quads: quadCount,
    edges: edgeCounts.size,
    openEdges,
    nonManifoldEdges,
    maxValence,
    minValence: Number.isFinite(minValence) ? minValence : 0,
    signedVolume,
    degenerateQuads,
  };
}
