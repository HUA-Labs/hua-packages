# @hua-labs/dot-aot

Extract statically verified Dot styles in Vite or Babel builds.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-aot.svg)](https://www.npmjs.com/package/@hua-labs/dot-aot)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot-aot.svg)](https://www.npmjs.com/package/@hua-labs/dot-aot)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-aot.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Precompute literal Dot styles in Vite or Babel and ship style objects.
The transform reads source at build time. Dynamic calls and ambiguous
imports stay on the runtime path.

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Keep static extraction and dynamic calls on the same Core and project settings.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict --save-exact @hua-labs/dot@0.4.1
npm install --engine-strict --save-dev --save-exact @hua-labs/dot-aot@0.3.1
```

## Quick Start

```js
import { transformSource } from "@hua-labs/dot-aot";

const result = transformSource('import { dot } from "@hua-labs/dot"; export const style = dot("p-4");');
console.log(result.extractions); // 1
```

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/ai-docs/dot-aot.ai.yaml)
