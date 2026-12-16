"use client";

import { componentLayers } from "../lib/web-layers";
import {
  createContext,
  useContext,
  useMemo,
  type CSSProperties,
  type PropsWithChildren,
} from "react";
import { getLayoutTheme } from "./Layout.styles";

const LayoutStyleContext = createContext<{ themeId?: string } | null>(null);

/** Enable packaged web styles for Stack, Container, and Grid. */
export function LayoutStylesProvider({ children }: PropsWithChildren) {
  const { id, css } = getLayoutTheme();
  const value = useMemo(() => ({ themeId: id }), [id]);

  return (
    <LayoutStyleContext.Provider value={value}>
      {id && css && (
        <style href={id} precedence="hua-ui">
          {componentLayers(css)}
        </style>
      )}
      {children}
    </LayoutStyleContext.Provider>
  );
}

export function useLayoutStyles(
  style?: CSSProperties,
  preserveInlineOrder = false,
) {
  const layout = useContext(LayoutStyleContext);
  // Clears remove recipe declarations. Overlapping shorthand and logical
  // styles depend on the insertion order of the recipe's inline declarations.
  return layout &&
    !preserveInlineOrder &&
    style?.all == null &&
    !Object.values(style ?? {}).some((value) => value == null || value === "")
    ? layout
    : null;
}
