import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { verifyAccessToken } from "./_auth.js";
import { applyApiCors } from "./_cors.js";

function getSignedTrialCookieValue(count: number, secret: string) {
  const sig = crypto.createHmac("sha256", secret).update(`af_trial_used_v1:${count}`).digest("hex");
  return `${count}.${sig}`;
}

function getFreeTrialCount(req: any, secret: string): number {
  const rawCookie = req.headers?.cookie || "";
  const match = rawCookie.match(/(?:^|;\s*)af_trial_used=([^;]+)/);
  if (!match) return 0;
  const cookieParts = match[1].split(".");
  const count = Number(cookieParts[0]);
  if (
    cookieParts.length !== 2 ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 2
  ) {
    return 0;
  }
  if (match[1] === getSignedTrialCookieValue(count, secret)) return count;

  const legacySignature = crypto.createHmac("sha256", secret).update("af_trial_used_v1").digest("hex");
  return count === 1 && match[1] === `1.${legacySignature}` ? 1 : 0;
}

function isDiagnosisResult(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.result === "string" &&
    result.result.trim().length > 0 &&
    typeof result.parts_appraisal === "string" &&
    result.parts_appraisal.trim().length > 0 &&
    typeof result.labor_fee === "string" &&
    result.labor_fee.trim().length > 0
  );
}

function getInlineData(value: unknown, fallbackMimeType: string) {
  if (typeof value !== "string" || !value) {
    return null;
  }

  const dataUrlMatch = value.match(/^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/s);
  return dataUrlMatch
    ? { mimeType: dataUrlMatch[1], data: dataUrlMatch[2] }
    : { mimeType: fallbackMimeType, data: value };
}

export default async function handler(req: any, res: any) {
  if (applyApiCors(req, res)) return;
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Server GEMINI_API_KEY is missing" });
  }

  const authorization = req.headers?.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  const isPaidUser = Boolean(token && verifyAccessToken(token));
  const cookieSecret = process.env.APP_AUTH_SECRET || process.env.AUTH_SECRET;
  let freeTrialCount = 0;

  if (!isPaidUser) {
    if (!cookieSecret) {
      return res.status(500).json({ error: "Server APP_AUTH_SECRET is missing" });
    }
    freeTrialCount = getFreeTrialCount(req, cookieSecret);
    if (freeTrialCount >= 2) {
      return res.status(401).json({ paywallRequired: true });
    }
  }

  const {
    issue = "",
    marketRegion = "na",
    currencySymbol = "$",
    vehicleType = "Car",
    appSection = "Common Symptoms",
    appLanguage = "en",
    audioBase64,
    imageBase64,
  } = req.body || {};
  const prompt = `You are an elite automotive forensic AI master mechanic and diagnostic specialist.

CORE DIAGNOSTIC DIRECTIVE:
- Analyze the driver issue and any attached audio or image telemetry with forensic precision.
- If the issue text is a native capture marker (such as "[Acoustic Audio Capture File Passed Natively]" or "[Camera Snapshot Captured Natively]"), treat the attached audio or image directly as the complete primary evidence—do not complain about missing text.
- Commit decisively to the SINGLE most probable mechanical, electrical, or structural root cause first, explaining the exact acoustic frequency/cadence or visual evidence behind your finding, followed by concise verification and repair steps. Avoid vague "could be this or that" hedging lists.
- For general conversational or informational automotive questions with no fault evidence, answer directly with clear step-by-step guidance and set parts_appraisal and labor_fee to "N/A".

VEHICLE & POWERTRAIN DOMAIN RULES (Selected Vehicle: "${vehicleType}"):
- EV: Restrict diagnosis strictly to electric drivetrain, traction motor bearings, reduction gearbox, inverter, 12V/HV battery, cooling loop, charging port, and brakes. Never suggest engine oil, spark plugs, exhaust, clutch, or timing belts.
- Heavy Vehicle / Diesel: Normal high-compression diesel engines produce a rapid, rhythmic injector clatter baseline—do not misclassify normal diesel idle as rod knock or lifter failure unless distinct abnormal metallic impacts, turbo boost whistles, or pneumatic air-brake leaks are present.
- Bike / Car: Pinpoint exact subsystems (e.g., exhaust manifold/gasket leak, timing chain tensioner, tappet clearance, serpentine belt/pulley, wheel bearing, injector misfire).

HEALTHY BASELINE VS. FAULT RULE:
- If the attached photo shows a clean, intact component with no leaks, cracks, corrosion, or wear—or if the audio reflects a normal, healthy operating baseline with no abnormal knocks, leaks, squeals, or grinding—explicitly confirm the healthy condition and set both parts_appraisal and labor_fee to "${currencySymbol}0".

MULTI-MARKET CURRENCY & LANGUAGE RULES:
- Market region: "${marketRegion}" | Currency symbol: "${currencySymbol}".
- Format every parts and labor estimate using "${currencySymbol}" and realistic local workshop pricing for "${marketRegion}".
- Write the complete "result" value in the native language and script for appLanguage: "${appLanguage}".

STRICT RESPONSE CONTRACT:
- Return one valid JSON object only, without markdown or code fences.
- Exact string fields: "result", "parts_appraisal", and "labor_fee".

Vehicle issue: ${typeof issue === "string" ? issue : ""}
Market region: ${marketRegion}
Vehicle type: ${vehicleType}
App section: ${appSection}
App language: ${appLanguage}`;

  const contents: any[] = [{ text: prompt }];
  const audio = getInlineData(audioBase64, "audio/webm");
  if (audio) {
    contents.push({ inlineData: audio });
  }
  const image = getInlineData(imageBase64, "image/jpeg");
  if (image) {
    contents.push({ inlineData: image });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents,
      config: { responseMimeType: "application/json" },
    });
    const text = response.text?.trim();
    if (!text) {
      return res.status(502).json({ error: "The diagnosis service returned an empty response." });
    }

    const cleanJsonContent = text.replace(/```json/g, "").replace(/```/g, "").trim();
    let diagnosis: unknown;
    try {
      diagnosis = JSON.parse(cleanJsonContent);
    } catch {
      return res.status(502).json({ error: "The diagnosis service returned invalid report data." });
    }
    if (!isDiagnosisResult(diagnosis)) {
      return res.status(502).json({ error: "The diagnosis service returned an incomplete report." });
    }

    if (!isPaidUser && cookieSecret) {
      const signedCookie = getSignedTrialCookieValue(Math.min(freeTrialCount + 1, 2), cookieSecret);
      res.setHeader(
        "Set-Cookie",
        `af_trial_used=${signedCookie}; HttpOnly; SameSite=None; Secure; Path=/; Max-Age=31536000`
      );
    }
    return res.status(200).json({ text });
  } catch (error: any) {
    console.error("Raw internal diagnosis error:", error);
    return res.status(500).json({ error: "An unexpected server error occurred." });
  }
}
