import { useEffect, useState } from "react";
import { useOrchestration } from "../hooks/useOrchestration";
import { useReducedMotionPreference } from "../hooks/useReducedMotion";

export interface OfficialTypingLine {
  id: string;
  text: string;
  /** Absolute start offset from activation in milliseconds. */
  startMs: number;
}

export interface OfficialTypingSequenceOptions {
  /** Pinned translated lines in nondecreasing start order. Key the host on replacement. */
  lines: readonly OfficialTypingLine[];
  /** Positive milliseconds per character. */
  characterMs: number;
  /** The host activates playback, typically once after viewport entry. */
  active: boolean;
}

export interface OfficialTypingLineState {
  id: string;
  visible: boolean;
  text: string;
  isTyping: boolean;
}

/** One timed transcript. Starts each line at its absolute offset and completes its predecessor. */
export function useOfficialTypingSequence({
  lines,
  characterMs,
  active,
}: OfficialTypingSequenceOptions): OfficialTypingLineState[] {
  const preference = useReducedMotionPreference();
  const [settledStatically, setSettledStatically] = useState(false);
  const last = lines[lines.length - 1];
  const duration = last ? (last.startMs + last.text.length * characterMs) / 1000 : 0;
  const { currentTime, play, stop } = useOrchestration({ duration });

  useEffect(() => {
    if (!active) {
      setSettledStatically(false);
      return;
    }
    if (preference === true) {
      setSettledStatically(true);
      return;
    }
    if (preference !== false || settledStatically || duration === 0) return;

    play();
    return stop;
  }, [active, duration, play, preference, settledStatically, stop]);

  const showFinal = preference !== false ||
    (active && (settledStatically || currentTime >= duration));
  const elapsedMs = currentTime * 1000;
  const currentLine = active && !showFinal
    ? lines.reduce((index, line, next) => line.startMs <= elapsedMs ? next : index, -1)
    : -1;

  return lines.map(({ id, text, startMs }, index) => {
    if (showFinal || index < currentLine) return { id, visible: true, text, isTyping: false };
    if (index !== currentLine) return { id, visible: false, text: "", isTyping: false };

    const characters = Math.floor((elapsedMs - startMs) / characterMs);
    return { id, visible: true, text: text.slice(0, characters), isTyping: characters < text.length };
  });
}
