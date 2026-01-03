import { Suspense } from "react";
import OneOnOneInterface from "@/components/one-on-one-interface";

export default function OneOnOnePage() {
  return (
    <div className="h-screen w-full bg-[#05060a]">
      <Suspense fallback={<div className="flex h-full items-center justify-center text-white/50">Loading...</div>}>
         <OneOnOneInterface />
      </Suspense>
    </div>
  );
}
