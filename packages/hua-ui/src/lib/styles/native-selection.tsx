// Relative XYZ's Y channel is linear luminance. Choose black above the
// black/white contrast crossover and D65 white below it. Resolve at the
// control (not :root) so nested themes and live token changes work.
const light = "max(0, sign(0.179 - y))";
const ink = `color(from var(--hua-selection-fill) xyz-d65 calc(0.95047 * ${light}) ${light} calc(1.08883 * ${light}) / 1)`;

/** Native checked state is also updated by radio peers and form.reset(), which
 * do not dispatch change on every affected input. Keep presentation in CSS
 * instead of maintaining a second, potentially stale checked state in React.
 * React 19 hoists/deduplicates this stylesheet during SSR and client rendering.
 */
export function NativeSelectionStyle() {
  return (
    <style href="hua-ui-native-selection" precedence="hua-ui">
      {`[data-hua-checkbox-input]:checked + [data-hua-checkbox-box] {
  --hua-native-mark: 1;
  --hua-checkbox-background: var(--hua-selection-fill);
  --hua-checkbox-border: var(--hua-selection-fill);
  --hua-checkbox-shadow: 0 1px 3px color-mix(in srgb, var(--hua-selection-fill) 20%, transparent);
}
[data-hua-radio-input]:checked + [data-hua-radio-circle] {
  --hua-native-mark: 1;
  --hua-radio-border: var(--hua-radio-selected-color);
}
[data-hua-switch-input]:checked + label > [data-hua-switch-track] {
  --hua-switch-background: var(--hua-switch-checked-background);
  --hua-switch-border: var(--hua-switch-checked-border);
}
[data-hua-switch-input]:checked + label > [data-hua-switch-track] > [data-hua-switch-thumb] {
  --hua-switch-transform: var(--hua-switch-checked-transform);
  --hua-switch-thumb: var(--hua-selection-ink, var(--color-primary-foreground, white));
}
@supports (color: color(from red xyz-d65 x sign(y) z)) {
  [data-hua-checkbox-box], [data-hua-radio-circle], [data-hua-switch-track] {
    --hua-selection-ink: ${ink};
  }
}`}
    </style>
  );
}
