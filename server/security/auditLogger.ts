import { db, DbAuditLog } from "../db/database";
import { Request } from "express";

const SENSITIVE_KEYS = new Set([
  "password",
  "password_hash",
  "token",
  "token_hash",
  "code_hash",
  "secret",
  "authorization",
  "cookie",
  "set-cookie",
  "credential",
  "credit_card",
  "cvv",
  "card_number",
]);

export function sanitizeDetails(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map(sanitizeDetails);
  }

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeDetails(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export async function logSecurityEvent(
  eventType: string,
  severity: DbAuditLog["severity"],
  req?: Request,
  details?: Record<string, any>,
  userId?: string
): Promise<void> {
  const ip = req
    ? (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress
    : undefined;
  const userAgent = req ? (req.headers["user-agent"] as string) : undefined;
  const effectiveUserId = userId || (req as any)?.user?.id;

  const sanitizedDetails = details ? sanitizeDetails(details) : undefined;

  try {
    await db.logAuditEvent({
      event_type: eventType,
      severity,
      user_id: effectiveUserId,
      ip_address: ip,
      user_agent: userAgent,
      details_json: sanitizedDetails,
    });
  } catch (err) {
    console.error("Failed to write security audit log:", err);
  }
}
