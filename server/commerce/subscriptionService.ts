import crypto from "node:crypto";
import { db, DbSubscription } from "../db/database";
import { logSecurityEvent } from "../security/auditLogger";

export interface SubscriptionWebhookEvent {
  id: string;
  type: string;
  created: number;
  data: {
    object: {
      id: string;
      customer: string;
      customer_email?: string;
      status: string;
      current_period_end?: number;
      metadata?: {
        userId?: string;
        planTier?: string;
      };
    };
  };
}

export function verifyWebhookSignature(
  rawPayload: string,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  try {
    // Format: t=timestamp,v1=signature
    const parts = signatureHeader.split(",");
    const timestampPart = parts.find((p) => p.startsWith("t="));
    const signaturePart = parts.find((p) => p.startsWith("v1="));

    if (!timestampPart || !signaturePart) return false;

    const timestamp = timestampPart.slice(2);
    const signature = signaturePart.slice(3);

    // Replay attack prevention: must be within 5 minutes (300 seconds)
    const eventTime = parseInt(timestamp, 10);
    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - eventTime) > 300) {
      return false;
    }

    const signedPayload = `${timestamp}.${rawPayload}`;
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(signedPayload)
      .digest("hex");

    const sigA = Buffer.from(signature);
    const sigB = Buffer.from(expectedSignature);

    return sigA.length === sigB.length && crypto.timingSafeEqual(sigA, sigB);
  } catch (err) {
    return false;
  }
}

export async function handleSubscriptionWebhook(event: SubscriptionWebhookEvent): Promise<void> {
  const eventId = event.id;
  // Prevent duplicate processing of the same webhook event
  const existingKey = await db.getIdempotencyKey(`webhook_${eventId}`);
  if (existingKey) {
    return;
  }

  const subObj = event.data.object;
  const userId = subObj.metadata?.userId;

  let user = userId ? await db.findUserById(userId) : null;
  if (!user && subObj.customer_email) {
    user = await db.findUserByEmail(subObj.customer_email);
  }

  if (!user) {
    logSecurityEvent("WEBHOOK_USER_NOT_FOUND", "WARNING", undefined, {
      customerId: subObj.customer,
      email: subObj.customer_email,
    });
    return;
  }

  if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated") {
    const isPro = subObj.status === "active" || subObj.status === "trialing";
    if (isPro) {
      await db.updateUserRole(user.id, "PRO");
      const subRecord: DbSubscription = {
        id: `sub_${subObj.id}`,
        user_id: user.id,
        provider: "stripe",
        subscription_id: subObj.id,
        customer_id: subObj.customer,
        status: subObj.status as any,
        plan_tier: "PRO",
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(
          (subObj.current_period_end || Math.floor(Date.now() / 1000) + 30 * 86400) * 1000
        ).toISOString(),
        cancel_at_period_end: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      await db.upsertSubscription(subRecord);
    }
  } else if (event.type === "customer.subscription.deleted") {
    // Only downgrade if not an ADMIN
    if (user.role !== "ADMIN") {
      await db.updateUserRole(user.id, "FREE");
    }
  }

  await db.setIdempotencyKey({
    key: `webhook_${eventId}`,
    user_id: user.id,
    request_path: "/api/webhooks/stripe",
    response_code: 200,
    response_body_json: { received: true },
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
  });

  logSecurityEvent("SUBSCRIPTION_WEBHOOK_PROCESSED", "INFO", undefined, {
    eventType: event.type,
    userId: user.id,
    status: subObj.status,
  }, user.id);
}
