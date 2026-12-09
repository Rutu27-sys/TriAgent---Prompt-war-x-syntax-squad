import type { GoogleGenAI } from "@google/genai";
import type { z } from "zod";

export const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const FALLBACK_CANDIDATES = [
  MODEL,
  ...(process.env.GEMINI_MODELS
    ? process.env.GEMINI_MODELS.split(",").map((m) => m.trim()).filter(Boolean)
    : ["gemini-2.5-flash", "gemini-2.5-flash-lite"]),
];

export const MODELS = [...new Set(FALLBACK_CANDIDATES)];

/** Calls one agent, validates its JSON, retries on malformed output, and falls back across models before deadline. */
export async function callAgent<T>(
  genai: GoogleGenAI,
  name: string,
  system: string,
  payload: unknown,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  deadline: number
): Promise<T> {
  let lastErr: unknown = null;

  for (const model of MODELS) {
    if (deadline - Date.now() < 6000) {
      throw new Error(`${name}: ran out of time budget`);
    }

    let note = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left < 6000) {
        if (lastErr) throw new Error(`${name} failed: ${(lastErr as Error).message}`);
        throw new Error(`${name}: ran out of time budget`);
      }

      try {
        const res = await Promise.race([
          genai.models.generateContent({
            model,
            contents: JSON.stringify(payload) + note,
            config: {
              systemInstruction: system,
              responseMimeType: "application/json",
              temperature: 0.4,
            },
          }),
          new Promise<never>((_, rej) =>
            setTimeout(() => rej(new Error("timed out")), Math.min(25000, left - 1000))
          ),
        ]);

        const raw = (res.text ?? "").replace(/^```(?:json)?|```$/g, "").trim();
        const parsed = schema.safeParse(JSON.parse(raw));
        if (parsed.success) return parsed.data;

        lastErr = new Error(
          `${model} validation failed: ${parsed.error.issues
            .slice(0, 3)
            .map((i) => `${i.path.join(".")} ${i.message}`)
            .join("; ")}`
        );
        note = `\n\nYour previous output failed validation: ${parsed.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join(".")} ${i.message}`)
          .join("; ")}. Return corrected JSON only.`;
      } catch (e) {
        lastErr = e;
        note = "\n\nYour previous output was not valid JSON. Return valid JSON only.";
      }
    }
  }

  throw new Error(
    `${name} failed across models (${MODELS.join(" → ")}): ${
      lastErr instanceof Error ? lastErr.message : "unknown error"
    }`
  );
}