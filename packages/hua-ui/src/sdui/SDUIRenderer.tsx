"use client";

import React, { useMemo } from "react";
import type { SDUIRendererProps } from "./types";
import { defaultRegistry } from "./registry";
import { SDUIRenderer as ExplicitSDUIRenderer } from "./renderer";
import { resolveDot } from "../hooks/useDotMap";

export { useSDUI } from "./renderer";

/** Compatibility entry with built-in adapters and caller overrides. */
export function SDUIRenderer({ components, ...props }: SDUIRendererProps) {
  const registry = useMemo(
    () => ({ ...defaultRegistry, ...components }),
    [components],
  );
  return <ExplicitSDUIRenderer {...props} registry={registry} />;
}

/**
 * JSON 문자열에서 렌더링 (편의용)
 */
export function SDUIFromJSON({
  json,
  ...props
}: Omit<SDUIRendererProps, "schema"> & { json: string }) {
  try {
    const schema = JSON.parse(json);
    return <SDUIRenderer schema={schema} {...props} />;
  } catch (error) {
    return (
      <div
        style={{
          ...resolveDot("p-4"),
          border: "1px solid #ef4444",
          ...resolveDot("rounded"),
          backgroundColor: "rgba(239,68,68,0.1)",
        }}
      >
        <p style={{ fontWeight: 600, color: "#ef4444" }}>SDUI Parse Error</p>
        <pre
          style={{
            fontSize: 14,
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            ...resolveDot("mt-2"),
            color: "rgba(239,68,68,0.8)",
          }}
        >
          {(error as Error).message}
        </pre>
      </div>
    );
  }
}
