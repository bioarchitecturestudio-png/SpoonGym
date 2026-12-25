import express from "express";
import path from "path";
import cookieParser from "cookie-parser";
import crypto from "node:crypto";
import { createServer as createViteServer } from "vite";

import { db, DbUser } from "./server/db/database";
import { securityHeadersMiddleware } from "./server/security/securityHeaders";
import { csrfProtectionMiddleware, generateCsrfToken } from "./server/security/csrf";
import {
  authRateLimiter,
  aiRateLimiter,
  quoteRateLimiter,
  generalApiLimiter,
} from "./server/security/rateLimiter";
import { logSecurityEvent } from "./server/security/auditLogger";
import {
  attachUserMiddleware,
  requireAuth,
  requireEmailVerified,
  requirePro,
  requireAdmin,
  createSessionForUser,
  SESSION_COOKIE_NAME,
  hashToken,
  generateSecureCode,
  hashPassword,
} from "./server/auth/authService";
import { createServerQuote, convertQuoteToOrder } from "./server/commerce/quoteService";
import { calculateServerPricing } from "./server/commerce/pricingService";
import { verifyFacilityFit } from "./server/commerce/facilityService";
import {
  handleSubscriptionWebhook,
  verifyWebhookSignature,
} from "./server/commerce/subscriptionService";
import { processAiPrompt } from "./server/ai/aiService";
import {
  generateDesignLogPackage,
  validateAndSanitizeDesignLog,
} from "./server/export/designLogService";
import {
  RegisterSchema,
  LoginSchema,
  VerifyEmailSchema,
  GoogleAuthSchema,
  CanonicalDesignStateSchema,
  CreateQuoteRequestSchema,
  ConfirmOrderRequestSchema,
  AICommandRequestSchema,
  AdminUpdateUserRoleSchema,
  AdminUpdateOrderStatusSchema,
  AdminUpdateQuoteStatusSchema,
  CreatePremiumRequestSchema,
  AdminUpdatePremiumRequestStatusSchema,
} from "./server/security/validationSchemas";

const PORT = 3000;

