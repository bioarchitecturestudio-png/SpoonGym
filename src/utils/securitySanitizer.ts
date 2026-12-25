/**
 * Local-first security & privacy sanitizer.
 * Protects local woodcraft workspaces against prototype pollution, unsafe URLs,
 * oversized untrusted JSON imports, and accidental leakage of personal/secret fields.
 */

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const SENSITIVE_KEY_PATTERN =
  /^(email|e_mail|password|passwd|secret|token|api[_-]?key|apikey|authorization|cookie|phone|tel|mobile|deliveryaddress|address|ssn|card|privatekey|private_key)$/i;

export function sanitizeExternalUrl(raw?: string): string {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:"
    ) {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function stripPrototypePollution<T>(value: T, depth = 0): T {
  if (depth > 20 || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripPrototypePollution(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = Object.create(null);
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = stripPrototypePollution(v, depth + 1);
  }
  return clean as T;
}

export function redactPrivateFields<T>(value: T, depth = 0): T {
  if (depth > 16 || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactPrivateFields(item, depth + 1)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = "[REDACTED_LOCAL]";
    } else {
      out[k] = redactPrivateFields(v, depth + 1);
    }
  }
  return out as T;
}

/**
 * Safely parses an imported local project JSON string with size cap and prototype stripping.
 */
export function safeParseLocalProjectJson(rawText: string): {
  ok: boolean;
  data?: unknown;
  error?: string;
} {
  if (typeof rawText !== "string" || rawText.length === 0) {
    return { ok: false, error: "Empty project file." };
  }
  if (rawText.length > 2_500_000) {
    return { ok: false, error: "Project file exceeds 2.5 MB local safety limit." };
  }
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Invalid JSON object structure." };
    }
    return { ok: true, data: stripPrototypePollution(parsed) };
  } catch {
    return { ok: false, error: "Malformed JSON syntax." };
  }
}

/**
 * Sanitizes free-text user labels/annotations to safe plain printable text.
 */
export function sanitizePlainText(input: string, maxLen = 120): string {
  return String(input || "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}
