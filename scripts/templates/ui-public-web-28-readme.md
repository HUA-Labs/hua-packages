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
npm install --engine-strict @hua-labs/ui
```

## Quick Start

Use the registry package for released versions. To test a local build,
replace `@hua-labs/ui` with its tarball path. On Web, install matching
versions of `react` and `react-dom` (for example, both 19.2.4).

In UI 3.1 and 4, import `MetricCard` from `@hua-labs/ui/data` to avoid
drag-and-drop dependencies. The `@hua-labs/ui/advanced/dashboard` entry
statically exports Kanban, so even a named import needs the same peers
as `@hua-labs/ui/interactive/kanban`.

```bash
npm install @dnd-kit/core@6.3.1 @dnd-kit/sortable@10.0.0 @dnd-kit/utilities@3.2.2
```

In a React Web app, render a responsive Box inside the provider.
In Next App Router, load the CSS in your layout and put the component
in a client module.

The UI 4 Web stylesheet includes neutral light and dark defaults. In
UI 3.1, also load `@hua-labs/ui/styles/recommended-theme.css` or provide
your own semantic colors.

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

In UI 4, `DetailDrawer` accepts arbitrary content. For the UI 3.x transaction
preset, migrate to `TransactionDetailDrawer` from `@hua-labs/ui/data`.

For a V1 descriptor, use `validateSDUIPageSchemaV1` and `SDUIRenderer`
from `@hua-labs/ui/sdui`. Follow the guide's runnable schema example.
See the [public changelog](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/CHANGELOG.md)
when upgrading.

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](./AI_GUIDE.md)
