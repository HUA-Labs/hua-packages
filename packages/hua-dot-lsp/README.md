# @hua-labs/dot-lsp

Run Dot completion, hover, and diagnostics in an editor over stdio.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-lsp.svg)](https://www.npmjs.com/package/@hua-labs/dot-lsp)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot-lsp.svg)](https://www.npmjs.com/package/@hua-labs/dot-lsp)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-lsp.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Connect the local binary as your editor's stdio language server. Hover
over `p-4` in a Dot expression to see `padding: 16px`. Pass project tokens
as JSON settings. The server does not execute your config files or ship
an editor extension.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict --save-dev --save-exact @hua-labs/dot-lsp@0.2.1
```

## Quick Start

```bash
./node_modules/.bin/dot-lsp --stdio
```

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/ai-docs/dot-lsp.ai.yaml)
