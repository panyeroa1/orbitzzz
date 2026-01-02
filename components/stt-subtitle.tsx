"use client";

import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface STTSubtitleProps {
  text: string;
  isVisible: boolean;
  className?: string;
}

/**
 * Real-time STT subtitle overlay.
 * Positioned 8px above bottom navbar, single horizontal line, 14px font.
 */
export function STTSubtitle({ text, isVisible, className }: STTSubtitleProps) {
  const shouldShow = isVisible && text.trim().length > 0;

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          key={text} // Trigger re-animation on text change slightly for "pulse" effect, or remove to just stream
          initial={{ opacity: 0.8, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 5 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className={cn(
            "fixed left-1/2 z-40 -translate-x-1/2",
            "pointer-events-none select-none",
            className
          )}
          style={{
            bottom: "80px", // 8px above 72px bottom bar
          }}
        >
          <div
            className={cn(
              "max-w-[90vw] truncate rounded-lg px-4 py-1.5",
              "bg-black/70 backdrop-blur-md",
              "text-center text-white/95",
              "shadow-lg shadow-black/20"
            )}
            style={{
              fontSize: "14px",
              lineHeight: "1.4",
            }}
          >
            {text}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
