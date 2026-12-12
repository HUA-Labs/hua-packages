# @hua-labs/ui

TypeScript-first React UI components with modular Web and React Native entry points.

[![npm version](https://img.shields.io/npm/v/@hua-labs/ui.svg)](https://www.npmjs.com/package/@hua-labs/ui)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/ui.svg)](https://www.npmjs.com/package/@hua-labs/ui)
[![license](https://img.shields.io/npm/l/@hua-labs/ui.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Build React 19 screens with forms, overlays and layout components.
On Web, the public stylesheet and `WebStylesProvider` enable responsive
Dot on supported hosts. Use `@hua-labs/ui/native` with React Native 0.78
or later. The public `/sdui` entry validates and renders registered V1
nodes on Web. Your app owns data and actions.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict @hua-labs/ui@3.1.0
```

## Quick Start

In a React Web app, render a responsive Box inside the provider.
In Next App Router, load the CSS in your layout and put the component
in a client module.

```tsx
"use client";

import { Box, WebStylesProvider } from "@hua-labs/ui";
import "@hua-labs/ui/styles/web.css";

export function App() {
  return (
    <WebStylesProvider>
      <Box dot="p-4 md:p-8">Hello, HUA UI</Box>
    </WebStylesProvider>
  );
}
```

For a V1 descriptor, use `validateSDUIPageSchemaV1` from
`@hua-labs/ui/sdui` and render with `SDUIRenderer` when the issues list is empty.
The [runnable V1 example](./DETAILED_GUIDE.md#sdui-form-validation) shows
how to display validation issues.
For date ranges, DOT swatches and scrollable panels, see
[Web component controls](./DETAILED_GUIDE.md#web-component-controls).

See the [public changelog](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/CHANGELOG.md)
when upgrading.

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](./AI_GUIDE.md)
