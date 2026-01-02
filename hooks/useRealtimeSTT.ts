"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export type STTEngine = "webspeech" | "deepgram";
export type AudioSource = "mic" | "screen" | "tab" | "system";

interface UseRealtimeSTTOptions {
  meetingId: string;
  engine?: STTEngine;
  audioSource?: AudioSource;
  deepgramApiKey?: string;
  language?: string;
}

interface UseRealtimeSTTReturn {
  currentSentence: string;
  fullTranscript: string;
  isListening: boolean;
  currentAudioSource: AudioSource;
  error: string | null;
  startListening: (source?: AudioSource) => void;
  stopListening: () => void;
}

/**
 * Unified real-time STT hook supporting WebSpeech API and Deepgram.
 * Saves transcripts to Supabase `eburon_tts_current` table per sentence.
 */
export function useRealtimeSTT({
  meetingId,
  engine = "webspeech",
  audioSource = "mic",
  deepgramApiKey,
  language,
}: UseRealtimeSTTOptions): UseRealtimeSTTReturn {
  const [currentSentence, setCurrentSentence] = useState("");
  const [fullTranscript, setFullTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [currentAudioSource, setCurrentAudioSource] = useState<AudioSource>(audioSource);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isListeningRef = useRef(false);
  const sentenceBufferRef = useRef("");
  const pauseTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentSourceRef = useRef<AudioSource>("mic");

  // Get audio stream based on source type
  const getAudioStream = useCallback(async (source: AudioSource): Promise<MediaStream> => {
    switch (source) {
      case "screen":
      case "tab":
      case "system":
        // Screen/tab sharing with audio
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({
            video: true, // Required for getDisplayMedia
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
            },
          });
          // We only need audio tracks for STT
          const audioTracks = stream.getAudioTracks();
          if (audioTracks.length === 0) {
            throw new Error("No audio track in screen share. Make sure to share a tab with audio.");
          }
          return stream;
        } catch (err) {
          console.error("[useRealtimeSTT] Screen share error:", err);
          throw new Error("Failed to capture screen audio. Try sharing a browser tab with audio.");
        }
      case "mic":
      default:
        // Use advanced constraints for standard mic input
        return navigator.mediaDevices.getUserMedia({
            audio: {
               echoCancellation: true,
               noiseSuppression: true,
               autoGainControl: true,
               channelCount: 1, // Mono is preferred for most STT engines
            }
        });
    }
  }, []);

  // Get or create anonymous client ID
  const getClientId = useCallback(() => {
    const key = "eburon_anon_client_id";
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID?.() || `client-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(key, id);
    }
    return id;
  }, []);

  // Save sentence to Supabase
  const saveSentenceToSupabase = useCallback(
    async (sentence: string) => {
      if (!sentence.trim()) return;

      // Prefix client_id with meetingId so listeners can filter by meeting
      const baseClientId = getClientId();
      const clientId = meetingId ? `${meetingId}:${baseClientId}` : baseClientId;
      
      try {
        const { error: upsertError } = await supabase
          .from("eburon_tts_current")
          .upsert(
            {
              client_id: clientId,
              source_text: sentence.trim(),
              source_lang_code: language || "auto",
              updated_at: new Date().toISOString(),
            },
            { onConflict: "client_id" }
          );

        if (upsertError) {
          console.error("[useRealtimeSTT] Supabase upsert error:", upsertError);
        } else {
          console.log("[useRealtimeSTT] Saved sentence to Supabase:", sentence.slice(0, 50));
        }
      } catch (err) {
        console.error("[useRealtimeSTT] Failed to save to Supabase:", err);
      }
    },
    [getClientId, language, meetingId]
  );

  // Finalize current sentence (on punctuation or pause)
  const finalizeSentence = useCallback(() => {
    const sentence = sentenceBufferRef.current.trim();
    if (sentence) {
      setFullTranscript((prev) => (prev ? prev + " " + sentence : sentence));
      saveSentenceToSupabase(sentence);
      sentenceBufferRef.current = "";
      setCurrentSentence("");
    }
  }, [saveSentenceToSupabase]);

  // Reset pause timer
  const resetPauseTimer = useCallback(() => {
    if (pauseTimeoutRef.current) {
      clearTimeout(pauseTimeoutRef.current);
    }
    // Finalize after 3 seconds of silence
    pauseTimeoutRef.current = setTimeout(() => {
      finalizeSentence();
    }, 3000);
  }, [finalizeSentence]);

  // ─────────────────────────────────────────────────────────────────────────────
  // Web Speech API Implementation
  // ─────────────────────────────────────────────────────────────────────────────
  const startWebSpeech = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Web Speech API not supported in this browser");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    if (language) recognition.lang = language;

    recognition.onstart = () => {
      console.log("[useRealtimeSTT] Web Speech started");
    };

    recognition.onresult = (event: any) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimTranscript += result[0].transcript;
        }
      }

      // Update sentence buffer with final results
      if (finalTranscript) {
        sentenceBufferRef.current += (sentenceBufferRef.current ? " " : "") + finalTranscript;

        // Check for sentence-ending punctuation
        if (/[.!?]$/.test(finalTranscript.trim())) {
          finalizeSentence();
        } else {
          resetPauseTimer();
        }
      }

      // Display current state (final + interim)
      const displayText = (sentenceBufferRef.current + " " + interimTranscript).trim();
      setCurrentSentence(displayText);
    };

    recognition.onerror = (event: any) => {
      console.error("[useRealtimeSTT] Speech recognition error:", event.error);
      if (event.error === "not-allowed") {
        setError("Microphone permission denied");
        setIsListening(false);
        isListeningRef.current = false;
      }
    };

    recognition.onend = () => {
      // Auto-restart if still listening
      if (isListeningRef.current) {
        try {
          recognition.start();
        } catch (err) {
          console.error("[useRealtimeSTT] Restart error:", err);
        }
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [language, finalizeSentence, resetPauseTimer]);

  const stopWebSpeech = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    finalizeSentence();
  }, [finalizeSentence]);

  // ─────────────────────────────────────────────────────────────────────────────
  // Deepgram Implementation
  // ─────────────────────────────────────────────────────────────────────────────
  const startDeepgram = useCallback(async (source: AudioSource = "mic") => {
    if (!deepgramApiKey) {
      setError("Deepgram API key not provided");
      return;
    }

    try {
      const stream = await getAudioStream(source);
      streamRef.current = stream;

      // Construct URL with Intelligence Features
      // diarize: Identify speakers
      // smart_format: Auto punctuation & formatting
      // numerals: Format numbers
      // interim_results: Real-time speed
      // utterance_end_ms: VAD for chunking (1000ms silence = end)
      // vad_events: Receive explicit speech events
      // detect_language: Auto-language detection
      const dgUrl = `wss://api.deepgram.com/v1/listen?smart_format=true&diarize=true&interim_results=true&detect_language=true&utterance_end_ms=1000&vad_events=true&punctuate=true&model=nova-2&language=${language || "en"}`;
      const ws = new WebSocket(dgUrl, ["token", deepgramApiKey]);

      ws.onopen = () => {
        console.log("[useRealtimeSTT] Deepgram connected");

        const mimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) =>
          MediaRecorder.isTypeSupported(t)
        ) || "";

        const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(event.data);
          }
        };
        recorder.start(250); // Send chunks every 250ms
        mediaRecorderRef.current = recorder;
      };

      ws.onmessage = (event) => {
        try {
          const received = JSON.parse(event.data);
          
          // Handle Metadata / Transcript
          if (received.channel && received.channel.alternatives && received.channel.alternatives[0]) {
             const transcript = received.channel.alternatives[0].transcript;
             if (transcript && transcript.length > 0) {
                const isFinal = received.is_final;
  
                if (isFinal) {
                   // Deepgram says it's final (punctuation confidence high)
                   // We finalize immediately to save to DB
                   sentenceBufferRef.current += (sentenceBufferRef.current ? " " : "") + transcript;
                   finalizeSentence();
                   setCurrentSentence(""); 
                } else {
                  // Display interim results
                  const displayText = (sentenceBufferRef.current + " " + transcript).trim();
                  setCurrentSentence(displayText);
                }
             }
          }
          
          // Handle VAD Utterance End (Silence Detected)
          // This is often more reliable for "natural" pauses than is_final alone
          if (received.type === "UtteranceEnd") {
             // If we have a lingering current sentence in the buffer, finalize it
             if (sentenceBufferRef.current.trim().length > 0) {
                finalizeSentence();
             }
             // Also reset pause timeout? 
             // Technically finalizeSentence clears it, but good to be safe.
             resetPauseTimer(); // Reset timer to allow for new utterance
          }
        } catch (err) {
          console.error("[useRealtimeSTT] Deepgram parse error:", err);
        }
      };

      ws.onerror = (err) => {
        console.error("[useRealtimeSTT] Deepgram WebSocket error:", err);
        setError("Deepgram connection error");
      };

      ws.onclose = () => {
        console.log("[useRealtimeSTT] Deepgram disconnected");
      };

      wsRef.current = ws;
    } catch (err) {
      console.error("[useRealtimeSTT] Failed to start Deepgram:", err);
      setError("Failed to access microphone");
    }
  }, [deepgramApiKey, language, finalizeSentence, resetPauseTimer]);

  const stopDeepgram = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    finalizeSentence();
  }, [finalizeSentence]);

  // ─────────────────────────────────────────────────────────────────────────────
  // Public Controls
  // ─────────────────────────────────────────────────────────────────────────────
  const startListening = useCallback((source: AudioSource = audioSource) => {
    setError(null);
    setCurrentSentence("");
    sentenceBufferRef.current = "";
    isListeningRef.current = true;
    currentSourceRef.current = source;
    setCurrentAudioSource(source);
    setIsListening(true);

    if (engine === "deepgram") {
      startDeepgram(source);
    } else {
      startWebSpeech();
    }
  }, [engine, audioSource, startDeepgram, startWebSpeech]);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);

    if (pauseTimeoutRef.current) {
      clearTimeout(pauseTimeoutRef.current);
      pauseTimeoutRef.current = null;
    }

    if (engine === "deepgram") {
      stopDeepgram();
    } else {
      stopWebSpeech();
    }
  }, [engine, stopDeepgram, stopWebSpeech]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      if (pauseTimeoutRef.current) clearTimeout(pauseTimeoutRef.current);
      if (recognitionRef.current) recognitionRef.current.stop();
      if (wsRef.current) wsRef.current.close();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return {
    currentSentence,
    fullTranscript,
    isListening,
    currentAudioSource,
    error,
    startListening,
    stopListening,
  };
}
