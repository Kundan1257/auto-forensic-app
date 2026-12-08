import { createHmac, timingSafeEqual } from "node:crypto";

export type SecretsEnv = Record<string, string | undefined>;

interface AccessTokenPayload {
  role: string;
  exp: number;
}

export function getSecret(env: SecretsEnv, name: string): string | undefined {
  return env[name] || process.env[name];
}

export function signAccessToken(role: string, env: SecretsEnv): string {
  const secret = getSecret(env, "APP_AUTH_SECRET") || getSecret(env, "AUTH_SECRET");
  if (!secret) {
    throw new Error("APP_AUTH_SECRET or AUTH_SECRET is not configured");
  }

  const ttlSeconds = role === "24h" ? 24 * 60 * 60 : 6 * 60 * 60;
  const payload: AccessTokenPayload = {
    role,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifyAccessToken(token: string, env: SecretsEnv): AccessTokenPayload | null {
  const secret = getSecret(env, "APP_AUTH_SECRET") || getSecret(env, "AUTH_SECRET");
  if (!secret || typeof token !== "string") {
    return null;
  }

  const [encodedPayload, encodedSignature, ...extraParts] = token.split(".");
  if (!encodedPayload || !encodedSignature || extraParts.length > 0) {
    return null;
  }

  const expectedSignature = createHmac("sha256", secret).update(encodedPayload).digest();
  const suppliedSignature = Buffer.from(encodedSignature, "base64url");
  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as AccessTokenPayload;
    if (
      typeof payload.role !== "string" ||
      typeof payload.exp !== "number" ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
