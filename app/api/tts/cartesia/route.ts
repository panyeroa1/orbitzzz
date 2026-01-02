import { NextRequest, NextResponse } from "next/server";

const CARTESIA_API_KEY = process.env.CARTESIA_API_KEY || "sk_car_g9uZhr6vxB2inW8vSiW8p1";
const CARTESIA_API_URL = "https://api.cartesia.ai/tts/bytes";
const CARTESIA_MODEL = "sonic-3";
const DEFAULT_VOICE_ID = "5439b7ce-44b2-48e2-9929-889e4f4368dc";

interface TTSRequest {
  text: string;
  voiceId?: string;
  speed?: number;
}

/**
 * POST /api/tts/cartesia
 * Converts text to speech using Cartesia API.
 * Returns audio bytes as WAV.
 */
export async function POST(request: NextRequest) {
  try {
    const body: TTSRequest = await request.json();
    const { text, voiceId = DEFAULT_VOICE_ID, speed = 1 } = body;

    if (!text) {
      return NextResponse.json(
        { error: "Missing required field: text" },
        { status: 400 }
      );
    }

    console.log(`[Cartesia] TTS request: "${text.slice(0, 50)}..."`);

    const response = await fetch(CARTESIA_API_URL, {
      method: "POST",
      headers: {
        "Cartesia-Version": "2025-04-16",
        "X-API-Key": CARTESIA_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_id: CARTESIA_MODEL,
        transcript: text,
        voice: {
          mode: "id",
          id: voiceId,
        },
        output_format: {
          container: "wav",
          encoding: "pcm_f32le",
          sample_rate: 44100,
        },
        speed: "normal",
        generation_config: {
          speed,
          volume: 1,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Cartesia] API error: ${response.status} - ${errorText}`);
      return NextResponse.json(
        { error: `Cartesia API error: ${response.statusText}` },
        { status: response.status }
      );
    }

    // Return audio bytes directly
    const audioBuffer = await response.arrayBuffer();
    
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": audioBuffer.byteLength.toString(),
      },
    });
  } catch (error) {
    console.error("[Cartesia] TTS error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "TTS failed" },
      { status: 500 }
    );
  }
}
