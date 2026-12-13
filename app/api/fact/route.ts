import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { GEMINI_MODEL } from "@/lib/model";

/**
 * POST /api/fact
 *
 * Asks Gemini for one short, interesting fact about India: a fun way to
 * check the connection from the landing page. POST, so it only runs when
 * someone clicks the button (never on prefetch or at build time).
 */
export async function POST() {
  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  try {
    const { text } = await generateText({
      model: google(GEMINI_MODEL),
      system:
        "You share short, surprising, family-friendly facts about India: its places, history, culture, food, nature or science. Pick a different topic each time. Only state well-established facts; if unsure, choose another fact. Two sentences at most. No preamble.",
      prompt: "Tell me a fact about India.",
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
