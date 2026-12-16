// React may hoist any one of these resources ahead of the app stylesheet.
// When the app already declared its layers (SSR), reuse its components slot
// instead of appending a new top-level layer after utilities.
export const webLayerOrder = "@layer theme, base, components, utilities;";

export function componentLayers(css: string) {
  return `${webLayerOrder}\n@layer components {\n${css}\n}`;
}
