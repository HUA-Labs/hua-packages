# @hua-labs/dot-lsp

Run Dot completion, hover, and diagnostics in an editor over stdio.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-lsp.svg)](https://www.npmjs.com/package/@hua-labs/dot-lsp)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot-lsp.svg)](https://www.npmjs.com/package/@hua-labs/dot-lsp)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-lsp.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Connect the local binary as your editor's stdio language server. Hover
over `p-4` in a Dot expression to see `padding: 16px`. Pass project tokens
as JSON settings. The server does not execute your config files or ship
an editor extension.

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Restart the editor server after upgrading. Check its initialize response.
The 0.3.0 candidate suggests numeric factors such as `grow-3` and
bracketed lengths like `basis-[120px]`. Verify the token in the app.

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
