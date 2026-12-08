import { timingSafeEqual } from "node:crypto";
import { getSecret, signAccessToken } from "./_shared/auth";
import { jsonResponse, optionsResponse, PagesContext, readJsonBody } from "./_shared/cors";

const BETA_TESTER_CODE = "IH-TESTER-2026";

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  if (request.method === "OPTIONS") return optionsResponse(request);
  if (request.method !== "POST") {
    return jsonResponse(request, { error: "Method not allowed" }, 405);
  }

  const body = await readJsonBody(request);
  if (!body) return jsonResponse(request, { error: "Invalid JSON request body" }, 400);
  const adminPassword = getSecret(env, "ADMIN_UNLOCK_PASSWORD");
  const password = body.password;
  if (typeof password !== "string") {
    return jsonResponse(request, { error: "Invalid password" }, 401);
  }

  if (password !== BETA_TESTER_CODE) {
    if (!adminPassword) {
      return jsonResponse(request, { error: "System unlock is not configured" }, 503);
    }

    const expected = Buffer.from(adminPassword, "utf8");
    const supplied = Buffer.from(password, "utf8");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return jsonResponse(request, { error: "Invalid password" }, 401);
    }
  }

  try {
    const token = signAccessToken("premium", env);
    return jsonResponse(request, { unlocked: true, token });
  } catch (error) {
    console.error("System unlock token signing failed:", error);
    return jsonResponse(request, { error: "System unlock is not configured" }, 503);
  }
}
