"use client";

import React from "react";
import { formatRelativeTime } from "../../lib/relative-time";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

// Keep both hydration renders independent of the clock and host time zone.
// A client-only mount can show the localized reading immediately.
export function RelativeTime({
  timestamp,
  locale,
  style,
}: {
  timestamp: Date | string;
  locale: string;
  style?: React.CSSProperties;
}) {
  const local = React.useSyncExternalStore(subscribe, client, server);
  const dateTime =
    timestamp instanceof Date ? timestamp.toISOString() : timestamp;
  return (
    <time dateTime={dateTime} style={style}>
      {local
        ? formatRelativeTime(timestamp, locale)
        : dateTime.replace(
            /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?Z$/,
            "$1 $2 UTC",
          )}
    </time>
  );
}
