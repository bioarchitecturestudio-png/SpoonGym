import { z } from "zod";

// ----------------------------------------------------------------------------
// 1. AUTHENTICATION & SESSIONS
// ----------------------------------------------------------------------------
export const RegisterSchema = z.object({
  email: z.string().email("Invalid email format").max(255),
  fullName: z.string().min(2).max(128).trim(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128).optional(),
});

export const LoginSchema = z.object({
  email: z.string().email("Invalid email format").max(255),
  password: z.string().min(1).max(128).optional(),
});

export const VerifyEmailSchema = z.object({
  email: z.string().email("Invalid email format"),
  code: z.string().regex(/^\d{6}$/, "Verification code must be 6 digits"),
});

export const GoogleAuthSchema = z.object({
  credential: z.string().min(10, "Invalid Google credential token"),
});

// ----------------------------------------------------------------------------
// 2. PARAMETRIC UTENSIL DESIGN STATE
// ----------------------------------------------------------------------------
export const Point2DSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const ControlPointSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  handleIn: Point2DSchema.optional(),
  handleOut: Point2DSchema.optional(),
  isCorner: z.boolean().optional(),
  type: z.enum(["corner", "smooth", "symmetric"]).optional(),
  name: z.string().optional(),
  component: z.enum(["bowl", "neck", "handle"]).optional(),
  locked: z.boolean().optional(),
});

export const SplinePathSchema = z.object({
  id: z.string(),
  name: z.string(),
  points: z.array(ControlPointSchema),
  closed: z.boolean(),
  color: z.string().optional(),
  strokeWidth: z.number().optional(),
  filled: z.boolean().optional(),
});

export const DesignParametersSchema = z.object({
  overallLength: z.number().min(50).max(2500),
  maximumWidth: z.number().min(15).max(400),
  bowlLength: z.number().min(20).max(600),
  bowlWidth: z.number().min(15).max(400),
  bowlDepth: z.number().min(0).max(150),
  handleLength: z.number().min(20).max(2000),
  handleWidth: z.number().min(6).max(120),
  handleThickness: z.number().min(4).max(80),
  neckWidth: z.number().min(5).max(100),
  curvature: z.number().min(0).max(100),
  taper: z.number().min(0).max(100),
  symmetry: z.boolean(),
  wallThickness: z.number().optional(),
  lipAngle: z.number().optional(),
  hasHangingHole: z.boolean().optional(),
  hangingHoleDiameter: z.number().optional(),
  hangingHoleDistance: z.number().optional(),
  hasSlots: z.boolean().optional(),
  slotCount: z.number().min(1).max(10).optional(),
  slotLength: z.number().optional(),
  slotWidth: z.number().optional(),
  slotSpacing: z.number().optional(),
  customPerforations: z.array(z.any()).optional(),
  handleCustomization: z.any().optional(),
  grainOrientation: z.string().optional(),
  woodSpecies: z.string().optional(),
});

