# @hua-labs/motion-core

React animation hooks and motion recipes for Web and React Native.

[![npm version](https://img.shields.io/npm/v/@hua-labs/motion-core.svg)](https://www.npmjs.com/package/@hua-labs/motion-core)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/motion-core.svg)](https://www.npmjs.com/package/@hua-labs/motion-core)
[![license](https://img.shields.io/npm/l/@hua-labs/motion-core.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Add entrance, interaction and timeline motion in React 19. Use client
hooks on Web and `@hua-labs/motion-core/native` with React Native 0.78 or
later. The opt-in recipe preview supports Web and React Native. The
separate Flutter adapter uses the shared fixture shipped at
`@hua-labs/motion-core/preview/app-motion-recipes.v1.json`.

Hook durations such as `useFadeIn`, `loopDelay`, legacy `useSequence`
item delay and preview timing use milliseconds. `useOrchestration`
step duration, absolute step delay and seek use seconds.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict --save-exact @hua-labs/motion-core@3.0.1
```

## Quick Start

```tsx
'use client';

import { useFadeIn } from '@hua-labs/motion-core';

export function Greeting() {
  const fade = useFadeIn<HTMLParagraphElement>({ duration: 400, autoStart: true });
  return <p ref={fade.ref} style={fade.style}>Hello, motion.</p>;
}

```

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/ai-docs/motion-core.ai.yaml)
