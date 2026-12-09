import type { GoogleGenAI } from "@google/genai";
import type { z } from "zod";

export const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

/** Calls one agent, validates its JSON, retries once on malformed output, honours a global deadline. */
export async function callAgent<T>(genai: GoogleGenAI, name: string, system: string, payload: unknown, schema: z.ZodType<T, z.ZodTypeDef, unknown>, deadline: number): Promise<T> {
  let note = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = deadline - Date.now();
    if (left < 6000) throw new Error(`${name}: ran out of time budget`);
    try {
      const res = await Promise.race([
        genai.models.generateContent({ model: MODEL, contents: JSON.stringify(payload) + note, config: { systemInstruction: system, responseMimeType: "application/json", temperature: 0.4 } }),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timed out")), Math.min(25000, left - 1000))),
      ]);
      const raw = (res.text ?? "").replace(/^```(?:json)?|```$/g, "").trim();
      const parsed = schema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
      note = `\n\nYour previous output failed validation: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}. Return corrected JSON only.`;
    } catch (e) {
      if (attempt === 1) throw new Error(`${name} failed: ${(e as Error).message}`);
      note = "\n\nYour previous output was not valid JSON. Return valid JSON only.";
    }
  }
  throw new Error(`${name} returned malformed output twice`);
}
