const fallbackOrigin = "https://www.auto-forensic.com";

function getCorsOrigin(origin: string | null): string {
  if (
    origin === "https://auto-forensic.com" ||
    origin === "https://www.auto-forensic.com" ||
    (origin !== null && /^http:\/\/localhost:\d+$/.test(origin))
  ) {
    return origin;
  }
  return fallbackOrigin;
}

export function corsHeaders(request: Request): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Origin": getCorsOrigin(request.headers.get("Origin")),
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, baggage, sentry-trace",
    "Access-Control-Max-Age": "86400",
    "Access-Control-Allow-Credentials": "true",
    "Vary": "Origin",
  });
  return headers;
}

export function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  additionalHeaders?: HeadersInit,
): Response {
  const headers = corsHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  new Headers(additionalHeaders).forEach((value, key) => headers.set(key, value));
  return new Response(JSON.stringify(body), { status, headers });
}

export function optionsResponse(request: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export interface PagesContext {
  request: Request;
  env: Record<string, string | undefined>;
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? body as Record<string, unknown>
      : {};
  } catch {
    return null;
  }
}
