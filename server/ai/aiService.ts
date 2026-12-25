import { GoogleGenAI } from "@google/genai";
import { AIStructuredResponseSchema } from "../security/validationSchemas";
import { logSecurityEvent } from "../security/auditLogger";

let genAiClient: GoogleGenAI | null = null;
function getGenAiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  if (!genAiClient) {
    genAiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return genAiClient;
}

export async function processAiPrompt(
  prompt: string,
  currentDesign: any,
  userId?: string
): Promise<any> {
  const client = getGenAiClient();

  if (client) {
    try {
      const systemInstruction = `You are the Spoon Generator CAD/CAM AI Assistant for culinary utensils (spoons, ladles, bakery paddles, mole spoons, carnitas paddles, brewery paddles).
Translate the user's natural language command into validated, structured CAD adjustments and commercial recommendation parameters.
NEVER generate code, SQL, scripts, or HTML. ONLY return structured JSON.

Allowed parameters and bounds:
- overallLength: 50 to 1800 mm (machine maximum span is 1800 mm)
- maximumWidth: 15 to 450 mm (machine bed maximum width is 450 mm)
- bowlLength: 20 to 500 mm
- bowlWidth: 15 to 450 mm
- bowlDepth: 0 to 60 mm
- handleLength: 20 to 1600 mm
- handleWidth: 6 to 120 mm
- handleThickness: 4 to 60 mm
- neckWidth: 5 to 100 mm
- curvature: 0 to 100
- taper: 0 to 100
- symmetry: boolean
- hasSlots: boolean
- slotCount: 1 to 10

Allowed operation types:
- 'setParameter': target (parameter key), value (number or boolean)
- 'increase': target (parameter key), value (number)
- 'decrease': target (parameter key), value (number)
- 'setUnit': target ('units'), value ('mm' | 'in')
- 'setView': target ('viewMode'), value ('top' | 'front' | '2.5d')
- 'setWoodFinish': target ('renderStyle'), value ('wood_walnut' | 'wood_cherry' | 'wood_maple' | 'wood_olive' | 'technical')
- 'setQuantity': target ('quantity'), value (number)
- 'recommendFacility': target ('facilityRecommendation'), value (string)

Return strictly valid JSON matching this schema:
{
  "interpretedIntent": string,
  "operations": array of operations,
  "summaryMessage": string (one clear sentence explaining proposed changes),
  "diffSummary": [
    { "property": string, "oldValue": string, "newValue": string, "changeText": string }
  ],
  "recommendationParams": optional object
}`;

      const response = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `User Directive: "${prompt}"\nCurrent Utensil State: ${JSON.stringify(
          currentDesign?.parameters || {}
        )}\nCurrent Units: ${currentDesign?.units || "mm"}`,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
        },
      });

      const responseText = response.text;
      if (responseText) {
        const parsed = JSON.parse(responseText);
        const validated = AIStructuredResponseSchema.safeParse(parsed);
        if (validated.success) {
          logSecurityEvent("AI_COMMAND_PROCESSED_GEMINI", "INFO", undefined, {
            prompt,
            operationsCount: validated.data.operations.length,
          }, userId);
          return validated.data;
        }
      }
    } catch (err) {
      console.warn("Gemini API call error, falling back to rule-based parser:", err);
    }
  }

  // Deterministic rule-based parser
  const fallback = parsePromptDeterministically(prompt, currentDesign);
  const validated = AIStructuredResponseSchema.parse(fallback);
  logSecurityEvent("AI_COMMAND_PROCESSED_HEURISTIC", "INFO", undefined, {
    prompt,
    operationsCount: validated.operations.length,
  }, userId);
  return validated;
}

