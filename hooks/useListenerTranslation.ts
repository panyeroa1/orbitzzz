"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient";

interface UseListenerTranslationOptions {
  meetingId: string;
  targetLanguage: string | null;
  enabled: boolean;
}

interface UseListenerTranslationReturn {
  translatedText: string;
  originalText: string;
  isListening: boolean;
  isTranslating: boolean;
  isSpeaking: boolean;
  error: string | null;
}

/**
 * Hook for listeners to receive real-time translated transcriptions.
 * Subscribes to Supabase for meeting transcriptions, translates via Ollama,
 * saves translation to Supabase, and plays via Cartesia TTS.
 */
export function useListenerTranslation({
  meetingId,
  targetLanguage,
  enabled,
}: UseListenerTranslationOptions): UseListenerTranslationReturn {
  const [translatedText, setTranslatedText] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastUpdatedAtRef = useRef<string | null>(null);
  const lastProcessedTextRef = useRef<string>("");
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioQueueRef = useRef<ArrayBuffer[]>([]);
  const isPlayingRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Get or create audio context
  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContextRef.current;
  }, []);

  // Play audio from queue
  const playNextInQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) {
      return;
    }

    isPlayingRef.current = true;
    setIsSpeaking(true);

    const audioBuffer = audioQueueRef.current.shift();
    if (!audioBuffer) {
      isPlayingRef.current = false;
      setIsSpeaking(false);
      return;
    }

    try {
      const audioContext = getAudioContext();
      const decodedBuffer = await audioContext.decodeAudioData(audioBuffer.slice(0));
      
      const source = audioContext.createBufferSource();
      source.buffer = decodedBuffer;
      source.connect(audioContext.destination);
      
      source.onended = () => {
        isPlayingRef.current = false;
        setIsSpeaking(audioQueueRef.current.length > 0);
        // Play next in queue after a small gap
        setTimeout(playNextInQueue, 300);
      };
      
      source.start(0);
    } catch (err) {
      console.error("[ListenerTranslation] Audio playback error:", err);
      isPlayingRef.current = false;
      setIsSpeaking(false);
      // Try next in queue
      setTimeout(playNextInQueue, 100);
    }
  }, [getAudioContext]);

  // Generate TTS and add to queue
  const speakText = useCallback(async (text: string) => {
    if (!text.trim()) return;

    try {
      const response = await fetch("/api/tts/cartesia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        throw new Error(`TTS API error: ${response.statusText}`);
      }

      const audioBuffer = await response.arrayBuffer();
      audioQueueRef.current.push(audioBuffer);
      
      // Start playing if not already
      playNextInQueue();
    } catch (err) {
      console.error("[ListenerTranslation] TTS error:", err);
    }
  }, [playNextInQueue]);

  // Save translation to Supabase
  const saveTranslationToSupabase = useCallback(
    async (clientId: string, translatedText: string) => {
      try {
        const { error: updateError } = await supabase
          .from("eburon_tts_current")
          .update({ translated_text: translatedText })
          .eq("client_id", clientId);

        if (updateError) {
          console.error("[ListenerTranslation] Supabase update error:", updateError);
        } else {
          console.log("[ListenerTranslation] Saved translation to Supabase");
        }
      } catch (err) {
        console.error("[ListenerTranslation] Failed to save translation:", err);
      }
    },
    []
  );

  // Translate text using Ollama API
  const translateText = useCallback(
    async (text: string, sourceLang: string, clientId: string) => {
      if (!targetLanguage) return text;

      // Skip translation if source matches target
      if (targetLanguage === sourceLang || 
          (sourceLang === "auto" && targetLanguage === "en")) {
        return text;
      }

      setIsTranslating(true);
      try {
        const response = await fetch("/api/translate/ollama", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            targetLanguage,
            sourceLanguage: sourceLang || "auto",
          }),
        });

        if (!response.ok) {
          throw new Error(`Translation API error: ${response.statusText}`);
        }

        const data = await response.json();
        const translated = data.translatedText || text;

        // Save translation to Supabase
        await saveTranslationToSupabase(clientId, translated);

        return translated;
      } catch (err) {
        console.error("[ListenerTranslation] Translation error:", err);
        setError(err instanceof Error ? err.message : "Translation failed");
        return text; // Fall back to original text
      } finally {
        setIsTranslating(false);
      }
    },
    [targetLanguage, saveTranslationToSupabase]
  );

  // Poll for new transcriptions
  const pollTranscriptions = useCallback(async () => {
    if (!enabled || !meetingId || !targetLanguage) return;

    try {
      // Query for transcriptions with client_id starting with meeting_id
      let query = supabase
        .from("eburon_tts_current")
        .select("*")
        .like("client_id", `${meetingId}:%`)
        .order("updated_at", { ascending: false })
        .limit(1);

      // Only get newer than last processed
      if (lastUpdatedAtRef.current) {
        query = query.gt("updated_at", lastUpdatedAtRef.current);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        console.error("[ListenerTranslation] Supabase error:", fetchError);
        return;
      }

      if (!data || data.length === 0) {
        return; // No new transcriptions
      }

      const transcription = data[0];
      const { client_id, source_text, source_lang_code, updated_at } = transcription;

      // Skip if same text as last processed
      if (!source_text || source_text === lastProcessedTextRef.current) {
        lastUpdatedAtRef.current = updated_at;
        return;
      }

      console.log(`[ListenerTranslation] New text: "${source_text.slice(0, 50)}..."`);

      setOriginalText(source_text);
      lastUpdatedAtRef.current = updated_at;
      lastProcessedTextRef.current = source_text;

      // Translate and speak
      const translated = await translateText(source_text, source_lang_code || "auto", client_id);
      setTranslatedText(translated);
      setError(null);

      // Speak the translated text via TTS
      await speakText(translated);
    } catch (err) {
      console.error("[ListenerTranslation] Polling error:", err);
    }
  }, [enabled, meetingId, targetLanguage, translateText, speakText]);

  // Start/stop polling
  useEffect(() => {
    if (enabled && meetingId && targetLanguage) {
      setIsListening(true);
      setError(null);
      lastUpdatedAtRef.current = null;
      lastProcessedTextRef.current = "";

      // Poll immediately, then every 1 second for responsive updates
      pollTranscriptions();
      pollingIntervalRef.current = setInterval(pollTranscriptions, 1000);

      console.log(
        `[ListenerTranslation] Started listening for meeting ${meetingId}, target: ${targetLanguage}`
      );
    } else {
      setIsListening(false);
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      // Clear audio queue
      audioQueueRef.current = [];
    }

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [enabled, meetingId, targetLanguage, pollTranscriptions]);

  // Cleanup audio context on unmount
  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
    };
  }, []);

  return {
    translatedText,
    originalText,
    isListening,
    isTranslating,
    isSpeaking,
    error,
  };
}
