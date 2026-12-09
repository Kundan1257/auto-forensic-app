import { GoogleGenAI } from "@google/genai";
import { getSecret } from "./_shared/auth";
import { jsonResponse, optionsResponse, PagesContext, readJsonBody } from "./_shared/cors";

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function getInlineData(value: unknown, fallbackMimeType: string) {
  if (typeof value !== "string" || !value.includes("base64,")) {
    return null;
  }

  const mimeType = value.substring(value.indexOf(":") + 1, value.indexOf(";"));
  const data = value.substring(value.indexOf("base64,") + 7);
  return { mimeType: mimeType || fallbackMimeType, data };
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const body = await readJsonBody(request);
  if (!body) return jsonResponse(request, { error: "Invalid JSON request body" }, 400);

  const { market_region, vehicle_type, app_section, user_issue, image, audio, app_language } = body;
  if (!market_region || !vehicle_type || !app_section) {
    return jsonResponse(request, {
      error: "Missing required parameters: market_region, vehicle_type, and app_section are mandatory fields.",
    }, 400);
  }

  const apiKey = getSecret(env, "GEMINI_API_KEY");
  if (!apiKey) {
    return jsonResponse(request, { error: "Server GEMINI_API_KEY is missing" }, 500);
  }

  const payloadParts: GeminiPart[] = [];
  const imageData = getInlineData(image, "image/jpeg");
  if (imageData) payloadParts.push({ inlineData: imageData });

  const audioData = getInlineData(audio, "audio/mp3");
  if (audioData) payloadParts.push({ inlineData: audioData });

  payloadParts.push({
    text: `You are an elite automotive forensic AI expert, conversation guide, and master mechanic.

CORE MISSION OBJECTIVE DETERMINATION RULES:
Analyze the vehicle issue description: "${user_issue || "General Conversation and Inquiry Mode"}" for vehicle category node: ${vehicle_type}.

1. GENERAL AUTOMOTIVE INQUIRY & CHAT DIRECTIVE:
- Autonomously evaluate the user input intent. If the query is conversational, instructional, or informational, answer the user directly with comprehensive, step-by-step guidance arrays based on your complete internal automotive intelligence database. Do not use rigid response templates or ask troubleshooting questions unless a clear mechanical failure sound scan or diagnostic issue is present. Keep the cost parameters completely clean.

2. MULTIMODAL ACOUSTIC SCAN & PHOTO APPRAISAL DIRECTIVE:
- If an audio file chunk or component photo frame binary data payload is present inside this multimodal package, inspect the telemetry variables with absolute precision.
- If the vehicle uses a "DIESEL" high-compression powertrain node, expect a rapid, loud rhythmic injection clatter cadence as its completely optimal operational baseline. Do NOT mistake normal healthy diesel idling noise for lifter defects or rod knocks.
- If the audio wave spectrum cadence is perfectly uniform, steady, quiet, or lacks chaotic metallic friction thuds, classify the powertrain as 100% optimal. Set your parts_appraisal and labor_fee fields explicitly to "₹0".
- If clear asymmetrical structural engine knock waves, cylinder misfire logs, or physical photo defects are identified, provide a detailed mechanical forensic cause analysis and use your internal tracking dataset to calculate an accurate, dynamic parts and workshop labor fee projection.

CRITICAL UNBREAKABLE CONDITION: You MUST write your complete textual response answer in the native language script corresponding to this short ISO code: ${app_language || "en"}.

RESPONSE FORMAT CONTRACT:
You MUST respond with a single, perfectly formatted JSON data object structure matching this exact shape. Do not wrap it in markdown code block markers like \`\`\`json. Output raw JSON fields only:
{
  "result": "Your full comprehensive step-by-step instructional answer or complete automotive diagnostic forensic cause report analysis text here.",
  "parts_appraisal": "Direct calculated price string here (e.g., ₹0, ₹3,500 - ₹5,000, or N/A)",
  "labor_fee": "Direct calculated workshop labor fee string here (e.g., ₹0, ₹1,200 - ₹1,800, or N/A)"
}

--- MULTIMODAL INTEGRATION MATRIX ---
Market Region Code: ${market_region}
Selected Vehicle Category: ${vehicle_type}
Current Selected App Section Focus: ${app_section}`,
  });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const aiResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: payloadParts,
      config: { responseMimeType: "application/json" },
    });
    const outputText = aiResponse.text || "";
    let result: unknown;
    try {
      result = JSON.parse(outputText);
    } catch {
      result = {
        result: outputText,
        parts_appraisal: outputText,
        labor_fee: outputText,
      };
    }

    return jsonResponse(request, result);
  } catch (error) {
    console.error("Raw internal evaluation error:", error);
    return jsonResponse(request, { error: "An unexpected server error occurred." }, 500);
  }
}

export function onRequestOptions(context: PagesContext): Response {
  return optionsResponse(context.request);
}