async function startServer() {
  const app = express();

  // 1. Core Parsers & Security Middleware
  app.use(express.json({ limit: "15mb" }));
  app.use(cookieParser());
  app.use(securityHeadersMiddleware);
  app.use(attachUserMiddleware);
  app.use(generalApiLimiter);

  // 2. Health Check & Diagnostics
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      service: "Spoon Generator CAD/CAM Enterprise Engine",
    });
  });

  // 3. CSRF Token Endpoint
  app.get("/api/csrf", (req, res) => {
    let token = req.cookies?.["spoon_csrf"];
    if (!token) {
      token = generateCsrfToken();
      res.cookie("spoon_csrf", token, {
        httpOnly: false,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 7 * 24 * 3600 * 1000,
      });
    }
    res.json({ csrfToken: token });
  });

  // Apply CSRF Protection to all subsequent state-changing routes
  app.use(csrfProtectionMiddleware);

  // ==========================================================================
  // AUTHENTICATION ROUTES
  // ==========================================================================

  // Current session profile
  app.get("/api/auth/me", (req, res) => {
    const user: DbUser | null = (req as any).user;
    if (!user) {
      return res.status(200).json({
        authenticated: false,
        user: null,
      });
    }

    res.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        emailVerified: user.email_verified,
        authProvider: user.auth_provider,
        createdAt: user.created_at,
      },
    });
  });

  // Register with Email
  app.post("/api/auth/register", authRateLimiter, async (req, res) => {
    try {
      const parsed = RegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid registration payload", details: parsed.error.issues });
      }

      const { email, fullName, password } = parsed.data;
      const existingUser = await db.findUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ error: "An account with this email address already exists." });
      }

      const userId = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = password ? `${salt}:${hashPassword(password, salt)}` : undefined;

      const user = await db.createUser({
        id: userId,
        email,
        full_name: fullName,
        role: "FREE",
        email_verified: false,
        auth_provider: "local",
        password_hash: passwordHash,
      });

      // Generate 6-digit verification code
      const code = generateSecureCode();
      const codeHash = hashToken(code);
      await db.createVerificationToken({
        id: `vt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
        user_id: user.id,
        email: user.email,
        code_hash: codeHash,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 minutes
        created_at: new Date().toISOString(),
      });

      // Create session for user
      await createSessionForUser(user, req, res);

      logSecurityEvent("USER_REGISTERED", "INFO", req, { userId: user.id, email: user.email }, user.id);

      res.status(201).json({
        success: true,
        message: "Account created successfully. A 6-digit verification code has been dispatched.",
        verificationRequired: true,
        debugCodeNotice: process.env.NODE_ENV !== "production" ? code : undefined,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
          emailVerified: user.email_verified,
        },
      });
    } catch (err: any) {
      console.error("Registration error:", err);
      res.status(500).json({ error: "Internal server error during registration." });
    }
  });

  // Login
  app.post("/api/auth/login", authRateLimiter, async (req, res) => {
    try {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid login credentials format." });
      }

      const { email, password } = parsed.data;
      const user = await db.findUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "Invalid email or credentials." });
      }

      // Check password if configured
      if (user.password_hash && password) {
        const [salt, expectedHash] = user.password_hash.split(":");
        const calculated = hashPassword(password, salt);
        if (calculated !== expectedHash) {
          logSecurityEvent("FAILED_LOGIN_ATTEMPT", "WARNING", req, { email });
          return res.status(401).json({ error: "Invalid email or password." });
        }
      }

      await createSessionForUser(user, req, res);

      // If email is not yet verified, dispatch code
      let verificationCode: string | undefined;
      if (!user.email_verified) {
        const code = generateSecureCode();
        await db.createVerificationToken({
          id: `vt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
          user_id: user.id,
          email: user.email,
          code_hash: hashToken(code),
          expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          created_at: new Date().toISOString(),
        });
        verificationCode = process.env.NODE_ENV !== "production" ? code : undefined;
      }

      logSecurityEvent("USER_LOGIN_SUCCESS", "INFO", req, { userId: user.id }, user.id);

      res.json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
          emailVerified: user.email_verified,
        },
        debugCodeNotice: verificationCode,
      });
    } catch (err: any) {
      console.error("Login error:", err);
      res.status(500).json({ error: "Internal server error during authentication." });
    }
  });

  // Verify Email Code
  app.post("/api/auth/verify-email", authRateLimiter, async (req, res) => {
    try {
      const parsed = VerifyEmailSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid code format. 6-digit numeric code required." });
      }

      const { email, code } = parsed.data;
      const codeHash = hashToken(code);

      const tokenRecord = await db.findValidVerificationToken(email, codeHash);
      if (!tokenRecord) {
        logSecurityEvent("INVALID_VERIFICATION_CODE", "WARNING", req, { email });
        return res.status(400).json({ error: "Invalid or expired verification code." });
      }

      await db.markVerificationTokenUsed(tokenRecord.id);
      const user = await db.findUserById(tokenRecord.user_id);
      if (user) {
        await db.updateUserVerification(user.id, true);
        user.email_verified = true;
      }

      logSecurityEvent("EMAIL_VERIFIED_SUCCESS", "INFO", req, { email }, user?.id);

      res.json({
        success: true,
        message: "Email verified successfully.",
        user: user
          ? {
              id: user.id,
              email: user.email,
              fullName: user.full_name,
              role: user.role,
              emailVerified: true,
            }
          : null,
      });
    } catch (err: any) {
      console.error("Verification error:", err);
      res.status(500).json({ error: "Internal verification error." });
    }
  });

  // Google Identity Auth
  app.post("/api/auth/google", authRateLimiter, async (req, res) => {
    try {
      const parsed = GoogleAuthSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid Google credential token." });
      }

      const { credential } = parsed.data;

      // Decode Google JWT payload safely
      let payload: any;
      try {
        const parts = credential.split(".");
        if (parts.length < 2) throw new Error("Malformed JWT");
        const buff = Buffer.from(parts[1], "base64");
        payload = JSON.parse(buff.toString("utf-8"));
      } catch {
        return res.status(400).json({ error: "Invalid Google token payload." });
      }

      const email = payload.email;
      const name = payload.name || "Google User";
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "No email associated with Google identity." });
      }

      let user = await db.findUserByEmail(email);
      if (!user) {
        const userId = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        user = await db.createUser({
          id: userId,
          email,
          full_name: name,
          role: "FREE",
          email_verified: true, // Google verified
          auth_provider: "google",
        });
      } else {
        if (!user.email_verified) {
          await db.updateUserVerification(user.id, true);
          user.email_verified = true;
        }
      }

      await createSessionForUser(user, req, res);

      logSecurityEvent("GOOGLE_AUTH_SUCCESS", "INFO", req, { userId: user.id }, user.id);

      res.json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
          emailVerified: user.email_verified,
        },
      });
    } catch (err: any) {
      console.error("Google auth error:", err);
      res.status(500).json({ error: "Google authentication failed." });
    }
  });

  // Logout
  app.post("/api/auth/logout", async (req, res) => {
    const sessionToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (sessionToken) {
      const tokenHash = hashToken(sessionToken);
      await db.deleteSession(tokenHash);
    }

    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    res.json({ success: true });
  });

  // ==========================================================================
  // PARAMETRIC DESIGN & CLOUD PERSISTENCE (PRO FEATURE)
  // ==========================================================================

  // List Cloud-Saved Designs (IDOR Protected)
  app.get("/api/designs", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const designs = await db.listDesignsForUser(user.id);
    res.json(designs);
  });

  // Get Single Design by ID (IDOR Protected)
  app.get("/api/designs/:id", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const design = await db.getDesignForUser(req.params.id, user.id);
    if (!design) {
      return res.status(404).json({ error: "Design not found or access denied." });
    }
    res.json(design);
  });

  // Save / Create Design to Cloud
  app.post("/api/designs", requireAuth, async (req, res) => {
    try {
      const user: DbUser = (req as any).user;
      const raw = req.body?.design || req.body || {};
      
      const defaultParams = {
        overallLength: 300,
        maximumWidth: 60,
        bowlLength: 80,
        bowlWidth: 60,
        bowlDepth: 25,
        handleLength: 220,
        handleWidth: 20,
        handleThickness: 12,
        neckWidth: 16,
        curvature: 25,
        taper: 20,
        symmetry: true,
      };

      const defaultSpline = (name: string, closed = true) => ({
        id: `spline_${name}_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`,
        name,
        points: [
          { id: "pt_0", x: 0, y: 0, type: "corner" as const },
          { id: "pt_1", x: 10, y: 10, type: "smooth" as const },
        ],
        closed,
      });

      const rawPayload = {
        id: raw.id || `des_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
        version: raw.version || 1,
        name: raw.name || "Custom Spoon Design",
        presetId: raw.presetId || "custom",
        category: raw.category || "CUSTOM",
        units: raw.units || "mm",
        parameters: { ...defaultParams, ...(raw.parameters || {}) },
        topGeometry: raw.topGeometry?.outline?.id
          ? raw.topGeometry
          : { outline: defaultSpline("outline", true) },
        frontGeometry: raw.frontGeometry?.topProfile?.id
          ? raw.frontGeometry
          : {
              topProfile: defaultSpline("topProfile", false),
              bottomProfile: defaultSpline("bottomProfile", false),
            },
        transforms: raw.transforms || {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        dimensions: raw.dimensions || [],
        displaySettings: raw.displaySettings || {},
        isPublic: Boolean(raw.isPublic),
      };

      const parsed = CanonicalDesignStateSchema.safeParse(rawPayload);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid DesignState schema", details: parsed.error.issues });
      }

      const design = parsed.data;
      const existing = await db.getDesignById(design.id);

      // Check ownership if design already exists
      if (existing && existing.user_id !== user.id && user.role !== "ADMIN") {
        logSecurityEvent("IDOR_DESIGN_OVERWRITE_PREVENTED", "ALERT", req, {
          targetDesignId: design.id,
          attemptedBy: user.id,
          actualOwner: existing.user_id,
        }, user.id);
        return res.status(403).json({ error: "You cannot overwrite a design owned by another user." });
      }

      // All users have unlimited cloud design storage in the Free & Open Source ecosystem
      const nextVersion = existing ? existing.version + 1 : design.version || 1;

      const record = {
        id: design.id,
        user_id: user.id,
        name: design.name,
        preset_id: design.presetId,
        category: design.category,
        version: nextVersion,
        units: design.units,
        parameters_json: design.parameters,
        top_geometry_json: design.topGeometry,
        front_geometry_json: design.frontGeometry,
        transforms_json: design.transforms,
        dimensions_json: design.dimensions,
        display_settings_json: design.displaySettings,
        stats_json: design.designStats,
        manufacturing_json: design.manufacturingMetadata,
        is_public: Boolean(design.isPublic),
        created_at: existing ? existing.created_at : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (existing) {
        await db.updateDesign(record);
      } else {
        await db.createDesign(record);
      }

      // Record immutable version snapshot (Open Source for all users)
      await db.createDesignVersion({
        id: `ver_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
        design_id: record.id,
        version: nextVersion,
        change_summary: `Snapshot saved by ${user.full_name || user.email}`,
        parameters_json: record.parameters_json,
        top_geometry_json: record.top_geometry_json,
        front_geometry_json: record.front_geometry_json,
        created_at: new Date().toISOString(),
      });

      res.status(201).json({
        success: true,
        design: record,
        version: nextVersion,
      });
    } catch (err: any) {
      console.error("Save design error:", err);
      res.status(500).json({ error: "Failed to persist design to cloud storage." });
    }
  });

  // Update Design by ID (Strict IDOR Validation)
  app.put("/api/designs/:id", requireAuth, async (req, res) => {
    try {
      const user: DbUser = (req as any).user;
      const targetId = req.params.id;
      const existing = await db.getDesignById(targetId);

      if (!existing) {
        return res.status(404).json({ error: "Design not found." });
      }

      if (existing.user_id !== user.id && user.role !== "ADMIN") {
        logSecurityEvent("IDOR_MUTATION_PREVENTED", "ALERT", req, {
          targetDesignId: targetId,
          attemptedBy: user.id,
          actualOwner: existing.user_id,
        }, user.id);
        return res.status(403).json({ error: "Access denied: You do not have permission to modify this design." });
      }

      const rawPayload = req.body?.design || req.body;
      const parsed = CanonicalDesignStateSchema.partial().safeParse(rawPayload);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid DesignState schema", details: parsed.error.issues });
      }

      const patch = parsed.data;
      const updatedRecord = {
        ...existing,
        name: patch.name || existing.name,
        category: patch.category || existing.category,
        parameters_json: patch.parameters ? { ...existing.parameters_json, ...patch.parameters } : existing.parameters_json,
        updated_at: new Date().toISOString(),
      };

      await db.updateDesign(updatedRecord);

      res.json({
        success: true,
        design: updatedRecord,
      });
    } catch (err: any) {
      console.error("Update design error:", err);
      res.status(500).json({ error: "Failed to update design." });
    }
  });

  // Delete Design
  app.delete("/api/designs/:id", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const deleted = await db.deleteDesign(req.params.id, user.id);
    if (!deleted) {
      return res.status(403).json({ error: "Cannot delete design: Not found or not owned by you." });
    }
    res.json({ success: true });
  });

  // List Version History for a Design (Free & Open Source for all users)
  app.get("/api/designs/:id/versions", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const design = await db.getDesignForUser(req.params.id, user.id);
    if (!design) {
      return res.status(404).json({ error: "Design not found or access denied." });
    }
    const versions = await db.listDesignVersions(req.params.id);
    res.json(versions);
  });

  // ==========================================================================
  // PORTABLE DESIGN LOG IMPORT / EXPORT (FREE & OPEN SOURCE FOR ALL USERS)
  // ==========================================================================

  app.post("/api/design-log/generate", requireAuth, async (req, res) => {
    try {
      const { design, svgContent } = req.body;
      if (!design || !svgContent) {
        return res.status(400).json({ error: "Missing design state or SVG vector content." });
      }

      const pkg = generateDesignLogPackage(design, svgContent);
      res.json({ success: true, package: pkg });
    } catch (err: any) {
      res.status(400).json({ error: err.message || "Failed to package portable Design Log." });
    }
  });

  app.post("/api/design-log/validate", requireAuth, async (req, res) => {
    try {
      const untrustedLog = req.body;
      const sanitized = validateAndSanitizeDesignLog(untrustedLog);
      res.json({
        success: true,
        valid: true,
        design: sanitized.design,
        metadata: sanitized.metadata,
      });
    } catch (err: any) {
      logSecurityEvent("DESIGN_LOG_IMPORT_VALIDATION_FAILED", "WARNING", req, { error: err.message });
      res.status(400).json({ error: err.message || "Untrusted Design Log rejected by security engine." });
    }
  });

  // ==========================================================================
  // AI ASSISTANT (VALIDATED STRUCTURED OUTPUTS ONLY)
  // ==========================================================================

  app.post("/api/ai/command", aiRateLimiter, async (req, res) => {
    try {
      const parsed = AICommandRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid AI directive payload", details: parsed.error.issues });
      }

      const { prompt, currentDesign } = parsed.data;
      const user = (req as any).user;

      const structuredResult = await processAiPrompt(prompt, currentDesign, user?.id);
      res.json(structuredResult);
    } catch (err: any) {
      console.error("AI Command processing error:", err);
      res.status(500).json({ error: "Failed to process AI directive." });
    }
  });

  // ==========================================================================
  // COMMERCIAL MANUFACTURING QUOTES & ORDERS
  // ==========================================================================

  // List Active Production Facilities
  app.get("/api/facilities", async (_req, res) => {
    const facilities = await db.listActiveFacilities();
    res.json(facilities);
  });

  // Calculate Preliminary Quote Pricing (Safe server recalculation)
  app.post("/api/quotes/calculate", async (req, res) => {
    try {
      const { parameters, quantity, serviceLevel, currency } = req.body;
      if (!parameters || !quantity || !serviceLevel) {
        return res.status(400).json({ error: "Missing quote calculation arguments." });
      }
      const pricing = calculateServerPricing(parameters, quantity, serviceLevel, currency || "USD");
      res.json(pricing);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Request Formal Manufacturing Quote
  app.post("/api/quotes", quoteRateLimiter, async (req, res) => {
    try {
      const parsed = CreateQuoteRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid quote request schema",
          details: parsed.error.issues,
        });
      }

      // Guest or Authenticated User
      let user: DbUser | null = (req as any).user;
      if (!user) {
        // If unauthenticated, find or create customer guest account from customer info
        const guestEmail = parsed.data.customer.email.toLowerCase().trim();
        let existing = await db.findUserByEmail(guestEmail);
        if (!existing) {
          existing = await db.createUser({
            id: `usr_gst_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`,
            email: guestEmail,
            full_name: parsed.data.customer.fullName,
            role: "FREE",
            email_verified: false,
            auth_provider: "guest",
          });
        }
        user = existing;
      }

      // Ensure design exists in DB for this quote reference
      let design = await db.getDesignById(parsed.data.designId);
      if (req.body.designState) {
        // Update or create design record from submitted snapshot
        const state = req.body.designState;
        const record = {
          id: parsed.data.designId,
          user_id: user.id,
          name: state.name || "Custom Utensil Design",
          preset_id: state.presetId || "custom",
          category: state.category || "CUSTOM",
          version: parsed.data.designVersion || 1,
          units: state.units || "mm",
          parameters_json: state.parameters || {},
          top_geometry_json: state.topGeometry || {},
          front_geometry_json: state.frontGeometry || {},
          transforms_json: state.transforms || {},
          dimensions_json: state.dimensions || [],
          display_settings_json: state.displaySettings || {},
          is_public: false,
          created_at: design ? design.created_at : new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        if (design) {
          await db.updateDesign(record);
          design = record as any;
        } else {
          design = await db.createDesign(record);
        }
      }

      const clientIp = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress;
      const result = await createServerQuote(user, parsed.data, clientIp);

      res.status(201).json({
        success: true,
        quote: result.quote,
        pricing: result.pricing,
        emailNotification: result.emailNotification,
      });
    } catch (err: any) {
      console.warn("Quote creation validation rejected:", err.message);
      res.status(400).json({ error: err.message || "Failed to generate manufacturing quote." });
    }
  });

  // List Quotes for Authenticated User
  app.get("/api/quotes", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const quotes = await db.listQuotesForUser(user.id);
    res.json(quotes);
  });

  // Confirm Manufacturing Order
  app.post("/api/orders/confirm", requireAuth, quoteRateLimiter, async (req, res) => {
    try {
      const parsed = ConfirmOrderRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid order confirmation schema", details: parsed.error.issues });
      }

      const user: DbUser = (req as any).user;
      const order = await convertQuoteToOrder(user, parsed.data.quoteId, parsed.data.idempotencyKey);

      res.status(201).json({
        success: true,
        order,
      });
    } catch (err: any) {
      console.warn("Order confirmation validation rejected:", err.message);
      res.status(400).json({ error: err.message || "Failed to confirm manufacturing order." });
    }
  });

  // List Orders for Authenticated User
  app.get("/api/orders", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const orders = await db.listOrdersForUser(user.id);
    res.json(orders);
  });

  // ==========================================================================
  // SUBSCRIPTION & STRIPE WEBHOOKS
  // ==========================================================================

  app.get("/api/subscriptions/status", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const sub = await db.findSubscriptionByUserId(user.id);
    res.json({
      role: user.role,
      isPro: true, // 100% Free & Open Source CAD features for all users
      isOpenSource: true,
      license: "MIT",
      ecosystem: "bioarchitecturestudio.com",
      subscription: sub,
    });
  });

  // ==========================================================================
  // PREMIUM BESPOKE INQUIRIES & SERVICES (BIOARCHITECTURE STUDIO ECOSYSTEM)
  // ==========================================================================

  // Submit Bespoke Development / Premium Service Questionnaire
  app.post("/api/premium-requests", quoteRateLimiter, async (req, res) => {
    try {
      const parsed = CreatePremiumRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid inquiry schema",
          details: parsed.error.issues,
        });
      }

      const user: DbUser | null = (req as any).user;
      const requestNumber = `BIO-REQ-${Math.floor(10000 + Math.random() * 90000)}`;
      const requestId = `pre_req_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;

      const data = parsed.data;
      const record = await db.createPremiumRequest({
        id: requestId,
        request_number: requestNumber,
        user_id: user?.id,
        full_name: data.fullName,
        email: data.email,
        company: data.company,
        phone: data.phone,
        country: data.country,
        service_types: data.serviceTypes,
        wood_preferences: data.woodPreferences,
        scale_volume: data.scaleVolume,
        budget_range: data.budgetRange,
        estimated_timeline: data.estimatedTimeline,
        design_id: data.designId,
        design_name: data.designName,
        design_state_snapshot: data.designStateSnapshot,
        project_brief: data.projectBrief,
        status: "PENDING_REVIEW",
      });

      logSecurityEvent("PREMIUM_SERVICE_REQUEST_SUBMITTED", "INFO", req, {
        requestNumber,
        email: data.email,
        company: data.company,
        serviceTypes: data.serviceTypes,
      }, user?.id);

      res.status(201).json({
        success: true,
        requestNumber,
        request: record,
        message: "Your premium service inquiry has been received by BioArchitecture Studio.",
      });
    } catch (err: any) {
      console.error("Premium request submission error:", err);
      res.status(500).json({ error: "Failed to submit premium development request." });
    }
  });

  // Get current user's submitted inquiries
  app.get("/api/premium-requests/my", requireAuth, async (req, res) => {
    const user: DbUser = (req as any).user;
    const requests = await db.listPremiumRequestsForUser(user.id);
    res.json(requests);
  });

  // ==========================================================================
  // SECURE ADMINISTRATOR DASHBOARD ENDPOINTS (STRICT RBAC)
  // ==========================================================================

  // Admin Overview Metrics
  app.get("/api/admin/dashboard", requireAdmin, async (_req, res) => {
    const users = await db.listAllUsers();
    const quotes = await db.listAllQuotesAdmin();
    const orders = await db.listAllOrdersAdmin();
    const designs = await db.listAllDesignsAdmin();
    const premiumRequests = await db.listPremiumRequestsAdmin();

    const customQuotes = quotes.filter((q) => q.service_level === "CUSTOM");
    const volumeQuotes = quotes.filter((q) => q.service_level !== "CUSTOM");

    const totalRevenue = quotes.reduce((acc, q) => acc + (q.total || 0), 0);

    res.json({
      metrics: {
        totalUsers: users.length,
        proUsers: users.filter((u) => u.role === "PRO").length,
        adminUsers: users.filter((u) => u.role === "ADMIN").length,
        totalDesignsSaved: designs.length,
        totalQuotes: quotes.length,
        customQuotesCount: customQuotes.length,
        volumeQuotesCount: volumeQuotes.length,
        totalOrders: orders.length,
        premiumRequestsCount: premiumRequests.length,
        grossQuotedVolumeUsd: Math.round(totalRevenue * 100) / 100,
      },
    });
  });

  // Admin Users List
  app.get("/api/admin/users", requireAdmin, async (_req, res) => {
    const users = await db.listAllUsers();
    // Return sanitized view (no password hashes)
    const sanitized = users.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      role: u.role,
      emailVerified: u.email_verified,
      authProvider: u.auth_provider,
      createdAt: u.created_at,
    }));
    res.json(sanitized);
  });

  // Admin Update User Role
  app.post("/api/admin/users/role", requireAdmin, async (req, res) => {
    const parsed = AdminUpdateUserRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid role payload", details: parsed.error.issues });
    }

    const updated = await db.updateUserRole(parsed.data.userId, parsed.data.role);
    if (!updated) {
      return res.status(404).json({ error: "User not found" });
    }

    logSecurityEvent("ADMIN_USER_ROLE_CHANGED", "WARNING", req, {
      targetUserId: parsed.data.userId,
      newRole: parsed.data.role,
      adminId: (req as any).user.id,
    }, (req as any).user.id);

    res.json({ success: true, user: updated });
  });

  // Admin Quotes with CUSTOM vs VOLUME filters
  app.get("/api/admin/quotes", requireAdmin, async (req, res) => {
    const quotes = await db.listAllQuotesAdmin();
    const serviceFilter = req.query.service as string | undefined;

    if (serviceFilter === "CUSTOM") {
      return res.json(quotes.filter((q) => q.service_level === "CUSTOM"));
    } else if (serviceFilter === "VOLUME") {
      return res.json(quotes.filter((q) => q.service_level !== "CUSTOM"));
    }

    res.json(quotes);
  });

  // Admin Update Quote Status
  app.post("/api/admin/quotes/:id/status", requireAdmin, async (req, res) => {
    const parsed = AdminUpdateQuoteStatusSchema.safeParse({
      quoteId: req.params.id,
      status: req.body.status,
    });
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid status value" });
    }

    const updated = await db.updateQuoteStatus(req.params.id, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ error: "Quote not found" });
    }

    res.json({ success: true, quote: updated });
  });

  // Admin Orders
  app.get("/api/admin/orders", requireAdmin, async (_req, res) => {
    const orders = await db.listAllOrdersAdmin();
    res.json(orders);
  });

  // Admin Update Order Status
  app.post("/api/admin/orders/:id/status", requireAdmin, async (req, res) => {
    const parsed = AdminUpdateOrderStatusSchema.safeParse({
      orderId: req.params.id,
      status: req.body.status,
      trackingReference: req.body.trackingReference,
    });
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid order status transition" });
    }

    const updated = await db.updateOrderStatus(req.params.id, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ error: "Order not found" });
    }

    res.json({ success: true, order: updated });
  });

  // Admin Security Audit Logs
  app.get("/api/admin/audit-logs", requireAdmin, async (_req, res) => {
    const logs = await db.listAuditLogsAdmin(200);
    res.json(logs);
  });

  // Admin Premium Inquiries (BioArchitecture Studio Bespoke Development Requests)
  app.get("/api/admin/premium-requests", requireAdmin, async (_req, res) => {
    const list = await db.listPremiumRequestsAdmin();
    res.json(list);
  });

  app.post("/api/admin/premium-requests/:id/status", requireAdmin, async (req, res) => {
    const parsed = AdminUpdatePremiumRequestStatusSchema.safeParse({
      requestId: req.params.id,
      status: req.body.status,
    });
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid status value", details: parsed.error.issues });
    }

    const updated = await db.updatePremiumRequestStatus(req.params.id, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ error: "Premium request not found" });
    }

    logSecurityEvent("ADMIN_PREMIUM_REQUEST_STATUS_UPDATED", "INFO", req, {
      requestId: req.params.id,
      newStatus: parsed.data.status,
      adminId: (req as any).user?.id,
    }, (req as any).user?.id);

    res.json({ success: true, request: updated });
  });

  // ==========================================================================
  // VITE CLIENT ENTRY & STATIC ASSETS
  // ==========================================================================

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Spoon Generator Production Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
