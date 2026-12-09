const fallbackOrigin = "https://www.auto-forensic.com";

export function getCorsOrigin(origin: unknown): string {
  if (
    origin === "https://auto-forensic.com" ||
    origin === "https://www.auto-forensic.com" ||
    (typeof origin === "string" && /^http:\/\/localhost:\d+$/.test(origin))
  ) {
    return origin;
  }
  return fallbackOrigin;
}

export function applyApiCors(req: any, res: any): boolean {
  res.setHeader("Access-Control-Allow-Origin", getCorsOrigin(req.headers?.origin));
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Requested-With, baggage, sentry-trace",
  );
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}
