"use client";

import { useState, useRef, useEffect } from "react";
import { Languages, Check, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// Comprehensive language list with regional dialects
const LANGUAGES = [
  { code: "en", name: "English", region: "US" },
  { code: "en-GB", name: "English", region: "UK" },
  { code: "en-AU", name: "English", region: "Australia" },
  { code: "es", name: "Spanish", region: "Spain" },
  { code: "es-MX", name: "Spanish", region: "Mexico" },
  { code: "es-AR", name: "Spanish", region: "Argentina" },
  { code: "fr", name: "French", region: "France" },
  { code: "fr-CA", name: "French", region: "Canada" },
  { code: "de", name: "German", region: "Germany" },
  { code: "de-AT", name: "German", region: "Austria" },
  { code: "de-CH", name: "German", region: "Switzerland" },
  { code: "it", name: "Italian", region: "Italy" },
  { code: "pt", name: "Portuguese", region: "Portugal" },
  { code: "pt-BR", name: "Portuguese", region: "Brazil" },
  { code: "zh", name: "Chinese", region: "Simplified" },
  { code: "zh-TW", name: "Chinese", region: "Traditional" },
  { code: "zh-HK", name: "Chinese", region: "Hong Kong" },
  { code: "ja", name: "Japanese", region: "" },
  { code: "ko", name: "Korean", region: "" },
  { code: "ar", name: "Arabic", region: "Standard" },
  { code: "ar-EG", name: "Arabic", region: "Egyptian" },
  { code: "ar-SA", name: "Arabic", region: "Saudi" },
  { code: "hi", name: "Hindi", region: "" },
  { code: "bn", name: "Bengali", region: "" },
  { code: "ru", name: "Russian", region: "" },
  { code: "uk", name: "Ukrainian", region: "" },
  { code: "pl", name: "Polish", region: "" },
  { code: "nl", name: "Dutch", region: "" },
  { code: "sv", name: "Swedish", region: "" },
  { code: "no", name: "Norwegian", region: "" },
  { code: "da", name: "Danish", region: "" },
  { code: "fi", name: "Finnish", region: "" },
  { code: "tr", name: "Turkish", region: "" },
  { code: "th", name: "Thai", region: "" },
  { code: "vi", name: "Vietnamese", region: "" },
  { code: "id", name: "Indonesian", region: "" },
  { code: "ms", name: "Malay", region: "" },
  { code: "tl", name: "Filipino", region: "" },
  { code: "he", name: "Hebrew", region: "" },
  { code: "el", name: "Greek", region: "" },
  { code: "cs", name: "Czech", region: "" },
  { code: "ro", name: "Romanian", region: "" },
  { code: "hu", name: "Hungarian", region: "" },
];

interface ListenerLanguageDropdownProps {
  selectedLanguage: string | null;
  onLanguageChange: (lang: string | null) => void;
  className?: string;
}

export function ListenerLanguageDropdown({
  selectedLanguage,
  onLanguageChange,
  className,
}: ListenerLanguageDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter languages by search
  const filteredLanguages = LANGUAGES.filter(
    (lang) =>
      lang.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.region.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedLangObj = LANGUAGES.find((l) => l.code === selectedLanguage);

  const handleSelect = (code: string) => {
    if (code === selectedLanguage) {
      // Toggle off if same language selected
      onLanguageChange(null);
    } else {
      onLanguageChange(code);
    }
    setIsOpen(false);
    setSearchQuery("");
  };

  return (
    <div ref={dropdownRef} className={cn("relative", className)}>
      {/* Trigger Button - Matched size h-12 to MeetingBottomBar */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        title={selectedLanguage ? `Listening: ${selectedLangObj?.name}` : "Select listening language"}
        className={cn(
          "flex h-12 items-center gap-2 rounded-2xl bg-[#1A1A1A]/80 px-4 backdrop-blur-xl transition-all hover:bg-[#2A2A2A] hover:scale-105 active:scale-95 border border-white/5 shadow-lg",
          selectedLanguage ? "bg-emerald-600/20 border-emerald-500/50" : ""
        )}
      >
        <Languages
          size={22}
          className={cn("text-white", selectedLanguage ? "text-emerald-400" : "")}
        />
        {selectedLanguage && (
          <>
            <div className="flex flex-col items-start leading-none ml-1">
              <span className="text-[10px] text-white/40 font-medium">Listening</span>
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide">
                {selectedLanguage.split("-")[0]}
              </span>
            </div>
            <ChevronDown size={14} className="text-white/50 ml-1" />
          </>
        )}
      </button>

      {/* Dropdown Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full left-0 mb-2 w-64 overflow-hidden rounded-2xl border border-white/10 bg-[#0F0F0F]/95 shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="border-b border-white/10 bg-white/5 px-4 py-3">
              <h3 className="text-sm font-semibold text-white/90">
                Select Listening Language
              </h3>
              <p className="mt-0.5 text-xs text-white/50">
                Translations will appear as subtitles
              </p>
            </div>

            {/* Search */}
            <div className="border-b border-white/10 p-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search languages..."
                className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/20"
                autoFocus
              />
            </div>

            {/* Turn Off Option */}
            {selectedLanguage && (
              <button
                onClick={() => handleSelect(selectedLanguage)}
                className="flex w-full items-center gap-2 border-b border-white/10 px-4 py-2.5 text-left text-sm text-red-400 hover:bg-red-500/10"
              >
                Turn off translation
              </button>
            )}

            {/* Language List */}
            <div className="max-h-64 overflow-y-auto">
              {filteredLanguages.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => handleSelect(lang.code)}
                  className={cn(
                    "flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors hover:bg-white/5",
                    selectedLanguage === lang.code
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "text-white/80"
                  )}
                >
                  <span>
                    {lang.name}
                    {lang.region && (
                      <span className="ml-1.5 text-xs text-white/40">
                        ({lang.region})
                      </span>
                    )}
                  </span>
                  {selectedLanguage === lang.code && (
                    <Check size={16} className="text-emerald-400" />
                  )}
                </button>
              ))}
              {filteredLanguages.length === 0 && (
                <div className="px-4 py-6 text-center text-sm text-white/40">
                  No languages found
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
