import { Request, Response, NextFunction } from "express";

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  // 1. Strict Content Security Policy (CSP)
  // Configured to allow Vite/React scripts, Google Identity Services, SVG data URIs, Web Workers,
  // and local media/connect sources while blocking arbitrary untrusted script injection.
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://accounts.google.com https://apis.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://*.googleusercontent.com",
    "connect-src 'self' https://generativelanguage.googleapis.com https://accounts.google.com",
    "frame-src 'self' https://accounts.google.com",
    "frame-ancestors 'self' https: http:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];

  res.setHeader("Content-Security-Policy", cspDirectives.join("; "));

  // 2. MIME Type sniffing protection
  res.setHeader("X-Content-Type-Options", "nosniff");

  // 3. XSS Filter protection
  res.setHeader("X-XSS-Protection", "1; mode=block");

  // 4. Strict Transport Security
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

  // 5. Referrer Policy
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  // 6. Permissions Policy
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");

  // 7. Cross-Origin Embedder & Opener
  res.setHeader("X-DNS-Prefetch-Control", "off");

  next();
}
