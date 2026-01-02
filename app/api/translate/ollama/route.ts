import { NextRequest, NextResponse } from "next/server";

const OLLAMA_API_KEY = process.env.OLLAMA_API_KEY || "";
const OLLAMA_MODEL = "gemini-3-flash-preview";
const OLLAMA_API_URL = "https://ollama.com/api/generate";

interface TranslationRequest {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
}

/**
 * POST /api/translate/ollama
 * Translates text using Ollama cloud API with gemini-3-flash-preview model.
 */
export async function POST(request: NextRequest) {
  try {
    const body: TranslationRequest = await request.json();
    const { text, targetLanguage, sourceLanguage = "auto" } = body;

    if (!text || !targetLanguage) {
      return NextResponse.json(
        { error: "Missing required fields: text, targetLanguage" },
        { status: 400 }
      );
    }

    if (!OLLAMA_API_KEY) {
      console.error("[Ollama] API key not configured");
      return NextResponse.json(
        { error: "Ollama API key not configured" },
        { status: 500 }
      );
    }

    // Build translation prompt
    const sourceDesc = sourceLanguage === "auto" ? "the source language" : sourceLanguage;
    const prompt = `Translate the following text from ${sourceDesc} to ${targetLanguage}. Only output the translated text, nothing else.\n\nText: ${text}`;

    console.log(`[Ollama] Translating to ${targetLanguage}: "${text.slice(0, 50)}..."`);

    const response = await fetch(OLLAMA_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OLLAMA_API_KEY}`,
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Ollama] API error: ${response.status} - ${errorText}`);
      return NextResponse.json(
        { error: `Ollama API error: ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    const translatedText = data.response?.trim() || "";

    console.log(`[Ollama] Translation result: "${translatedText.slice(0, 50)}..."`);

    return NextResponse.json({
      translatedText,
      sourceLanguage,
      targetLanguage,
    });
  } catch (error) {
    console.error("[Ollama] Translation error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Translation failed" },
      { status: 500 }
    );
  }
}
