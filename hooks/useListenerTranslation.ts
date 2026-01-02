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
  error: string | null;
}

/**
 * Hook for listeners to receive real-time translated transcriptions.
 * Subscribes to Supabase for meeting transcriptions and translates via Ollama.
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
  const [error, setError] = useState<string | null>(null);

  const lastUpdatedAtRef = useRef<string | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Translate text using Ollama API
  const translateText = useCallback(
    async (text: string, sourceLang: string) => {
      if (!targetLanguage || targetLanguage === sourceLang) {
        // No translation needed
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
        return data.translatedText || text;
      } catch (err) {
        console.error("[ListenerTranslation] Translation error:", err);
        setError(err instanceof Error ? err.message : "Translation failed");
        return text; // Fall back to original text
      } finally {
        setIsTranslating(false);
      }
    },
    [targetLanguage]
  );

  // Poll for new transcriptions
  const pollTranscriptions = useCallback(async () => {
    if (!enabled || !meetingId || !targetLanguage) return;

    try {
      // Query for transcriptions with client_id starting with meeting_id
      // The broadcaster saves with client_id format: {meetingId}:{clientId}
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
      const { source_text, source_lang_code, updated_at } = transcription;

      if (!source_text || source_text === originalText) {
        lastUpdatedAtRef.current = updated_at;
        return;
      }

      console.log(`[ListenerTranslation] New text: "${source_text.slice(0, 50)}..."`);

      setOriginalText(source_text);
      lastUpdatedAtRef.current = updated_at;

      // Translate if needed
      const translated = await translateText(source_text, source_lang_code || "auto");
      setTranslatedText(translated);
      setError(null);
    } catch (err) {
      console.error("[ListenerTranslation] Polling error:", err);
    }
  }, [enabled, meetingId, targetLanguage, originalText, translateText]);

  // Start/stop polling
  useEffect(() => {
    if (enabled && meetingId && targetLanguage) {
      setIsListening(true);
      setError(null);
      lastUpdatedAtRef.current = null;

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
    }

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [enabled, meetingId, targetLanguage, pollTranscriptions]);

  return {
    translatedText,
    originalText,
    isListening,
    isTranslating,
    error,
  };
}
