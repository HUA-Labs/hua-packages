"use client";

import { componentLayers } from "../lib/web-layers";
import {
  createContext,
  useContext,
  useMemo,
  type PropsWithChildren,
} from "react";
import { getButtonTheme } from "./Button.styles";

const ButtonStyleContext = createContext<{ themeId?: string } | null>(null);

/** Enable shared CSS for web Buttons. Import @hua-labs/ui/styles/button.css once. */
export function ButtonStylesProvider({ children }: PropsWithChildren) {
  const { id, css } = getButtonTheme();
  const styles = useMemo(() => ({ themeId: id }), [id]);

  return (
    <ButtonStyleContext.Provider value={styles}>
      {id && css && (
        <style href={id} precedence="hua-ui">
          {componentLayers(css)}
        </style>
      )}
      {children}
    </ButtonStyleContext.Provider>
  );
}

export function useButtonStyles() {
  return useContext(ButtonStyleContext);
}
