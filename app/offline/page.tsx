"use client";

import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#050505] px-6 py-24 text-center text-white">
      <img
        src="/OrangeBoys-Logo-removebg.png"
        alt="OrangeBoys"
        className="mb-6 h-16 w-16 object-contain"
      />
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-primary">
        <WifiOff className="h-6 w-6" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        You&apos;re offline
      </h1>
      <p className="mt-2 max-w-md text-sm text-gray-400">
        OrangeBoys requires an active internet connection to load movies,
        shows, and Live TV streams. Reconnect and try again.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
      >
        <RefreshCw className="h-4 w-4" />
        Try again
      </button>
    </div>
  );
}
