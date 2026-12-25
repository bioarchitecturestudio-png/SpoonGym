import { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import { db, DbUser } from "../db/database";
import { logSecurityEvent } from "../security/auditLogger";

export const SESSION_COOKIE_NAME = "spoon_session";
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 100_000, 64, "sha512").toString("hex");
}

export function generateSecureCode(): string {
  // Generate cryptographically secure 6-digit numeric verification code
  const num = crypto.randomInt(100000, 999999);
  return num.toString();
}

export async function createSessionForUser(
  user: DbUser,
  req: Request,
  res: Response
): Promise<string> {
  const sessionToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(sessionToken);

  const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress;
  const userAgent = req.headers["user-agent"];
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

  await db.createSession({
    id: `sess_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
    user_id: user.id,
    token_hash: tokenHash,
    ip_address: ip,
    user_agent: userAgent,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
    last_active_at: new Date().toISOString(),
  });

  // Set HTTP-only, Secure, SameSite cookie
  res.cookie(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_MS,
  });

  return sessionToken;
}

export async function authenticateRequest(req: Request): Promise<DbUser | null> {
  const sessionToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (!sessionToken || typeof sessionToken !== "string") {
    return null;
  }

  const tokenHash = hashToken(sessionToken);
  const session = await db.findSessionByTokenHash(tokenHash);
  if (!session) {
    return null;
  }

  const user = await db.findUserById(session.user_id);
  if (!user) {
    return null;
  }

  return user;
}

// ----------------------------------------------------------------------------
// Authentication & Authorization Middlewares (Fail Closed)
// ----------------------------------------------------------------------------
export async function attachUserMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await authenticateRequest(req);
    (req as any).user = user;
  } catch (err) {
    (req as any).user = null;
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user: DbUser | null = (req as any).user;
  if (!user) {
    logSecurityEvent("UNAUTHORIZED_ACCESS_ATTEMPT", "WARNING", req, {
      path: req.path,
      method: req.method,
    });
    return res.status(401).json({
      error: "Authentication required. Please sign in to continue.",
      code: "AUTHENTICATION_REQUIRED",
    });
  }
  next();
}

export function requireEmailVerified(req: Request, res: Response, next: NextFunction) {
  const user: DbUser | null = (req as any).user;
  if (!user) {
    return res.status(401).json({ error: "Authentication required", code: "AUTHENTICATION_REQUIRED" });
  }
  if (!user.email_verified) {
    return res.status(403).json({
      error: "Email verification required for this operation. Please verify your email.",
      code: "EMAIL_VERIFICATION_REQUIRED",
    });
  }
  next();
}

export function requirePro(req: Request, res: Response, next: NextFunction) {
  const user: DbUser | null = (req as any).user;
  if (!user) {
    return res.status(401).json({ error: "Authentication required", code: "AUTHENTICATION_REQUIRED" });
  }

  if (user.role !== "PRO" && user.role !== "ADMIN") {
    logSecurityEvent("PRO_FEATURE_DENIED", "INFO", req, {
      userId: user.id,
      path: req.path,
    });
    return res.status(403).json({
      error: "This feature requires an active PRO membership or Admin privilege.",
      code: "PRO_MEMBERSHIP_REQUIRED",
      requiredTier: "PRO",
    });
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user: DbUser | null = (req as any).user;
  if (!user) {
    logSecurityEvent("ADMIN_UNAUTHENTICATED_ACCESS", "ALERT", req, { path: req.path });
    return res.status(401).json({ error: "Administrator authentication required", code: "ADMIN_REQUIRED" });
  }

  if (user.role !== "ADMIN") {
    logSecurityEvent("ADMIN_PRIVILEGE_VIOLATION", "CRITICAL", req, {
      userId: user.id,
      role: user.role,
      path: req.path,
    });
    return res.status(403).json({
      error: "Access denied. Administrator privileges required.",
      code: "FORBIDDEN_NOT_ADMIN",
    });
  }
  next();
}
