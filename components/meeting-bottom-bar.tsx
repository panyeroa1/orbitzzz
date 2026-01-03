"use client";

import React from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Users,
  Captions,
  Check,
  ChevronDown,
  MonitorUp,
  MessageSquareText,
  Globe,
  DollarSign,
} from "lucide-react";
import { useCall, useCallStateHooks } from "@stream-io/video-react-sdk";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { LANGUAGES } from "@/constants/languages";

interface MeetingBottomBarProps {
  isVisible: boolean;
  onLeave: () => void;
  onSidebarChange: (sidebar: "participants" | "broadcaster" | "translator" | "donation" | "one-on-one" | null) => void;
  activeSidebar: string | null;
  isMicEnabled: boolean;
  isCamEnabled: boolean;
  listenerLanguage: string | null;
  onListenerLanguageChange: (lang: string | null) => void;
  sttEngine: "webspeech" | "deepgram";
  onSttEngineChange: (engine: "webspeech" | "deepgram") => void;
}

export const MeetingBottomBar = ({
  isVisible,
  onLeave,
  onSidebarChange,
  activeSidebar,
  isMicEnabled,
  isCamEnabled,
  listenerLanguage,
  onListenerLanguageChange,
  sttEngine,
  onSttEngineChange,
}: MeetingBottomBarProps) => {
  const call = useCall();
  const { useScreenShareState } = useCallStateHooks();
  const { isEnabled: isScreenShareEnabled } = useScreenShareState();
  
  // Captions Dropdown State
  const [isCaptionsOpen, setIsCaptionsOpen] = React.useState(false);
  const captionsRef = React.useRef<HTMLDivElement>(null);

  // Translator Dropdown State
  const [isTranslatorOpen, setIsTranslatorOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const translatorRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      // Close Captions
      if (captionsRef.current && !captionsRef.current.contains(e.target as Node)) {
        setIsCaptionsOpen(false);
      }
      // Close Translator
      if (translatorRef.current && !translatorRef.current.contains(e.target as Node)) {
        setIsTranslatorOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLangObj = LANGUAGES.find((l) => l.code === listenerLanguage);

  // Filter languages
  const filteredLanguages = LANGUAGES.filter(
    (lang) =>
      lang.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.region.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const mainControls = [
    {
      label: isMicEnabled ? "Mute" : "Unmute",
      icon: isMicEnabled ? Mic : MicOff,
      onClick: () => call?.microphone.toggle(),
      danger: false,
      isActive: isMicEnabled,
    },
    {
      label: isCamEnabled ? "Stop Video" : "Start Video",
      icon: isCamEnabled ? Video : VideoOff,
      onClick: () => call?.camera.toggle(),
      danger: false,
      isActive: isCamEnabled,
    },
    {
      label: isScreenShareEnabled ? "Stop Sharing" : "Share Screen",
      icon: MonitorUp,
      onClick: async () => {
         try {
            if (isScreenShareEnabled) {
               await call?.screenShare.disable();
            } else {
               await (call?.screenShare as any).enable({ audio: true });
            }
         } catch (e) {
            console.error("Screen share error:", e);
         }
      },
      danger: false,
      isActive: isScreenShareEnabled,
    },
    {
      label: "1:1",
      icon: MessageSquareText,
      onClick: () => onSidebarChange?.("one-on-one"),
      isActive: activeSidebar === "one-on-one",
      danger: false,
    },
    {
      label: "Participants",
      icon: Users,
      onClick: () => onSidebarChange?.("participants"),
      isActive: activeSidebar === "participants",
      danger: false,
    },
  ];

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
           initial={{ opacity: 0, y: 80 }}
           animate={{ opacity: 1, y: 0 }}
           exit={{ opacity: 0, y: 80 }}
           transition={{ type: "spring", stiffness: 280, damping: 26 }}
           className="fixed bottom-0 left-0 right-0 z-50 flex justify-center bg-gradient-to-t from-black/80 to-black/40 pb-3 pt-2"
        >
          {/* Main Control Group */}
          <div className="flex items-center gap-2 rounded-3xl bg-[#0F0F0F]/80 p-1.5 backdrop-blur-2xl border border-white/5 shadow-2xl">
            {mainControls.map((control, index) => (
              <button
                key={index}
                onClick={control.onClick}
                title={control.label}
                className={cn(
                  "group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:bg-white/10 active:scale-95",
                  control.danger ? "hover:bg-red-500/20" : "",
                  control.isActive && !control.danger ? "bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/50" : "text-white/80 hover:text-white"
                )}
              >
                <control.icon
                  size={22}
                  className={cn(
                    "transition-transform group-hover:scale-110",
                    control.danger ? "text-red-400" : ""
                  )}
                />
                {control.isActive && !control.danger && (
                  <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-blue-500" />
                )}
              </button>
            ))}

            {/* Separator */}
            <div className="h-6 w-px bg-white/10 mx-1" />

            {/* Captions / Engine Dropdown */}
            <div className="relative" ref={captionsRef}>
              <button
                onClick={() => setIsCaptionsOpen(!isCaptionsOpen)}
                title="Transcriptions & Captions"
                className={cn(
                  "group relative flex h-12 items-center justify-center gap-1.5 rounded-2xl px-3 min-w-[3rem] transition-all hover:bg-white/10 active:scale-95",
                  (isCaptionsOpen || sttEngine === "deepgram") ? "bg-purple-600/20 text-purple-400 ring-1 ring-purple-500/50" : "text-white/80 hover:text-white"
                )}
              >
                <Captions size={22} className="transition-transform group-hover:scale-110" />
                <ChevronDown size={12} className={cn("transition-transform duration-200", isCaptionsOpen ? "rotate-180" : "")} />
                {sttEngine === "deepgram" && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-auto min-w-[16px] items-center justify-center rounded-full bg-purple-500 px-1 text-[8px] font-bold text-white shadow-sm">PRO</span>
                )}
              </button>

              <AnimatePresence>
                {isCaptionsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute bottom-full left-1/2 mb-4 w-56 -translate-x-1/2 overflow-hidden rounded-2xl border border-white/10 bg-[#0F0F0F]/95 shadow-2xl backdrop-blur-xl"
                  >
                    <div className="border-b border-white/10 bg-white/5 px-4 py-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50">Captions</h3>
                    </div>
                    <div className="p-1">
                      <button
                        onClick={() => {
                          onSttEngineChange("webspeech");
                          setIsCaptionsOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors",
                          sttEngine === "webspeech" ? "bg-blue-500/20 text-blue-400" : "text-white/80 hover:bg-white/5"
                        )}
                      >
                         <span className="flex flex-col">
                            <span className="font-semibold">Orbit Beta</span>
                            <span className="text-[10px] text-white/40">Free • Local • Unlimited</span>
                         </span>
                         {sttEngine === "webspeech" && <Check size={14} />}
                      </button>
                      <button
                        onClick={() => {
                          onSttEngineChange("deepgram");
                          setIsCaptionsOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors mt-1",
                          sttEngine === "deepgram" ? "bg-purple-500/20 text-purple-400" : "text-white/80 hover:bg-white/5"
                        )}
                      >
                         <span className="flex flex-col">
                            <span className="font-semibold">Orbit Pro</span>
                            <span className="text-[10px] text-white/40">Cloud • High Accuracy</span>
                         </span>
                         {sttEngine === "deepgram" && <Check size={14} />}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Translator Dropdown (Replacing Old Globe Button) */}
            <div className="relative" ref={translatorRef}>
              <button
                 onClick={() => {
                    setIsTranslatorOpen(!isTranslatorOpen);
                    setSearchQuery(""); // clear search on open
                 }}
                 title={listenerLanguage ? `Listening: ${selectedLangObj?.name}` : "Translator"}
                 className={cn(
                   "group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:bg-white/10 active:scale-95",
                   (isTranslatorOpen || listenerLanguage) ? "bg-emerald-600/20 text-emerald-400 ring-1 ring-emerald-500/50" : "text-white/80 hover:text-white"
                 )}
              >
                 <Globe size={22} className="transition-transform group-hover:scale-110" />
                 {listenerLanguage && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-auto min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[8px] font-bold text-white shadow-sm">ON</span>
                 )}
              </button>

              <AnimatePresence>
                {isTranslatorOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute bottom-full left-1/2 mb-4 w-72 -translate-x-1/2 overflow-hidden rounded-2xl border border-white/10 bg-[#0F0F0F]/95 shadow-2xl backdrop-blur-xl"
                  >
                    <div className="border-b border-white/10 bg-white/5 px-4 py-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50">Translator Language</h3>
                    </div>
                    
                    {/* Search */}
                    <div className="border-b border-white/10 p-2">
                       <input
                         type="text"
                         value={searchQuery}
                         onChange={(e) => setSearchQuery(e.target.value)}
                         placeholder="Search languages..."
                         className="w-full rounded-lg bg-white/5 px-3 py-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/20"
                         autoFocus
                       />
                    </div>

                    <div className="max-h-64 overflow-y-auto p-1">
                      {/* Turn Off Option if active */}
                      {listenerLanguage && (
                         <button
                           onClick={() => {
                              onListenerLanguageChange(null);
                              setIsTranslatorOpen(false);
                           }}
                           className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-red-400 hover:bg-red-500/10 mb-1"
                         >
                           Turn off translation
                         </button>
                      )}

                      {filteredLanguages.map((lang) => (
                        <button
                          key={lang.code}
                          onClick={() => {
                             // Toggle off if same, or switch
                             if (lang.code === listenerLanguage) {
                                onListenerLanguageChange(null);
                             } else {
                                onListenerLanguageChange(lang.code);
                             }
                             setIsTranslatorOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-white/5",
                            listenerLanguage === lang.code ? "bg-emerald-500/10 text-emerald-400" : "text-white/80"
                          )}
                        >
                          <span className="flex flex-col">
                             <span className="font-medium">{lang.name}</span>
                             {lang.region && <span className="text-[9px] text-white/40">{lang.region}</span>}
                          </span>
                          {listenerLanguage === lang.code && <Check size={12} />}
                        </button>
                      ))}
                      
                      {filteredLanguages.length === 0 && (
                         <div className="px-3 py-4 text-center text-xs text-white/40">No languages found</div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            
            {/* End Call Button */}
            <button
               onClick={onLeave}
               title="Leave Meeting"
               className="group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:bg-red-500/20 active:scale-95"
            >
               <PhoneOff size={22} className="text-red-400 transition-transform group-hover:scale-110" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onSidebarChange?.("donation")}
              title="Donate"
              className={cn(
                "group flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1A1A1A]/80 backdrop-blur-xl transition-all hover:bg-[#2A2A2A] hover:scale-105 active:scale-95 border border-white/5 shadow-lg",
                activeSidebar === "donation" ? "bg-blue-600/20 border-blue-500/50" : ""
              )}
            >
              <DollarSign size={22} className={cn("text-white transition-transform group-hover:scale-110", activeSidebar === "donation" ? "text-blue-400" : "")} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
