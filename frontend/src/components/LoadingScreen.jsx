import React from "react";

/**
 * A professional, branded full-page loading screen used as a placeholder
 * while session verification is in progress on protected pages.
 * If session check fails, the useSession hook handles the redirect.
 */
export default function LoadingScreen({ message = "Verifying your session..." }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
      {/* Animated loader */}
      <div className="relative w-16 h-16 mb-6">
        {/* Outer ring */}
        <div
          className="absolute inset-0 rounded-full border-4 border-slate-200 dark:border-slate-700"
        ></div>
        {/* Spinning arc */}
        <div
          className="absolute inset-0 rounded-full border-4 border-transparent border-t-cyan-600 dark:border-t-cyan-400 animate-spin"
        ></div>
        {/* Inner pulse dot */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-cyan-600 dark:bg-cyan-400 animate-pulse"></div>
        </div>
      </div>

      {/* Brand name */}
      <h2 className="text-xl font-bold text-slate-800 dark:text-white tracking-wide mb-2">
        Leavo
      </h2>

      {/* Status message */}
      <p className="text-sm text-slate-500 dark:text-slate-400 animate-pulse">
        {message}
      </p>
    </div>
  );
}
