import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { z } from "zod";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { rateLimit } from "@/lib/rate-limit";
import { GEMINI_MODEL } from "@/lib/model";

// A random topic each time, so the model doesn't repeat the same fact.
const TOPICS = [
  "a famous monument", "a wildlife sanctuary or national park", "a festival",
  "a regional cuisine or dish", "a classical dance or music form", "a river",
  "a mountain range or hill station", "an ancient invention or discovery",
  "a scientist or mathematician", "the Indian railways", "a language or script",
  "a handicraft or textile", "a sport", "a space mission", "a temple or shrine",
  "a fort or palace", "a beach or island", "a spice", "a world heritage site",
  "an animal or bird", "a desert, forest or wetland", "a historical empire",
];

const FactRequest = z.object({ seen: z.array(z.string().max(500)).max(20) });


/** Longest this route may run on Vercel (seconds); see lib/limits.ts. */
export const maxDuration = 15;
/**
 * POST /api/fact
 *
 * Body (optional): { seen: string[] }, facts already shown, to avoid repeats.
 *
 * Asks Gemini for one short, interesting fact about India: a fun way to
 * check the connection from the landing page. POST, so it only runs when
 * someone clicks the button (never on prefetch or at build time).
 */
export async function POST(request: Request) {
  const limited = rateLimit("fact", request);
  if (limited) return limited;
  const body = FactRequest.safeParse(await request.json().catch(() => null));
  const seen = body.success ? body.data.seen : [];
  const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];

  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  try {
    const { text } = await generateText({
      model: google(GEMINI_MODEL),
      system:
        "You share short, surprising, family-friendly facts about India: its places, history, culture, food, nature or science. Pick a different topic each time. Only state well-established facts; if unsure, choose another fact. Two sentences at most. No preamble.",
      prompt: [
        `Tell me a fact about India related to ${topic}.`,
        seen.length > 0
          ? `Do not repeat or rephrase any of these facts:\n- ${seen.join("\n- ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      temperature: 1,
      maxOutputTokens: 150,
    });
    return Response.json({ fact: text.trim(), model: GEMINI_MODEL });
  } catch (error) {
    return Response.json(
      { error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}
