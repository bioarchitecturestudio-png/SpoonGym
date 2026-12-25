import { Request, Response, NextFunction } from "express";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

interface RequestRecord {
  timestamps: number[];
}

export function createRateLimiter(config: RateLimitConfig) {
  const ipMap = new Map<string, RequestRecord>();

  // Cleanup old entries periodically every 5 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of ipMap.entries()) {
      record.timestamps = record.timestamps.filter((t) => now - t < config.windowMs);
      if (record.timestamps.length === 0) {
        ipMap.delete(ip);
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
    const key = `${ip}`;
    const now = Date.now();

    let record = ipMap.get(key);
    if (!record) {
      record = { timestamps: [] };
      ipMap.set(key, record);
    }

    // Filter out timestamps outside the window
    record.timestamps = record.timestamps.filter((t) => now - t < config.windowMs);

    const remaining = Math.max(0, config.maxRequests - record.timestamps.length);
    const resetTimeSec = Math.ceil((config.windowMs - (record.timestamps[0] ? now - record.timestamps[0] : 0)) / 1000);

    res.setHeader("RateLimit-Limit", config.maxRequests);
    res.setHeader("RateLimit-Remaining", remaining);
    res.setHeader("RateLimit-Reset", resetTimeSec > 0 ? resetTimeSec : Math.ceil(config.windowMs / 1000));

    if (record.timestamps.length >= config.maxRequests) {
      res.setHeader("Retry-After", resetTimeSec > 0 ? resetTimeSec : 60);
      return res.status(429).json({
        error: config.message || "Too many requests, please try again later",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfter: resetTimeSec > 0 ? resetTimeSec : 60,
      });
    }

    record.timestamps.push(now);
    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 25,
  message: "Too many authentication attempts. Please wait 5 minutes before trying again.",
});

export const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 30,
  message: "AI request quota exceeded for this minute. Please wait a moment.",
});

export const quoteRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 40,
  message: "Too many quote requests. Please wait a few minutes.",
});

export const generalApiLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 300,
  message: "API rate limit reached. Please reduce request frequency.",
});
