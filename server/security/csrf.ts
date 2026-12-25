import { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";

const CSRF_COOKIE_NAME = "spoon_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function csrfProtectionMiddleware(req: Request, res: Response, next: NextFunction) {
  // Ensure a CSRF cookie is always present
  let csrfToken = req.cookies?.[CSRF_COOKIE_NAME];
  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false, // Accessible to JavaScript to read and set in X-CSRF-Token header
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 3600 * 1000,
    });
  }

  // Safe HTTP methods do not require CSRF token validation
  const safeMethods = ["GET", "HEAD", "OPTIONS"];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Webhooks use signature verification instead of CSRF tokens
  if (req.path.startsWith("/api/webhooks/")) {
    return next();
  }

  const clientToken = req.headers[CSRF_HEADER_NAME] || req.body?._csrf;

  if (!clientToken || typeof clientToken !== "string") {
    return res.status(403).json({
      error: "CSRF token missing or invalid",
      code: "CSRF_VERIFICATION_FAILED",
    });
  }

  // Constant-time token comparison to prevent timing attacks
  const tokenA = Buffer.from(clientToken);
  const tokenB = Buffer.from(csrfToken);

  if (tokenA.length !== tokenB.length || !crypto.timingSafeEqual(tokenA, tokenB)) {
    return res.status(403).json({
      error: "CSRF token verification failed",
      code: "CSRF_VERIFICATION_FAILED",
    });
  }

  next();
}
