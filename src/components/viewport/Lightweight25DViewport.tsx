import React from "react";
import { DesignState, WoodFinish } from "../../types/design";
import { ThreeDStudioViewport } from "./ThreeDStudioViewport";

interface Lightweight25DViewportProps {
  design: DesignState;
  onSelectRenderStyle?: (style: WoodFinish) => void;
}

/**
 * State-of-the-Art 3D WebGL Toon Visualizer with Gyroscopic Control Orb
 * Seamlessly replaces the previous 2.5D SVG stack
 */
export const Lightweight25DViewport: React.FC<Lightweight25DViewportProps> = ({
  design,
  onSelectRenderStyle,
}) => {
  return (
    <ThreeDStudioViewport
      design={design}
      onSelectRenderStyle={onSelectRenderStyle}
    />
  );
};
