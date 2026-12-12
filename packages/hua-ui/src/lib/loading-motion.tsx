import React from "react";

export const LOADING_SPIN =
  "var(--hua-ui-loading-spin, hua-ui-loading-spin 1s linear infinite)";
export const LOADING_SPIN_KEYFRAMES =
  "@keyframes hua-ui-loading-spin { to { transform: rotate(360deg); } }";
export const LOADING_DOTS =
  "var(--hua-ui-loading-dots, hua-ui-loading-dotPulse 1.4s ease-in-out infinite)";
export const LOADING_BOUNCE =
  "var(--hua-ui-loading-bounce, hua-ui-loading-bounce 1s infinite)";
export const LOADING_PULSE =
  "var(--hua-ui-loading-pulse, hua-ui-loading-pulse 2s cubic-bezier(0.4,0,0.6,1) infinite)";
export const LOADING_BARS =
  "var(--hua-ui-loading-bars, hua-ui-loading-barWave 1.2s ease-in-out infinite)";
export const LOADING_RIPPLE =
  "var(--hua-ui-loading-ripple, hua-ui-loading-ping 1s cubic-bezier(0,0,0.2,1) infinite)";

/** Emitted with each indicator so SSR and isolated public entries own their CSS. */
export function LoadingMotionStyles() {
  return (
    <style>{`
${LOADING_SPIN_KEYFRAMES}
@keyframes hua-ui-loading-dotPulse { 0%,80%,100% { opacity: .3; } 40% { opacity: 1; } }
@keyframes hua-ui-loading-pulse { 0%,100% { opacity: 1; } 50% { opacity: .5; } }
@keyframes hua-ui-loading-bounce {
  0%,100% { transform: translateY(-25%); animation-timing-function: cubic-bezier(0.8,0,1,1); }
  50% { transform: none; animation-timing-function: cubic-bezier(0,0,0.2,1); }
}
@keyframes hua-ui-loading-barWave { 0%,40%,100% { transform: scaleY(.4); } 20% { transform: scaleY(1); } }
@keyframes hua-ui-loading-ping { 75%,100% { transform: scale(2); opacity: 0; } }
[data-hua-spinner-indicator] > svg { display: block; width: 100%; height: 100%; }
@media (prefers-reduced-motion: reduce) {
  [data-hua-spinner-indicator], [data-hua-spinner-indicator] svg, [data-hua-spinner-indicator] svg * {
    animation: none !important;
  }
  [data-hua-loading-motion] {
    --hua-ui-loading-spin: none;
    --hua-ui-loading-dots: none;
    --hua-ui-loading-bounce: none;
    --hua-ui-loading-pulse: none;
    --hua-ui-loading-bars: none;
    --hua-ui-loading-ripple: none;
  }
}
`}</style>
  );
}
