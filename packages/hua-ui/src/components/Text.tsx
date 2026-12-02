"use client";

import React, { useMemo } from "react";
import { dot as dotFn } from "@hua-labs/dot";
import { useDotEnv } from "../hooks/useDotEnv";
import { mergeStyles } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { composeRefs } from "../lib/Slot";
import { useWebStyleRef } from "../hooks/useWebStyleRef";
import { useWebDotStyles } from "./DotStyleContext";

type TextElement =
  | "span"
  | "p"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "label"
  | "em"
  | "strong"
  | "small"
  | "s"
  | "mark"
  | "abbr"
  | "time"
  | "code"
  | "pre"
  | "blockquote"
  | "cite"
  | "q";

export interface TextProps extends Omit<
  React.HTMLAttributes<HTMLElement>,
  "className"
> {
  as?: TextElement;
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
  /** Opaque Web class bytes. No Dot parsing or utility conflict resolution. */
  className?: string;
  /** Remove Text-owned tag visuals while preserving dot and style. */
  unstyled?: boolean;
  /** For as="label" — associates the label with a form control */
  htmlFor?: string;
}

/** Default line-height / letter-spacing by tag — overridable via dot or style props */
const TAG_DEFAULTS: Partial<Record<TextElement, React.CSSProperties>> = {
  p: { lineHeight: "1.625" },
  h1: { lineHeight: "1.25", letterSpacing: "-0.025em" },
  h2: { lineHeight: "1.25", letterSpacing: "-0.025em" },
  h3: { lineHeight: "1.375" },
};

const Text = React.forwardRef<HTMLElement, TextProps>(
  (
    {
      as: Tag = "span",
      dot: dotProp,
      classDot,
      className,
      unstyled = false,
      style,
      ...props
    },
    ref,
  ) => {
    const web = useWebDotStyles(
      dotProp,
      classDot,
      style,
      dotProp?.includes("group-hover:") ? "style-group-hover" : "style",
    );
    const env = useDotEnv(!web.enabled && !!dotProp);
    const tagDefaults = unstyled ? undefined : TAG_DEFAULTS[Tag];
    const computedStyle = useMemo(
      () =>
        web.enabled
          ? mergeStyles(style)
          : mergeStyles(
              tagDefaults,
              dotProp ? (dotFn(dotProp, env) as React.CSSProperties) : {},
              style,
            ),
      [web.enabled, web.configVersion, tagDefaults, dotProp, env, style],
    );
    const styleRef = useWebStyleRef(computedStyle);
    const hostRef = useMemo(() => composeRefs(ref, styleRef), [ref, styleRef]);

    return (
      <>
        {web.resources}
        <Tag
          ref={hostRef as React.Ref<never>}
          className={joinWebClassNames(
            web.enabled && tagDefaults ? "hua-text" : undefined,
            web.className,
            className,
          )}
          style={computedStyle}
          {...props}
        />
      </>
    );
  },
);
Text.displayName = "Text";

export { Text };
