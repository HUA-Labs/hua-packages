"use client";

import type { PropsWithChildren } from "react";
import { ButtonStylesProvider } from "./ButtonStyleContext";
import { LayoutStylesProvider } from "./LayoutStyleContext";
import { DotStylesProvider } from "./DotStyleContext";

/** Enable the component defaults bundled in @hua-labs/ui/styles/web.css. */
export function WebStylesProvider({ children }: PropsWithChildren) {
  return (
    <ButtonStylesProvider>
      <LayoutStylesProvider>
        <DotStylesProvider>{children}</DotStylesProvider>
      </LayoutStylesProvider>
    </ButtonStylesProvider>
  );
}
