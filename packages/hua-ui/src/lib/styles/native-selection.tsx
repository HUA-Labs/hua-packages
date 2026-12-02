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
  --hua-checkbox-background: var(--color-primary);
  --hua-checkbox-border: var(--color-primary);
  --hua-checkbox-shadow: 0 1px 3px color-mix(in srgb, var(--color-primary) 20%, transparent);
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
}`}
    </style>
  );
}
