import crypto from "node:crypto";
import { db, DbQuote, DbOrder, DbUser } from "../db/database";
import { calculateServerPricing, ServerPricingResult } from "./pricingService";
import { verifyFacilityFit } from "./facilityService";
import { logSecurityEvent } from "../security/auditLogger";

export interface CreateQuoteInput {
  designId: string;
  designVersion: number;
  quantity: number;
  serviceLevel: "CUSTOM" | "SMALL SERIES" | "PROFESSIONAL" | "INDUSTRIAL";
  facilityId: string;
  customer: {
    fullName: string;
    email: string;
    company?: string;
    phone?: string;
    deliveryAddress: string;
    notes?: string;
  };
  idempotencyKey?: string;
}

export async function createServerQuote(
  user: DbUser,
  input: CreateQuoteInput,
  reqIp?: string
): Promise<{ quote: DbQuote; pricing: ServerPricingResult; emailNotification: any }> {
  // 1. Idempotency Check
  if (input.idempotencyKey) {
    const existingKey = await db.getIdempotencyKey(input.idempotencyKey);
    if (existingKey) {
      logSecurityEvent("IDEMPOTENT_DUPLICATE_QUOTE_PREVENTED", "INFO", undefined, {
        key: input.idempotencyKey,
        userId: user.id,
      }, user.id);
      return existingKey.response_body_json;
    }
  }

  // 2. Validate Design Ownership & Exact Version (IDOR Prevention)
  const design = await db.getDesignById(input.designId);
  if (!design) {
    throw new Error("Target design not found");
  }

  // If design has an owner and it's not public, strictly verify ownership
  if (design.user_id && design.user_id !== user.id && !design.is_public) {
    logSecurityEvent("IDOR_DESIGN_ACCESS_PREVENTED", "ALERT", undefined, {
      requestedDesignId: input.designId,
      designOwner: design.user_id,
      actingUser: user.id,
    }, user.id);
    throw new Error("Access denied: You do not own this design state");
  }

  if (design.version !== input.designVersion) {
    throw new Error(
      `Version mismatch: Server has version ${design.version}, request specified version ${input.designVersion}. Please reload current design state.`
    );
  }

  // 3. Verify Volume or Enterprise requirement for PRO users
  if (input.quantity >= 25 && user.role === "FREE") {
    throw new Error("Volume manufacturing batches (25+ units) require an active PRO membership.");
  }

  // 4. Verify Facility Availability and Machine Envelope
  const fitCheck = await verifyFacilityFit(
    input.facilityId,
    design.parameters_json,
    input.quantity,
    input.serviceLevel
  );

  if (!fitCheck) {
    throw new Error("Selected manufacturing facility is invalid or currently inactive");
  }

  if (!fitCheck.isDimensionallyFeasible) {
    throw new Error(
      `Dimensional violation: ${fitCheck.dimensionalViolations.join(" ")}`
    );
  }

  // 5. Calculate Pricing Strictly on the Backend
  const pricing = calculateServerPricing(
    design.parameters_json,
    input.quantity,
    input.serviceLevel,
    "USD"
  );

  const year = new Date().getFullYear();
  const randomSerial = crypto.randomInt(10000, 99999);
  const quoteNumber = `QUO-${year}-${randomSerial}`;
  const quoteId = `quo_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

  const expiresAt = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString(); // 14 days validity

  const quote: DbQuote = {
    id: quoteId,
    quote_number: quoteNumber,
    user_id: user.id,
    design_id: design.id,
    design_version: design.version,
    facility_id: input.facilityId,
    quantity: input.quantity,
    service_level: input.serviceLevel,
    base_cost: pricing.baseDesignCost,
    material_cost: pricing.materialCost,
    fabrication_cost: pricing.fabricationCost,
    finishing_cost: pricing.finishingCost,
    packaging_cost: pricing.packagingCost,
    delivery_cost: pricing.estimatedDeliveryCost,
    discount_percent: pricing.volumeDiscountPercentage,
    discount_amount: pricing.volumeDiscountAmount,
    subtotal: pricing.subtotal,
    taxes: pricing.estimatedTaxes,
    total: pricing.total,
    currency: pricing.currency,
    customer_info_json: input.customer,
    status: "PENDING_CONFIRMATION",
    idempotency_key: input.idempotencyKey,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  await db.createQuote(quote);

  // Email notice payload
  const emailNotification = {
    to: input.customer.email,
    recipientName: input.customer.fullName,
    quoteNumber: quote.quote_number,
    facilityName: fitCheck.facility.name,
    totalAmount: `$${pricing.total.toFixed(2)} USD`,
    unitPrice: `$${pricing.unitPrice.toFixed(2)} USD`,
    quantity: input.quantity,
    serviceLevel: input.serviceLevel,
    timestamp: new Date().toISOString(),
    status: "DISPATCHED_TO_FACILITY",
  };

  const responsePayload = {
    quote,
    pricing,
    emailNotification,
  };

  // Record Idempotency Key
  if (input.idempotencyKey) {
    await db.setIdempotencyKey({
      key: input.idempotencyKey,
      user_id: user.id,
      request_path: "/api/quotes",
      response_code: 201,
      response_body_json: responsePayload,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    });
  }

  logSecurityEvent("QUOTE_CREATED_SUCCESSFULLY", "INFO", undefined, {
    quoteId: quote.id,
    quoteNumber: quote.quote_number,
    userId: user.id,
    total: quote.total,
    quantity: quote.quantity,
    facilityId: input.facilityId,
    ip: reqIp,
  }, user.id);

  return responsePayload;
}

export async function convertQuoteToOrder(
  user: DbUser,
  quoteId: string,
  idempotencyKey: string
): Promise<DbOrder> {
  const existingKey = await db.getIdempotencyKey(idempotencyKey);
  if (existingKey) {
    return existingKey.response_body_json;
  }

  const quote = await db.getQuoteById(quoteId);
  if (!quote) {
    throw new Error("Quote not found");
  }

  if (quote.user_id !== user.id && user.role !== "ADMIN") {
    throw new Error("Access denied: Quote belongs to another user account");
  }

  if (new Date(quote.expires_at).getTime() < Date.now()) {
    throw new Error("Quote has expired. Please generate a new quote.");
  }

  const year = new Date().getFullYear();
  const serial = crypto.randomInt(10000, 99999);
  const orderNumber = `ORD-${year}-${serial}`;
  const orderId = `ord_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

  const order: DbOrder = {
    id: orderId,
    order_number: orderNumber,
    quote_id: quote.id,
    user_id: user.id,
    status: "SUBMITTED",
    total_amount: quote.total,
    currency: quote.currency,
    tracking_reference: `TRK-SAFKER-${serial}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  await db.createOrder(order);
  await db.updateQuoteStatus(quote.id, "CONFIRMED");

  await db.setIdempotencyKey({
    key: idempotencyKey,
    user_id: user.id,
    request_path: "/api/orders/confirm",
    response_code: 201,
    response_body_json: order,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
  });

  logSecurityEvent("ORDER_SUBMITTED_SUCCESSFULLY", "INFO", undefined, {
    orderId: order.id,
    orderNumber: order.order_number,
    quoteId: quote.id,
    userId: user.id,
    amount: order.total_amount,
  }, user.id);

  return order;
}