export const CanonicalDesignStateSchema = z.object({
  id: z.string().min(4).max(64),
  version: z.number().int().min(1),
  name: z.string().min(1).max(128),
  presetId: z.string().min(1).max(64),
  category: z.string().min(1).max(64),
  units: z.enum(["mm", "in"]),
  parameters: DesignParametersSchema,
  topGeometry: z.object({
    outline: SplinePathSchema,
    innerBowl: SplinePathSchema.optional(),
    centerline: SplinePathSchema.optional(),
  }),
  frontGeometry: z.object({
    topProfile: SplinePathSchema,
    bottomProfile: SplinePathSchema,
    thicknessProfile: SplinePathSchema.optional(),
  }),
  transforms: z.object({
    position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
    rotation: z.object({ x: z.number(), y: z.number(), z: z.number() }),
    scale: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  }),
  dimensions: z.array(z.any()),
  displaySettings: z.any(),
  designStats: z.any().optional(),
  manufacturingMetadata: z.any().optional(),
  customerMetadata: z.any().optional(),
  isPublic: z.boolean().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

// ----------------------------------------------------------------------------
// 3. PORTABLE DESIGN LOG IMPORT / EXPORT VALIDATION
// ----------------------------------------------------------------------------
export const PortableDesignLogSchema = z.object({
  "design.json": CanonicalDesignStateSchema,
  "metadata.json": z.object({
    format: z.literal("spoon-generator-design-log"),
    formatVersion: z.literal("1.0.0"),
    designId: z.string(),
    designVersion: z.number(),
    name: z.string(),
    exportedAt: z.string(),
    checksum: z.string().optional(),
    dimensionsSummary: z.object({
      overallLength: z.number(),
      maximumWidth: z.number(),
      bowlDepth: z.number(),
      units: z.enum(["mm", "in"]),
    }),
  }),
  "design.svg": z.string().min(50).max(5_000_000), // Max 5MB SVG
  "preview.png": z.string().optional(), // base64 or binary
});

// ----------------------------------------------------------------------------
// 4. COMMERCIAL QUOTE & ORDER VALIDATION
// ----------------------------------------------------------------------------
export const CustomerInfoSchema = z.object({
  fullName: z.string().min(2).max(128).trim(),
  email: z.string().email().max(255),
  company: z.string().max(128).optional().default(""),
  phone: z.string().max(32).optional().default(""),
  deliveryAddress: z.string().min(8).max(500).trim(),
  notes: z.string().max(1000).optional().default(""),
});

export const CreateQuoteRequestSchema = z.object({
  designId: z.string().min(4).max(64),
  designVersion: z.number().int().min(1),
  quantity: z.number().int().min(1).max(5000),
  serviceLevel: z.enum(["CUSTOM", "SMALL SERIES", "PROFESSIONAL", "INDUSTRIAL"]),
  facilityId: z.string().min(4).max(64),
  customer: CustomerInfoSchema,
  idempotencyKey: z.string().min(8).max(128).optional(),
});

export const ConfirmOrderRequestSchema = z.object({
  quoteId: z.string().min(4).max(64),
  idempotencyKey: z.string().min(8).max(128),
});

// ----------------------------------------------------------------------------
// 5. AI ASSISTANT STRUCTURED COMMAND
// ----------------------------------------------------------------------------
export const AICommandRequestSchema = z.object({
  prompt: z.string().min(2).max(500).trim(),
  currentDesign: z.object({
    id: z.string().optional(),
    units: z.enum(["mm", "in"]).optional(),
    parameters: z.record(z.string(), z.any()).optional(),
  }),
});

export const DesignOperationSchema = z.object({
  type: z.enum([
    "setParameter",
    "increase",
    "decrease",
    "setUnit",
    "setView",
    "setWoodFinish",
    "setQuantity",
    "recommendFacility",
  ]),
  target: z.string(),
  value: z.union([z.number(), z.boolean(), z.string()]),
});

export const DiffItemSchema = z.object({
  property: z.string(),
  oldValue: z.string(),
  newValue: z.string(),
  changeText: z.string(),
});

export const AIStructuredResponseSchema = z.object({
  interpretedIntent: z.string(),
  operations: z.array(DesignOperationSchema),
  summaryMessage: z.string(),
  diffSummary: z.array(DiffItemSchema),
  recommendationParams: z.record(z.string(), z.any()).optional(),
});

// ----------------------------------------------------------------------------
// 6. ADMIN ACTIONS
// ----------------------------------------------------------------------------
export const AdminUpdateUserRoleSchema = z.object({
  userId: z.string().min(4).max(64),
  role: z.enum(["FREE", "PRO", "ADMIN"]),
});

export const AdminUpdateOrderStatusSchema = z.object({
  orderId: z.string().min(4).max(64),
  status: z.enum([
    "SUBMITTED",
    "CONFIRMED",
    "TOOLPATH_GENERATED",
    "CNC_MILLING",
    "HAND_FINISHING",
    "DISPATCHED",
    "DELIVERED",
    "CANCELED",
  ]),
  trackingReference: z.string().max(64).optional(),
});

export const AdminUpdateQuoteStatusSchema = z.object({
  quoteId: z.string().min(4).max(64),
  status: z.enum([
    "PENDING_CONFIRMATION",
    "CONFIRMED",
    "IN_REVIEW",
    "TOOLPATH_VERIFIED",
    "IN_PRODUCTION",
    "COMPLETED",
    "CANCELED",
  ]),
});

// ----------------------------------------------------------------------------
// 7. PREMIUM BESPOKE INQUIRIES & SERVICES
// ----------------------------------------------------------------------------
export const CreatePremiumRequestSchema = z.object({
  fullName: z.string().min(2, "Name is required").max(128),
  email: z.string().email("Invalid email format").max(255),
  company: z.string().max(128).optional(),
  phone: z.string().max(40).optional(),
  country: z.string().max(80).optional(),
  serviceTypes: z.array(z.string()).min(1, "Select at least one service category"),
  woodPreferences: z.array(z.string()).optional().default([]),
  scaleVolume: z.string().min(2),
  budgetRange: z.string().min(2),
  estimatedTimeline: z.string().min(2),
  designId: z.string().max(64).optional(),
  designName: z.string().max(128).optional(),
  designStateSnapshot: z.any().optional(),
  projectBrief: z.string().min(10, "Please provide at least a brief description of your requirements").max(5000),
});

export const AdminUpdatePremiumRequestStatusSchema = z.object({
  requestId: z.string().min(4).max(64),
  status: z.enum([
    "PENDING_REVIEW",
    "CONTACTED",
    "PROPOSAL_SENT",
    "IN_PROGRESS",
    "COMPLETED",
    "ARCHIVED",
  ]),
});

