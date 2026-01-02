"use client";

import { useState, useRef, useEffect } from "react";
import { Languages, Check, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// Comprehensive language list with regional dialects
const LANGUAGES = [
  // --- English ---
  { code: "auto", name: "✨ Auto Detect", region: "" },
  { code: "en-US", name: "English", region: "US" },
  { code: "en-GB", name: "English", region: "UK" },
  { code: "en-AU", name: "English", region: "Australia" },
  { code: "en-CA", name: "English", region: "Canada" },
  { code: "en-IN", name: "English", region: "India" },
  { code: "en-IE", name: "English", region: "Ireland" },
  { code: "en-ZA", name: "English", region: "South Africa" },
  { code: "en-CM", name: "English", region: "Cameroon" },
  
  // --- French ---
  { code: "fr-FR", name: "French", region: "France" },
  { code: "fr-CA", name: "French", region: "Canada" },
  { code: "fr-BE", name: "French", region: "Belgium" },
  { code: "fr-CH", name: "French", region: "Switzerland" },
  { code: "fr-CM", name: "French", region: "Cameroon" },

  // --- Spanish ---
  { code: "es-ES", name: "Spanish", region: "Spain" },
  { code: "es-MX", name: "Spanish", region: "Mexico" },
  { code: "es-AR", name: "Spanish", region: "Argentina" },
  { code: "es-CO", name: "Spanish", region: "Colombia" },
  { code: "es-CL", name: "Spanish", region: "Chile" },
  { code: "es-US", name: "Spanish", region: "USA" },

  // --- Dutch (Netherlands & Belgium) ---
  { code: "nl-NL", name: "Dutch", region: "Netherlands" },
  { code: "nl-BE", name: "Dutch", region: "Belgium (Flemish)" },
  
  // --- Philippines Dialects & Languages ---
  { code: "tl-PH", name: "Filipino", region: "Tagalog" },
  { code: "ceb-PH", name: "Cebuano", region: "Bisaya" },
  { code: "ilo-PH", name: "Ilocano", region: "Philippines" },
  { code: "hil-PH", name: "Hiligaynon", region: "Ilonggo" },
  { code: "bik-PH", name: "Bikol", region: "Philippines" },
  { code: "war-PH", name: "Waray", region: "Philippines" },
  { code: "pam-PH", name: "Kapampangan", region: "Philippines" },
  { code: "pag-PH", name: "Pangasinan", region: "Philippines" },

  // --- German ---
  { code: "de-DE", name: "German", region: "Germany" },
  { code: "de-AT", name: "German", region: "Austria" },
  { code: "de-CH", name: "German", region: "Switzerland" },

  // --- Portuguese ---
  { code: "pt-PT", name: "Portuguese", region: "Portugal" },
  { code: "pt-BR", name: "Portuguese", region: "Brazil" },

  // --- Chinese ---
  { code: "zh-CN", name: "Chinese", region: "Simplified" },
  { code: "zh-TW", name: "Chinese", region: "Traditional" },
  { code: "zh-HK", name: "Chinese", region: "Hong Kong (Cantonese)" },

  // --- Italian ---
  { code: "it-IT", name: "Italian", region: "Italy" },
  { code: "it-CH", name: "Italian", region: "Switzerland" },

  // --- Arabic ---
  { code: "ar-SA", name: "Arabic", region: "Saudi Arabia" },
  { code: "ar-AE", name: "Arabic", region: "UAE" },
  { code: "ar-EG", name: "Arabic", region: "Egypt" },
  { code: "ar-MA", name: "Arabic", region: "Morocco" },
  { code: "ar-IQ", name: "Arabic", region: "Iraq" },

  // --- Other Major Languages ---
  { code: "ja-JP", name: "Japanese", region: "Japan" },
  { code: "ko-KR", name: "Korean", region: "South Korea" },
  { code: "ru-RU", name: "Russian", region: "Russia" },
  { code: "hi-IN", name: "Hindi", region: "India" },
  { code: "tr-TR", name: "Turkish", region: "Turkey" },
  { code: "vi-VN", name: "Vietnamese", region: "Vietnam" },
  { code: "th-TH", name: "Thai", region: "Thailand" },
  { code: "id-ID", name: "Indonesian", region: "Indonesia" },
  { code: "ms-MY", name: "Malay", region: "Malaysia" },
  { code: "bn-IN", name: "Bengali", region: "India" },
  { code: "pa-IN", name: "Punjabi", region: "India" },
  { code: "ta-IN", name: "Tamil", region: "India" },
  { code: "te-IN", name: "Telugu", region: "India" },
  { code: "mr-IN", name: "Marathi", region: "India" },
  { code: "gu-IN", name: "Gujarati", region: "India" },
  { code: "kn-IN", name: "Kannada", region: "India" },
  { code: "ml-IN", name: "Malayalam", region: "India" },
  { code: "pl-PL", name: "Polish", region: "Poland" },
  { code: "uk-UA", name: "Ukrainian", region: "Ukraine" },
  { code: "sv-SE", name: "Swedish", region: "Sweden" },
  { code: "no-NO", name: "Norwegian", region: "Norway" },
  { code: "da-DK", name: "Danish", region: "Denmark" },
  { code: "fi-FI", name: "Finnish", region: "Finland" },
  { code: "cs-CZ", name: "Czech", region: "Czech Republic" },
  { code: "el-GR", name: "Greek", region: "Greece" },
  { code: "he-IL", name: "Hebrew", region: "Israel" },
  { code: "ro-RO", name: "Romanian", region: "Romania" },
  { code: "hu-HU", name: "Hungarian", region: "Hungary" },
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
