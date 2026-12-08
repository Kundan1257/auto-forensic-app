import { createHmac, timingSafeEqual } from "node:crypto";
import { getSecret, signAccessToken } from "../../_shared/auth";
import { jsonResponse, optionsResponse, PagesContext, readJsonBody } from "../../_shared/cors";

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  if (request.method === "OPTIONS") return optionsResponse(request);
  if (request.method !== "POST") {
    return jsonResponse(request, { verified: false, error: "Method not allowed" }, 405);
  }

  const body = await readJsonBody(request);
  if (!body) {
    return jsonResponse(request, { verified: false, error: "Invalid JSON request body" }, 400);
  }
  const tier = body.tier;
  if (tier !== "6h" && tier !== "24h") {
    return jsonResponse(request, { verified: false, error: "Invalid pass tier." }, 400);
  }

  const razorpayKeySecret = getSecret(env, "RAZORPAY_KEY_SECRET");
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_payment_link_id,
    razorpay_payment_link_reference_id,
    razorpay_payment_link_status,
    razorpay_signature,
  } = body;
  const hasSignature = typeof razorpay_signature === "string" && razorpay_signature.length > 0;

  if (hasSignature && typeof razorpay_payment_id !== "string") {
    return jsonResponse(request, { verified: false, error: "Missing payment proof." }, 400);
  }

  if (hasSignature && !/^[a-f\d]{64}$/i.test(razorpay_signature)) {
    return jsonResponse(request, { verified: false, error: "Invalid payment signature." }, 400);
  }

  if (hasSignature && !razorpayKeySecret) {
    return jsonResponse(request, { verified: false, error: "Payment verification is not configured." }, 503);
  }

  let signedPayload: string;
  if (hasSignature && typeof razorpay_order_id === "string" && razorpay_order_id) {
    signedPayload = `${razorpay_order_id}|${razorpay_payment_id}`;
  } else if (hasSignature && (
    typeof razorpay_payment_link_id === "string" && razorpay_payment_link_id &&
    typeof razorpay_payment_link_reference_id === "string" && razorpay_payment_link_reference_id &&
    razorpay_payment_link_status === "paid"
  )) {
    signedPayload = `${razorpay_payment_link_id}|${razorpay_payment_link_reference_id}|${razorpay_payment_link_status}|${razorpay_payment_id}`;
  } else if (hasSignature) {
    return jsonResponse(request, { verified: false, error: "Missing signed order or paid-link details." }, 400);
  }

  if (hasSignature) {
    const expectedSignature = createHmac("sha256", razorpayKeySecret!)
      .update(signedPayload!)
      .digest();
    const suppliedSignature = Buffer.from(razorpay_signature, "hex");
    if (
      suppliedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(suppliedSignature, expectedSignature)
    ) {
      return jsonResponse(request, { verified: false, error: "Payment signature mismatch." }, 401);
    }
  }

  try {
    const token = signAccessToken(tier, env);
    return jsonResponse(request, { verified: true, token });
  } catch (error) {
    console.error("Payment verification token signing failed:", error);
    return jsonResponse(request, { verified: false, error: "Payment verification is not configured." }, 503);
  }
}