function parsePromptDeterministically(prompt: string, currentDesign: any): any {
  const lower = prompt.toLowerCase();
  const ops: any[] = [];
  const diffs: any[] = [];
  const current = currentDesign?.parameters || {
    overallLength: 210,
    maximumWidth: 44,
    bowlLength: 68,
    bowlWidth: 44,
    bowlDepth: 8,
    handleThickness: 12,
  };

  // 1. Length pattern (e.g. "Make the spoon 900 mm long", "extend length to 350mm")
  const lengthMatch =
    lower.match(/(\d+)\s*(mm|cm|in|inch|inches)?\s*(long|length)/) ||
    lower.match(/(make|set|extend|scale).+?(\d+)\s*(mm|cm|in|inch|inches)/);

  if (lengthMatch) {
    let num = parseInt(lengthMatch[1] || lengthMatch[2], 10);
    const unit = lengthMatch[2] || "mm";
    if (unit === "cm") num *= 10;
    if (unit === "in" || unit === "inch" || unit === "inches") num *= 25.4;

    if (num >= 50 && num <= 1800) {
      ops.push({ type: "setParameter", target: "overallLength", value: Math.round(num) });
      diffs.push({
        property: "Overall Length",
        oldValue: `${current.overallLength} mm`,
        newValue: `${Math.round(num)} mm`,
        changeText: `${num > current.overallLength ? "+" : ""}${Math.round(num - current.overallLength)} mm`,
      });
    }
  }

  // 2. Quantity pattern (e.g. "Create 50 units", "make 25 pieces", "order 100")
  const qtyMatch =
    lower.match(/(create|make|order|batch|produce|quote)\s+(\d+)\s*(units|pieces|pcs|items|spoons|paddles)?/) ||
    lower.match(/(\d+)\s*(units|pieces|pcs|items)/);

  if (qtyMatch) {
    const qty = parseInt(qtyMatch[2] || qtyMatch[1], 10);
    if (qty >= 1 && qty <= 5000) {
      ops.push({ type: "setQuantity", target: "quantity", value: qty });
      diffs.push({
        property: "Production Batch Quantity",
        oldValue: "Current selection",
        newValue: `${qty} units`,
        changeText: `Set batch target to ${qty} pieces`,
      });
    }
  }

  // 3. Facility recommendation pattern (e.g. "Recommend a fabrication facility")
  if (
    lower.includes("recommend") &&
    (lower.includes("facility") || lower.includes("factory") || lower.includes("fabricator") || lower.includes("shop"))
  ) {
    ops.push({
      type: "recommendFacility",
      target: "facilityRecommendation",
      value: "fac_safker_coacalco",
    });
    diffs.push({
      property: "Fabrication Facility",
      oldValue: "Default",
      newValue: "SAFKER Soluciones (Coacalco, Estado de México)",
      changeText: "Matched to large-format CNC milling atelier",
    });
  }

  // 4. Width adjustment
  const widthPercentMatch = lower.match(/(\d+)\s*(%|percent)\s*wider/);
  if (widthPercentMatch) {
    const pct = parseInt(widthPercentMatch[1], 10);
    const newW = Math.min(400, Math.round(current.maximumWidth * (1 + pct / 100)));
    ops.push({ type: "setParameter", target: "maximumWidth", value: newW });
    ops.push({ type: "setParameter", target: "bowlWidth", value: newW });
    diffs.push({
      property: "Bowl Width",
      oldValue: `${current.maximumWidth} mm`,
      newValue: `${newW} mm`,
      changeText: `+${pct}% (${newW} mm)`,
    });
  }

  // 5. Depth adjustment
  const depthMatch = lower.match(/(\d+)\s*(mm)?\s*deeper/) || lower.match(/deepen.+?(\d+)/);
  if (depthMatch) {
    const inc = parseInt(depthMatch[1], 10);
    const newD = Math.min(150, current.bowlDepth + inc);
    ops.push({ type: "setParameter", target: "bowlDepth", value: newD });
    diffs.push({
      property: "Bowl Depth",
      oldValue: `${current.bowlDepth} mm`,
      newValue: `${newD} mm`,
      changeText: `+${inc} mm (${newD} mm)`,
    });
  }

  // 6. Units
  if (lower.includes("inch") || lower.includes("imperial")) {
    ops.push({ type: "setUnit", target: "units", value: "in" });
    diffs.push({
      property: "Measurement Units",
      oldValue: currentDesign?.units || "mm",
      newValue: "in",
      changeText: "Switched to Imperial Inches",
    });
  } else if (lower.includes("metric") || lower.includes("millimeter") || lower.includes("mm")) {
    ops.push({ type: "setUnit", target: "units", value: "mm" });
    diffs.push({
      property: "Measurement Units",
      oldValue: currentDesign?.units || "mm",
      newValue: "mm",
      changeText: "Switched to Metric Millimeters",
    });
  }

  // Default fallback if no specific keywords matched
  if (ops.length === 0) {
    const newL = Math.min(2500, Math.round(current.overallLength * 1.2));
    ops.push({ type: "setParameter", target: "overallLength", value: newL });
    diffs.push({
      property: "Overall Length",
      oldValue: `${current.overallLength} mm`,
      newValue: `${newL} mm`,
      changeText: `Extended length to ${newL} mm`,
    });
  }

  return {
    interpretedIntent: prompt,
    operations: ops,
    summaryMessage: `Interpreted: "${prompt}". Ready to apply ${ops.length} structured parametric adjustments.`,
    diffSummary: diffs,
  };
}
