import crypto from "node:crypto";
import { CanonicalDesignStateSchema, PortableDesignLogSchema } from "../security/validationSchemas";
import { logSecurityEvent } from "../security/auditLogger";

export interface PortableDesignLogBundle {
  "design.json": any;
  "design.svg": string;
  "metadata.json": any;
  "preview.png"?: string;
}

export function sanitizeSvgContent(svgContent: string): string {
  // Strip out any potentially malicious executable payload from untrusted SVG uploads:
  // 1. Script tags
  // 2. On* event handlers (onload, onclick, onerror, onmouseover, etc.)
  // 3. javascript: pseudoprotocol URLs
  // 4. CDATA containing script
  // 5. foreignObject elements containing external HTML
  let clean = svgContent
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/on\w+\s*=\s*(["'][^"']*["']|[^\s>]+)/gi, "")
    .replace(/href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'href="#"')
    .replace(/xlink:href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'xlink:href="#"')
    .replace(/<foreignObject\b[^<]*(?:(?!<\/foreignObject>)<[^<]*)*<\/foreignObject>/gi, "");

  // Ensure it starts with an svg tag
  if (!clean.includes("<svg")) {
    throw new Error("Invalid SVG: Missing root <svg> element");
  }

  return clean;
}

export function validateAndSanitizeDesignLog(untrustedLog: any): {
  design: any;
  metadata: any;
  sanitizedSvg: string;
} {
  // 1. Zod structural validation
  const result = PortableDesignLogSchema.safeParse(untrustedLog);
  if (!result.success) {
    const errorDetails = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Design Log validation failed: ${errorDetails}`);
  }

  const { "design.json": design, "metadata.json": metadata, "design.svg": svg } = result.data;

  // 2. SVG Sanitization
  const sanitizedSvg = sanitizeSvgContent(svg);

  // 3. Check Canonical Design State consistency
  const canonicalCheck = CanonicalDesignStateSchema.safeParse(design);
  if (!canonicalCheck.success) {
    throw new Error("Embedded design.json does not comply with canonical DesignState schema");
  }

  return {
    design: canonicalCheck.data,
    metadata,
    sanitizedSvg,
  };
}

export function generateDesignLogPackage(design: any, svgContent: string): PortableDesignLogBundle {
  const sanitizedSvg = sanitizeSvgContent(svgContent);
  const jsonStr = JSON.stringify(design);
  const checksum = crypto.createHash("sha256").update(jsonStr).digest("hex");

  const metadata = {
    format: "spoon-generator-design-log",
    formatVersion: "1.0.0",
    designId: design.id,
    designVersion: design.version || 1,
    name: design.name,
    exportedAt: new Date().toISOString(),
    checksum,
    dimensionsSummary: {
      overallLength: design.parameters.overallLength,
      maximumWidth: design.parameters.maximumWidth,
      bowlDepth: design.parameters.bowlDepth || 0,
      units: design.units || "mm",
    },
  };

  return {
    "design.json": design,
    "design.svg": sanitizedSvg,
    "metadata.json": metadata,
  };
}
