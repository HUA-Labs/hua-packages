"use client";

import React, { useMemo } from "react";
import { dot as dotFn } from "@hua-labs/dot";
import { useDotEnv } from "../hooks/useDotEnv";
import { mergeStyles } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { composeRefs } from "../lib/Slot";
import { useWebStyleRef } from "../hooks/useWebStyleRef";
import { useWebDotStyles } from "./DotStyleContext";

type BoxElement =
  | "div"
  | "section"
  | "article"
  | "aside"
  | "main"
  | "nav"
  | "header"
  | "footer"
  | "figure"
  | "figcaption"
  | "details"
  | "summary"
  | "fieldset"
  | "form"
  | "ol"
  | "ul"
  | "li";

export interface BoxProps extends Omit<
  React.HTMLAttributes<HTMLElement>,
  "className"
> {
  as?: BoxElement;
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
  /** Opaque Web class bytes. No Dot parsing or utility conflict resolution. */
  className?: string;
}

const Box = React.forwardRef<HTMLElement, BoxProps>(
  (
    { as: Tag = "div", dot: dotProp, classDot, className, style, ...props },
    ref,
  ) => {
    const web = useWebDotStyles(dotProp, classDot, style);
    const env = useDotEnv(!web.enabled && !!dotProp);
    const computedStyle = useMemo(
      () =>
        web.enabled
          ? mergeStyles(style)
          : mergeStyles(
              dotProp ? (dotFn(dotProp, env) as React.CSSProperties) : {},
              style,
            ),
      [web.enabled, dotProp, env, style, web.configVersion],
    );
    const styleRef = useWebStyleRef(computedStyle);
    const hostRef = useMemo(() => composeRefs(ref, styleRef), [ref, styleRef]);

    return (
      <>
        {web.resources}
        <Tag
          ref={hostRef as React.Ref<never>}
          className={joinWebClassNames(web.className, className)}
          style={computedStyle}
          {...props}
        />
      </>
    );
  },
);
Box.displayName = "Box";

export { Box };
