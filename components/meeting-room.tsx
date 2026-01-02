import {
  CallParticipantsList,
  CallingState,
  PaginatedGridLayout,
  SpeakerLayout,
  useCallStateHooks,
  useCall,
} from "@stream-io/video-react-sdk";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Monitor, Mic, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";

import { Loader } from "./loader";
import { TranslationModal } from "./translation-modal";
import { DonationSidebar } from "./donation-sidebar";
import { STTSubtitle } from "./stt-subtitle";

import { MeetingBottomBar } from "./meeting-bottom-bar";
import { AnimatedBackground } from "./animated-background";
import { useRealtimeSTT } from "@/hooks/useRealtimeSTT";
import { useListenerTranslation } from "@/hooks/useListenerTranslation";

type CallLayoutType = "grid" | "speaker-left" | "speaker-right";

export const MeetingRoom = () => {
  const router = useRouter();
  const call = useCall();
  const [activeSidebar, setActiveSidebar] = useState<
    "participants" | "broadcaster" | "translator" | "donation" | "one-on-one" | null
  >(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [layout, setLayout] = useState<CallLayoutType>("speaker-left");
  
  // Track which background services have been activated (to keep running)
  const [broadcasterActive, setBroadcasterActive] = useState(false);

  // Real-time STT for subtitle display (broadcaster mode)
  const [sttEngine, setSttEngine] = useState<"webspeech" | "deepgram">("webspeech");
  const { currentSentence, isListening, startListening, stopListening, currentAudioSource } = useRealtimeSTT({
    meetingId: call?.id || "unknown",
    engine: sttEngine,
    deepgramApiKey: process.env.NEXT_PUBLIC_DEEPGRAM_API_KEY,
  });

  // Listener translation mode
  // Users can be both speaker AND listener simultaneously
  const [listenerLanguage, setListenerLanguage] = useState<string | null>(null);
  const { translatedText, isListening: isListenerActive, isSpeaking: isTTSSpeaking } = useListenerTranslation({
    meetingId: call?.id || "unknown",
    targetLanguage: listenerLanguage,
    enabled: !!listenerLanguage, // Always enable when language is selected
  });

  // Auto-mute mic and incoming audio when in listener mode with TTS
  const [wasMicEnabledBeforeListener, setWasMicEnabledBeforeListener] = useState(false);

  const [translatorActive, setTranslatorActive] = useState(false);

  // Auto-hide controls logic
  const [isControlsVisible, setIsControlsVisible] = useState(true);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const AUTO_HIDE_DELAY = 12000;

  const resetHideTimer = useCallback(() => {
    setIsControlsVisible(true);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => setIsControlsVisible(false), AUTO_HIDE_DELAY);
  }, []);

  const handleUserActivity = useCallback(() => {
    resetHideTimer();
  }, [resetHideTimer]);

  useEffect(() => {
    resetHideTimer();
    const events = ["mousemove", "mousedown", "touchstart", "keydown", "scroll"];
    events.forEach((ev) => document.addEventListener(ev, handleUserActivity, { passive: true }));
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, handleUserActivity));
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, [handleUserActivity, resetHideTimer]);

  // Listener for Broadcaster Mic and Translator TTS
  useEffect(() => {
    let wasMicEnabledBeforeTTS = false;

    const handleMessage = (event: MessageEvent) => {
      // 1. Broadcaster Mic Active -> Mute Main (One way)
      if (event.data?.type === "broadcaster-mic-active") {
        if (call?.microphone.enabled) {
          console.log("Broadcaster mic active: Auto-muting main mic");
          call.microphone.disable();
        }
      }

      // 2. Translator TTS Start -> Mute temporarily
      if (event.data?.type === "translator-tts-start") {
        if (call?.microphone.enabled) {
          console.log("TTS started: Muting main mic");
          wasMicEnabledBeforeTTS = true;
          call.microphone.disable();
        } else {
          wasMicEnabledBeforeTTS = false;
        }
      }

      // 3. Translator TTS End -> Restore if valid
      if (event.data?.type === "translator-tts-end") {
        if (wasMicEnabledBeforeTTS) {
          console.log("TTS ended: Restoring main mic");
          call?.microphone.enable();
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [call]);

  // Start/stop STT listening when broadcaster sidebar is activated
  useEffect(() => {
    if (broadcasterActive && !isListening) {
      startListening();
    } else if (!broadcasterActive && isListening) {
      stopListening();
    }
  }, [broadcasterActive, isListening, startListening, stopListening]);

  // Auto-mute mic and reduce remote audio when TTS is playing for listeners
  useEffect(() => {
    if (!call) return;

    if (isTTSSpeaking && listenerLanguage) {
      // TTS started - mute mic to prevent echo
      if (call.microphone.enabled) {
        setWasMicEnabledBeforeListener(true);
        call.microphone.disable();
        console.log("[MeetingRoom] Auto-muted mic for TTS playback");
      }
      
      // Mute incoming audio from remote participants
      // This is done by setting the speaker volume to 0 on all remote tracks
      const remoteParticipants = call.state.remoteParticipants;
      remoteParticipants.forEach((participant) => {
        participant.audioStream?.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      });
      console.log("[MeetingRoom] Muted remote audio for TTS playback");
    } else if (!isTTSSpeaking && wasMicEnabledBeforeListener) {
      // TTS ended - restore mic if it was enabled before
      call.microphone.enable();
      setWasMicEnabledBeforeListener(false);
      console.log("[MeetingRoom] Restored mic after TTS playback");
      
      // Unmute incoming audio
      const remoteParticipants = call.state.remoteParticipants;
      remoteParticipants.forEach((participant) => {
        participant.audioStream?.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
      });
      console.log("[MeetingRoom] Restored remote audio after TTS");
    }
  }, [call, isTTSSpeaking, listenerLanguage, wasMicEnabledBeforeListener]);


  // Call State Hooks
  const { useCallCallingState, useMicrophoneState, useCameraState } =
    useCallStateHooks();
  const callingState = useCallCallingState();
  const { isEnabled: isMicEnabled } = useMicrophoneState();
  const { isEnabled: isCamEnabled } = useCameraState();

  if (callingState !== CallingState.JOINED) return <Loader />;

  /* Sidebar Content Renderer - Only for non-persistent sidebars */
  const SidebarContent = () => {
    switch (activeSidebar) {
      case "participants":
        return (
          <div className="h-full w-full overflow-hidden">
            <CallParticipantsList onClose={() => setActiveSidebar(null)} />
          </div>
        );
      case "broadcaster":
        return null; // Handled by persistent iframe
      case "translator":
        return null; // Handled by persistent iframe
      case "donation":
        return (
          <div className="h-full bg-[#0d0f18]/80 p-6 text-white">
            <DonationSidebar />
          </div>
        );
      case "one-on-one":
        return (
          <div className="h-full bg-[#0d0f18]/80 text-white flex flex-col">
             {/* 1:1 Interface - Embedding the simplified translator/binding UI */}
             <iframe
                src={`/one-on-one?bindingId=${call?.id}`} // Using meeting ID as binding ID for now
                className="flex-1 w-full border-0 bg-transparent"
                allow="microphone; camera; display-capture; autoplay"
                title="1:1 Translator"
             />
          </div>
        );
      default:
        return null; // broadaster and translator are handled by persistent iframes below
    }
  };

  const CallLayout = () => {
    switch (layout) {
      case "grid":
        return <PaginatedGridLayout />;
      case "speaker-right":
        return <SpeakerLayout participantsBarPosition="left" />;
      default:
        return <SpeakerLayout participantsBarPosition="right" />;
    }
  };

  const handleToggleBroadcast = () => {
    if (activeSidebar !== "broadcaster") setBroadcasterActive(true);
    setActiveSidebar((prev) => (prev === "broadcaster" ? null : "broadcaster"));
  };

  const handleToggleTranslator = () => {
    if (activeSidebar !== "translator") setTranslatorActive(true);
    setActiveSidebar((prev) => (prev === "translator" ? null : "translator"));
  };

  // Helper styling for Responsive Sidebars
  // Mobile: Fixed inset-0 (full screen)
  // Desktop: Absolute right-4 ... (floating card)
  const getSidebarClass = (sidebarName: string) => {
    const isActive = activeSidebar === sidebarName;
    const baseClass = "z-40 border border-white/10 bg-black/90 shadow-2xl backdrop-blur-xl transition-all duration-500 ease-out";
    
    if (isActive) {
      // Visible state
      // Mobile: fixed inset-0 round-none
      // Desktop: absolute right-4 top-4 w-[400px] rounded-3xl
      const desktopPosition = isControlsVisible ? "md:bottom-24" : "md:bottom-4";
      return `${baseClass} fixed inset-0 md:absolute md:right-4 md:top-4 md:w-[400px] md:rounded-3xl ${desktopPosition} overflow-hidden`;
    } else {
      // Hidden state
      // Keep persistent iframes mounted but hidden
      return `${baseClass} pointer-events-none fixed -left-[9999px] top-0 h-[1px] w-[1px] opacity-0`;
    }
  };

  return (
    <AnimatedBackground className="flex h-screen w-screen overflow-hidden bg-black font-sans text-white">
      
      {/* Top Branding Bar */}
      <div className="absolute left-4 top-4 md:left-6 md:top-6 z-50 flex items-center gap-4">
        <div className="flex items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 md:px-4 md:py-2 backdrop-blur-md border border-white/10 shadow-lg">
          <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs md:text-sm font-semibold tracking-wide text-white/90">Orbits</span>
          <span className="text-[10px] md:text-xs text-white/50">|</span>
          <span className="text-[10px] md:text-xs font-mono text-white/70 max-w-[80px] truncate md:max-w-none">{call?.id}</span>
        </div>
      </div>

      {/* Main Video Area - Full Screen & Floating */}
      {/* Dynamic padding: Always pb-4 to keep video full height behind the floating dock */}
      <div className="absolute inset-0 z-0 p-0 md:p-4 pb-0 md:pb-4 transition-all duration-500 ease-in-out">
        <div className="relative h-full w-full overflow-hidden md:rounded-3xl border-0 md:border border-white/10 bg-black/50 shadow-2xl backdrop-blur-sm [&_.str-video]:h-full [&_.str-video]:w-full [&_.str-video__video]:h-full [&_.str-video__video]:w-full [&_.str-video__video]:object-cover">
          <CallLayout />
        </div>
      </div>

      {/* SIDEBARS: Responsive (Fullscreen on Mobile, Floating on Desktop) */}

      {/* Persistent: Broadcaster */}
      {broadcasterActive && (
        <div className={getSidebarClass("broadcaster")}>
          {activeSidebar === "broadcaster" && (
            <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-white/10 bg-black/80 backdrop-blur-xl px-4 md:px-6">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold text-white/90">Broadcaster</h2>
                
                {/* Audio Source Selector */}
                <div className="flex bg-white/5 rounded-lg p-0.5 border border-white/10">
                  <button
                    onClick={() => {
                      if (currentAudioSource !== "mic") {
                        stopListening();
                        setTimeout(() => startListening("mic"), 100);
                      }
                    }}
                    className={cn(
                      "p-1.5 rounded-md transition-all",
                      currentAudioSource === "mic" ? "bg-emerald-500/20 text-emerald-400" : "text-white/50 hover:text-white/80"
                    )}
                    title="Use Microphone"
                  >
                    <Mic size={14} />
                  </button>
                  <button
                    onClick={() => {
                      // Must use Deepgram for system audio
                      if (sttEngine !== "deepgram") setSttEngine("deepgram");
                      
                      if (currentAudioSource !== "screen") {
                        stopListening();
                        setTimeout(() => startListening("screen"), 100);
                      }
                    }}
                    className={cn(
                      "p-1.5 rounded-md transition-all",
                      currentAudioSource === "screen" ? "bg-emerald-500/20 text-emerald-400" : "text-white/50 hover:text-white/80"
                    )}
                    title="Share System/Tab Audio"
                  >
                    <Monitor size={14} />
                  </button>
                </div>

                {/* Engine Selector - Segmented Control */}
                <div className="flex bg-white/5 rounded-lg p-0.5 border border-white/10 ml-2">
                  <button
                    onClick={() => {
                        if (currentAudioSource !== "mic") {
                           alert("Orbit Beta (WebSpeech) only supports Microphone input. Switching to Mic.");
                           stopListening();
                           setSttEngine("webspeech");
                           setTimeout(() => startListening("mic"), 100);
                        } else {
                           if (sttEngine !== "webspeech") {
                              stopListening();
                              setSttEngine("webspeech");
                              setTimeout(() => startListening(currentAudioSource), 100);
                           }
                        }
                    }}
                    className={cn(
                      "px-2 py-1.5 rounded-md text-[10px] font-bold transition-all flex items-center gap-1",
                      sttEngine === "webspeech" 
                        ? "bg-blue-500 text-white shadow-sm" 
                        : "text-white/50 hover:text-white/80"
                    )}
                    title="Orbit Beta (WebSpeech) - Free, Local, Unlimited"
                  >
                    BETA
                  </button>
                  <button
                    onClick={() => {
                        if (sttEngine !== "deepgram") {
                           stopListening();
                           setSttEngine("deepgram");
                           setTimeout(() => startListening(currentAudioSource), 100);
                        }
                    }}
                    className={cn(
                      "px-2 py-1.5 rounded-md text-[10px] font-bold transition-all flex items-center gap-1",
                      sttEngine === "deepgram" 
                        ? "bg-purple-600 text-white shadow-sm" 
                        : "text-white/50 hover:text-white/80"
                    )}
                    title="Orbit Pro (Deepgram) - High Accuracy, Smart Features"
                  >
                    PRO
                  </button>
                </div>
              </div>

              <button onClick={() => setActiveSidebar(null)} className="rounded-full bg-white/5 p-2 hover:bg-white/10 transition" aria-label="Close sidebar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
          )}
          <div className={activeSidebar === "broadcaster" ? "h-[calc(100%-60px)]" : "h-full"}>
            <iframe
              src={`https://eburon.ai/broadcaster/?meeting_id=${encodeURIComponent(call?.id || "")}&autostart=true`}
              className="h-full w-full border-0 bg-black/90"
              title="Eburon Broadcaster"
              allow="microphone; camera; display-capture; autoplay; clipboard-write; fullscreen; speaker; audio *; screen-wake-lock; web-share"
            />
          </div>
        </div>
      )}

      {/* Persistent: Translator */}
      {translatorActive && (
        <div className={getSidebarClass("translator")}>
          {activeSidebar === "translator" && (
            <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-white/10 bg-black/80 backdrop-blur-xl px-4 md:px-6">
              <h2 className="text-sm font-semibold text-white/90">Translator</h2>
              <button onClick={() => setActiveSidebar(null)} className="rounded-full bg-white/5 p-2 hover:bg-white/10 transition" aria-label="Close sidebar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
          )}
          <div className={activeSidebar === "translator" ? "h-[calc(100%-60px)]" : "h-full"}>
            <iframe
              src="https://eburon.ai/translate"
              className="h-full w-full border-0 bg-black/90"
              title="Eburon Translator"
              allow="microphone; autoplay; clipboard-write; fullscreen; speaker; audio *"
            />
          </div>
        </div>
      )}

      {/* Dynamic: Participants / Donation */}
      <AnimatePresence mode="wait">
        {activeSidebar && activeSidebar !== "broadcaster" && activeSidebar !== "translator" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className={`z-40 flex flex-col overflow-hidden border border-white/10 bg-black/80 shadow-2xl backdrop-blur-xl transition-all duration-500 ease-in-out fixed inset-0 md:absolute md:right-4 md:top-4 md:w-[400px] md:rounded-3xl ${isControlsVisible ? "md:bottom-24" : "md:bottom-4"}`}
          >
            {/* Sidebar Header */}
            <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-white/10 bg-white/5 px-4 md:px-6">
              <h2 className="text-sm font-semibold capitalize text-white/90">
                {activeSidebar}
              </h2>
              <button
                onClick={() => setActiveSidebar(null)}
                className="rounded-full bg-white/5 p-2 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close sidebar"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {/* Sidebar Content */}
            <div className="flex-1 overflow-hidden">
              <SidebarContent />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-time STT Subtitle - 8px above bottom bar */}
      {/* Show broadcaster's transcription or listener's translation */}
      <STTSubtitle
        text={broadcasterActive ? currentSentence : translatedText}
        isVisible={(broadcasterActive || isListenerActive) && isControlsVisible}
      />

      {/* Floating Bottom Control Bar */}
      <MeetingBottomBar
        isVisible={isControlsVisible}
        onLeave={() => router.push("/")}
        onSidebarChange={setActiveSidebar}
        activeSidebar={activeSidebar}
        isMicEnabled={isMicEnabled}
        isCamEnabled={isCamEnabled}
        listenerLanguage={listenerLanguage}
        onListenerLanguageChange={setListenerLanguage}
      />
      <TranslationModal
        meetingId={call?.id || ""}
        open={showTranslation}
        onOpenChange={setShowTranslation}
      />
    </AnimatedBackground>
  );
};
