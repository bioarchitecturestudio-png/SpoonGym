import * as THREE from "three";
import { WoodFinish } from "../types/design";

export const WOOD_FINISH_PALETTE: Record<
  WoodFinish,
  { diffuse: number; ambient: number; rim: number; spec: number; roughness: number; metalness: number }
> = {
  wood_walnut: {
    diffuse: 0x5a3d28,
    ambient: 0x22160d,
    rim: 0xc89b72,
    spec: 0.18,
    roughness: 0.42,
    metalness: 0.04,
  },
  wood_maple: {
    diffuse: 0xd8c29d,
    ambient: 0x4a3f2d,
    rim: 0xffeed1,
    spec: 0.25,
    roughness: 0.38,
    metalness: 0.05,
  },
  wood_cherry: {
    diffuse: 0x934e36,
    ambient: 0x36180f,
    rim: 0xe58b70,
    spec: 0.22,
    roughness: 0.40,
    metalness: 0.04,
  },
  wood_olive: {
    diffuse: 0x8a7a4c,
    ambient: 0x2c2613,
    rim: 0xd9c88a,
    spec: 0.24,
    roughness: 0.36,
    metalness: 0.06,
  },
  wood_ash: {
    diffuse: 0xc8bca6,
    ambient: 0x3c372f,
    rim: 0xfff6e8,
    spec: 0.22,
    roughness: 0.44,
    metalness: 0.03,
  },
  wood_oak: {
    diffuse: 0xa68c6d,
    ambient: 0x382e22,
    rim: 0xedd6ba,
    spec: 0.20,
    roughness: 0.46,
    metalness: 0.03,
  },
  technical: {
    diffuse: 0x13385c,
    ambient: 0x091b2e,
    rim: 0x38bdf8,
    spec: 0.35,
    roughness: 0.28,
    metalness: 0.30,
  },
};

export type SimpleFidelityMode =
  | "studio_fidelity"
  | "timber_satin"
  | "cad_blueprint"
  | "fea_stress"
  | "minimal_wire";

/**
 * Creates high-performance, rock-solid Three.js materials supporting
 * cross-section clipping planes, FEA vertex colors, and studio lighting without shader errors.
 */
export function createSimpleFidelityShaderMaterial(options: {
  finish?: WoodFinish;
  mode?: SimpleFidelityMode | string;
  clippingPlane?: THREE.Plane;
  hasVertexColors?: boolean;
}): THREE.Material {
  const {
    finish = "wood_walnut",
    mode = "studio_fidelity",
    clippingPlane,
    hasVertexColors = false,
  } = options;

  const clippingPlanes = clippingPlane ? [clippingPlane] : [];

  if (mode === "minimal_wire" || mode === "wire_toon") {
    return new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      wireframe: true,
      clippingPlanes,
      side: THREE.DoubleSide,
    });
  }

  if (mode === "fea_stress" || hasVertexColors) {
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.35,
      metalness: 0.08,
      clippingPlanes,
      side: THREE.DoubleSide,
    });
  }

  if (mode === "cad_blueprint") {
    return new THREE.MeshStandardMaterial({
      color: 0x0c2744,
      emissive: 0x061e36,
      roughness: 0.26,
      metalness: 0.32,
      clippingPlanes,
      side: THREE.DoubleSide,
    });
  }

  // Studio Fidelity & Timber Satin: Warm PBR Wood Finish
  const palette = WOOD_FINISH_PALETTE[finish] || WOOD_FINISH_PALETTE.wood_walnut;

  return new THREE.MeshStandardMaterial({
    color: palette.diffuse,
    roughness: palette.roughness,
    metalness: palette.metalness,
    clippingPlanes,
    side: THREE.DoubleSide,
  });
}
