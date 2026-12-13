import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { connection } from "next/server";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { rateLimit } from "@/lib/rate-limit";
import { GEMINI_MODEL } from "@/lib/model";


/** Longest this route may run on Vercel (seconds); see lib/limits.ts. */
export const maxDuration = 15;
/**
 * GET /api/health
 *
 * Confirms the Gemini API key works by making one tiny model call.
 * Server-only: the key is read here and never sent to the browser.
 */
export async function GET(request: Request) {
  // Run on every request, never at build time, so `npm run build`
  // passes without a key.
  await connection();
  const limited = rateLimit("health", request);
  if (limited) return limited;

  if (!hasGeminiKey()) {
    return Response.json(
      { ok: false, model: GEMINI_MODEL, error: MISSING_KEY_MESSAGE },
      { status: 503 },
    );
  }

  const started = Date.now();
  try {
    const { text } = await generateText({
      model: google(GEMINI_MODEL),
      prompt: "Reply with the single word: OK",
      maxOutputTokens: 5,
    });
    return Response.json({
      ok: true,
      model: GEMINI_MODEL,
      reply: text.trim(),
      latencyMs: Date.now() - started,
    });
  } catch (error) {
    return Response.json(
      { ok: false, model: GEMINI_MODEL, error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}
