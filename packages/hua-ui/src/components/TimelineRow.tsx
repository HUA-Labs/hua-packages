import React from "react";

export const markerColumn: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
};

type RowProps = {
  label?: string;
  size?: string;
  style: React.CSSProperties;
  marker: React.ReactNode;
  connector?: React.CSSProperties;
  children: React.ReactNode;
};

export function TimelineRow({
  label,
  size,
  style,
  marker,
  connector,
  children,
}: RowProps) {
  return (
    <li role="listitem" aria-label={label} style={style} data-size={size}>
      <div style={markerColumn}>
        {marker}
        {connector && (
          <span
            style={connector}
            aria-hidden="true"
            data-connector="vertical"
          />
        )}
      </div>
      {children}
    </li>
  );
}

// Keep the server snapshot through hydration, including delayed boundaries.
// A client-only mount can use the browser locale and zone immediately.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function useTimelineDate(locale: string) {
  const local = React.useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  return (value?: string | Date) => timelineDate(value, locale, local);
}

// ISO calendar dates use UTC. A wall-clock string without an offset has no
// shared instant, so let the browser parse it after hydration.
const absoluteISO =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))?$/i;

function timelineDate(
  value: string | Date | undefined,
  locale: string,
  local: boolean,
) {
  if (!local && typeof value === "string" && !absoluteISO.test(value))
    return undefined;
  if (!value) return undefined;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const iso = parsed.toISOString();
  return {
    label: local
      ? parsed.toLocaleString(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : iso.slice(0, -8).replace("T", " ") + " UTC",
    iso,
  };
}
