import React from "react";
import { joinWebClassNames } from "../lib/web-classname";
import { scopedWebStyleId } from "../lib/scoped-web-style";
import { componentLayers } from "../lib/web-layers";

export interface ErrorStateProps extends Omit<
  React.HTMLAttributes<HTMLElement>,
  "title" | "children"
> {
  /** Display only. The application owns the HTTP response and recovery. */
  code?: string | number;
  title: React.ReactNode;
  description?: React.ReactNode;
  layout?: "centered" | "split";
  headingAs?: "h1" | "h2" | "h3";
  /** Optional artwork, icon or motion. Supply its accessible text if meaningful. */
  visual?: React.ReactNode;
  /** Links and buttons supplied by the application. */
  actions?: React.ReactNode;
}

const css = componentLayers(`
  .hua-error-state { container: hua-error / inline-size; min-width:0; color:var(--color-foreground,inherit); overflow-wrap:anywhere }
  .hua-error-state__body { display:grid; justify-items:center; align-items:center; gap:1.5rem; text-align:center; max-width:60rem; margin-inline:auto; padding:clamp(1rem,6cqi,4rem) }
  .hua-error-state__visual { display:grid; place-items:center; width:100%; max-width:20rem; min-width:0 }
  .hua-error-state__visual > :where(img,svg,video) { max-width:100%; height:auto }
  .hua-error-state__copy { min-width:0; max-width:32rem; display:grid; gap:0.875rem; justify-items:inherit }
  .hua-error-state__code { font:600 0.875rem/1.4 ui-monospace,monospace; letter-spacing:0.1em }
  .hua-error-state__title { margin:0; font-size:clamp(1.5rem,5cqi,2.5rem); line-height:1.2; letter-spacing:-0.03em; text-wrap:balance; word-break:keep-all }
  .hua-error-state__description { line-height:1.65; color:var(--color-muted-foreground,inherit); text-wrap:pretty }
  .hua-error-state__actions { display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:0.75rem; margin-top:0.625rem; max-width:100% }
  @container hua-error (min-width:40rem) {
    .hua-error-state__body--split { grid-template-columns:minmax(0,2fr) minmax(0,3fr); text-align:start; justify-items:start }
    .hua-error-state__body--split .hua-error-state__actions { justify-content:flex-start }
  }
`);
const resource = scopedWebStyleId("hua-error-state", css);

/** A user-facing error with app-owned navigation and retry actions. */
export function ErrorState({
  code,
  title,
  description,
  layout = "centered",
  headingAs: Heading = "h2",
  visual,
  actions,
  className,
  ...props
}: ErrorStateProps) {
  const hasVisual = visual != null && visual !== false;
  const split = layout === "split" && hasVisual;
  return (
    <section
      {...props}
      className={joinWebClassNames("hua-error-state", className)}
    >
      <style href={resource} precedence="hua-ui">
        {css}
      </style>
      <div
        className={joinWebClassNames(
          "hua-error-state__body",
          split ? "hua-error-state__body--split" : undefined,
        )}
      >
        {hasVisual && <div className="hua-error-state__visual">{visual}</div>}
        <div className="hua-error-state__copy">
          {code != null && (
            <span className="hua-error-state__code">{code}</span>
          )}
          <Heading className="hua-error-state__title">{title}</Heading>
          {description != null && (
            <div className="hua-error-state__description">{description}</div>
          )}
          {actions != null && (
            <div className="hua-error-state__actions">{actions}</div>
          )}
        </div>
      </div>
    </section>
  );
}
