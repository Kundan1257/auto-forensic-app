const allowedOrigins = new Set([
  "https://auto-forensic.com",
  "https://www.auto-forensic.com",
  "https://localhost",
  "capacitor://localhost",
]);

export function applyApiCors(req: any, res: any): boolean {
  const origin = req.headers?.origin;
  if (typeof origin === "string" && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}
