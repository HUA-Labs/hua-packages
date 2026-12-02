import React from "react";
import { wrapDotWebStyles } from "@hua-labs/dot/class";

const pickerSupport =
  "(appearance: base-select) and selector(::picker(select)) and (anchor-name: --hua-select) and (position-anchor: --hua-select) and (max-height: stretch)";
const singleSelect = "select[data-hua-select]:not([multiple])";
const triggerDefaults = `
    --hua-select-appearance: base-select;
    appearance: base-select;
    min-inline-size: 0;
    align-items: center;
    anchor-name: var(--hua-select-anchor);
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
`;
const webTriggerDefaults = wrapDotWebStyles(
  "dot-defaults",
  `@supports ${pickerSupport} {
    ${singleSelect}[data-hua-select-web] {${triggerDefaults}}
  }`,
);

/** Native picker enhancement. Unsupported browsers retain their native popup. */
export function SelectPickerStyles({ web }: { web: boolean }) {
  return (
    <>
      {web && (
        <style href="hua-native-select-picker-web" precedence="hua-ui">
          {webTriggerDefaults}
        </style>
      )}
      <style href="hua-native-select-picker" precedence="hua-components">{`
select[data-hua-select] > [data-hua-select-value] { display: none; }
@supports ${pickerSupport} {
  ${singleSelect}:where(:not([data-hua-select-web])) {${triggerDefaults}}
  select[data-hua-select]:not([multiple])::picker(select) {
    --hua-select-appearance: base-select;
    appearance: base-select;
  }
  select[data-hua-select]:not([multiple]) > [data-hua-select-value] {
    display: block;
    flex: 1;
    min-inline-size: 0;
    inline-size: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
  }
  select[data-hua-select] selectedcontent {
    display: block;
    min-inline-size: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  select[data-hua-select]:not([multiple])::picker-icon { display: none; }
  select[data-hua-select]:not([multiple]):open {
    --hua-select-open-radius: var(--radius-md, 6px) var(--radius-md, 6px) 0 0;
    --hua-select-open-shadow: -1px 0 0 var(--hua-select-focus-color, var(--color-ring)),
      1px 0 0 var(--hua-select-focus-color, var(--color-ring)),
      0 -1px 0 var(--hua-select-focus-color, var(--color-ring));
  }
  select[data-hua-select]:not([multiple]) + [data-hua-select-indicator] {
    --hua-select-chevron-rotation: 0deg;
  }
  select[data-hua-select]:not([multiple]):open + [data-hua-select-indicator] {
    --hua-select-chevron-rotation: 180deg;
  }
  select[data-hua-select]:not([multiple])::picker(select) {
    box-sizing: border-box;
    position: fixed;
    position-anchor: var(--hua-select-anchor);
    position-area: none;
    position-try-fallbacks: none;
    inset: auto;
    top: anchor(bottom);
    left: anchor(left);
    bottom: 8px;
    height: fit-content;
    min-height: 0;
    min-inline-size: anchor-size(width);
    max-inline-size: anchor-size(width);
    margin: 0;
    padding: 0;
    border: 1px solid;
    border-color: inherit;
    border-block-start-width: 0;
    border-radius: 0 0 var(--radius-md, 6px) var(--radius-md, 6px);
    background: var(--color-popover, white);
    color: var(--color-popover-foreground, #111);
    /* Inset outline paints the rounded edge above the native scrollbar track. */
    outline: 1px solid;
    outline-color: var(--hua-select-focus-color, var(--color-ring));
    outline-offset: -1px;
    box-shadow: -1px 0 0 var(--hua-select-focus-color, var(--color-ring)),
      1px 0 0 var(--hua-select-focus-color, var(--color-ring)),
      0 1px 0 var(--hua-select-focus-color, var(--color-ring)),
      var(--hua-elevation-shadow-md, 0 0 transparent);
    scrollbar-width: var(--hua-scrollbar-width, thin);
    scrollbar-color: var(--hua-scrollbar-thumb, var(--color-muted-foreground, #64748b))
      var(--hua-scrollbar-track, transparent);
    background-clip: padding-box;
    max-block-size: stretch;
    overflow-x: hidden;
    overflow-y: auto;
  }
  select[data-hua-select]:not([multiple]) option {
    box-sizing: border-box;
    min-inline-size: 0;
    position: relative;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.5;
    text-align: start;
    margin: 0;
    /* Block padding leaks a third line through legacy line-clamp. Transparent
       borders reserve the same row spacing outside the two-line content box. */
    padding: 0 .75rem;
    padding-inline-start: 2rem;
    white-space: normal;
    overflow-wrap: anywhere;
    background: transparent;
    color: inherit;
    border: 0;
    border-block: .5rem solid transparent;
  }
  select[data-hua-select]:not([multiple]) option::checkmark {
    position: absolute;
    inset-inline-start: .75rem;
    inset-block-start: 0;
    margin: 0;
  }
  select[data-hua-select-check-icon]:not([multiple]) option:checked::checkmark {
    content: "";
    inline-size: 16px;
    block-size: 16px;
    inset-block-start: calc((1lh - 16px) / 2);
    background-color: currentColor;
    mask: var(--hua-select-check-mask) center / contain no-repeat;
  }
  select[data-hua-select]:not([multiple]) option:checked {
    background: var(--color-accent, #e7f0ff);
    color: var(--color-accent-foreground, #1e54a8);
  }
  select[data-hua-select]:not([multiple]) option:focus-visible {
    outline: 1px solid var(--color-ring, #2b6cd6);
    outline-offset: -2px;
  }
  select[data-hua-select]:not([multiple]) option:not(:disabled):hover {
    background: var(--color-accent, #e7f0ff);
    color: var(--color-accent-foreground, #1e54a8);
  }
  select[data-hua-select]:not([multiple]) option:disabled { opacity: .5; }
}
`}</style>
    </>
  );
}
