import * as THREE from "three";

export interface TopoMeshOverlayOptions {
  bandCount: number; // 6..24 elevation iso-contour bands
  showQuadFlow: boolean;
  showEdgeSeam: boolean;
  isLightStage: boolean;
  isWarmMineral: boolean;
}

/**
 * Builds crisp single-draw-call topological visualization lines directly from a sculpted
 * BufferGeometry:
 * 1. Exact triangle-plane marching iso-elevation contour loops
 * 2. Clean translucent quad-flow mesh topology overlay
 * 3. Sharp silhouette rim/bevel edge seam highlight
 */
export function createTopoMeshOverlayGroup(
  geometry: THREE.BufferGeometry,
  options: TopoMeshOverlayOptions
): THREE.Group {
  const group = new THREE.Group();
  group.name = "topomesh_overlay";

  const pos = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!pos || pos.count === 0) return group;

  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const minY = bb ? bb.min.y : -10;
  const maxY = bb ? bb.max.y : 10;
  const spanY = Math.max(2, maxY - minY);

  // 1. Subtle structural quad-flow topology read (prefers exact Catmull-Clark pure-quad edges, including pole-free end caps)
  if (options.showQuadFlow) {
    const quadEdges = geometry.userData?.quadEdges as Float32Array | undefined;
    const topoGrid = geometry.userData?.topoGrid as
      | { segmentsX: number; segmentsRadial: number }
      | undefined;
    const densityFade = Math.max(0.08, Math.min(0.28, 22 / Math.sqrt(Math.max(100, pos.count))));
    const baseOpacity = options.isLightStage ? densityFade * 0.9 : densityFade * 1.1;

    let wfGeo: THREE.BufferGeometry;
    if (quadEdges && quadEdges.length >= 6) {
      wfGeo = new THREE.BufferGeometry();
      wfGeo.setAttribute("position", new THREE.BufferAttribute(quadEdges, 3));
    } else if (
      topoGrid &&
      topoGrid.segmentsX > 0 &&
      topoGrid.segmentsRadial > 0 &&
      pos.count >= (topoGrid.segmentsX + 1) * (topoGrid.segmentsRadial + 1)
    ) {
      const sx = topoGrid.segmentsX;
      const sr = topoGrid.segmentsRadial;
      const stride = sr + 1;
      const pts: number[] = [];
      // Longitudinal flow ribs
      for (let j = 0; j < sr; j++) {
        for (let i = 0; i < sx; i++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          pts.push(pos.getX(a), pos.getY(a), pos.getZ(a), pos.getX(b), pos.getY(b), pos.getZ(b));
        }
      }
      // Radial cross-section rings
      for (let i = 0; i <= sx; i++) {
        for (let j = 0; j < sr; j++) {
          const a = i * stride + j;
          const d = i * stride + (j + 1);
          pts.push(pos.getX(a), pos.getY(a), pos.getZ(a), pos.getX(d), pos.getY(d), pos.getZ(d));
        }
      }
      wfGeo = new THREE.BufferGeometry();
      wfGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    } else {
      wfGeo = new THREE.WireframeGeometry(geometry);
    }

    const wfMat = new THREE.LineBasicMaterial({
      color: options.isWarmMineral ? 0x6b564e : options.isLightStage ? 0x334155 : 0x7dd3fc,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
    });
    const wfLines = new THREE.LineSegments(wfGeo, wfMat);
    wfLines.name = "topomesh_quad_flow";
    wfLines.renderOrder = 4;
    group.add(wfLines);
  }

  // 2. Crisp triangle-level elevation iso-contours (TopoMesh bands)
  const bandCount = Math.max(4, Math.min(28, Math.round(options.bandCount)));
  const idx = geometry.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  const contourPts: number[] = [];

  for (let b = 1; b < bandCount; b++) {
    const levelY = minY + (b / bandCount) * spanY;
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      const y0 = pos.getY(i0) - levelY;
      const y1 = pos.getY(i1) - levelY;
      const y2 = pos.getY(i2) - levelY;

      // Fast reject if triangle doesn't straddle levelY
      if ((y0 > 0 && y1 > 0 && y2 > 0) || (y0 < 0 && y1 < 0 && y2 < 0)) continue;

      const hits: number[] = [];
      const checkEdge = (a: number, ya: number, bIdx: number, yb: number) => {
        if ((ya < 0 && yb >= 0) || (yb < 0 && ya >= 0)) {
          const denom = yb - ya;
          if (Math.abs(denom) < 1e-6) return;
          const k = -ya / denom;
          hits.push(
            pos.getX(a) + (pos.getX(bIdx) - pos.getX(a)) * k,
            pos.getY(a) + (pos.getY(bIdx) - pos.getY(a)) * k + 0.08,
            pos.getZ(a) + (pos.getZ(bIdx) - pos.getZ(a)) * k
          );
        }
      };

      checkEdge(i0, y0, i1, y1);
      checkEdge(i1, y1, i2, y2);
      checkEdge(i2, y2, i0, y0);

      if (hits.length === 6) {
        contourPts.push(hits[0], hits[1], hits[2], hits[3], hits[4], hits[5]);
      }
    }
  }

  if (contourPts.length > 0) {
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute("position", new THREE.Float32BufferAttribute(contourPts, 3));
    const cMat = new THREE.LineBasicMaterial({
      color: options.isWarmMineral ? 0x1e1411 : options.isLightStage ? 0x0f172a : 0xf8fafc,
      transparent: true,
      opacity: options.isLightStage ? 0.78 : 0.72,
      depthWrite: false,
    });
    const cLines = new THREE.LineSegments(cGeo, cMat);
    cLines.name = "topomesh_iso_contours";
    cLines.renderOrder = 6;
    group.add(cLines);
  }

  // 3. Sharp crease / chamfer edge detector highlight (heavy india-ink edge)
  if (options.showEdgeSeam) {
    const eGeo = new THREE.EdgesGeometry(geometry, 16);
    const eMat = new THREE.LineBasicMaterial({
      color: options.isWarmMineral ? 0x160f0d : options.isLightStage ? 0x0c131d : 0x7dd3fc,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const eLines = new THREE.LineSegments(eGeo, eMat);
    eLines.name = "topomesh_edge_seams";
    eLines.renderOrder = 7;
    group.add(eLines);
  }

  return group;
}
