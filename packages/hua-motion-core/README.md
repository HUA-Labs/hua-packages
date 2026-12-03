# @hua-labs/motion-core

React animation hooks and motion recipes for Web and React Native.

[![npm version](https://img.shields.io/npm/v/@hua-labs/motion-core.svg)](https://www.npmjs.com/package/@hua-labs/motion-core)
[![npm downloads](https://img.shields.io/npm/dm/@hua-labs/motion-core.svg)](https://www.npmjs.com/package/@hua-labs/motion-core)
[![license](https://img.shields.io/npm/l/@hua-labs/motion-core.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-blue)](https://reactjs.org/)

## Features

- **Animation hooks, an opt-in app motion recipe preview, and a React-free motion catalog**

## Installation

```bash
# Use Node ^24.22.3 or ^26.13.1 and React 19 or later.
npm install --engine-strict --save-exact @hua-labs/motion-core@3.0.0
```

> Peer dependencies: react >=19.0.0, react-dom >=19.0.0, react-native >=0.78.0

## Quick Start

```tsx
'use client';

import { useFadeIn } from '@hua-labs/motion-core';

export function Greeting() {
  const fade = useFadeIn<HTMLParagraphElement>({ duration: 400, autoStart: true });
  return <p ref={fade.ref} style={fade.style}>Hello, motion.</p>;
}

```

## Detailed Guide

[Detailed Guide](./DETAILED_GUIDE.md) — Supported environments, recipes, API contracts, and upgrade steps.

The Detailed Guide is included in the package tarball.

## AI Guide

[Motion Core AI guide](https://github.com/HUA-Labs/hua-packages/blob/main/ai-docs/motion-core.ai.yaml)

## License

MIT — [HUA Labs](https://hua-labs.com)
