# @hua-labs/dot-mcp

Resolve, validate, and inspect Dot styles over MCP stdio.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-mcp.svg)](https://www.npmjs.com/package/@hua-labs/dot-mcp)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot-mcp.svg)](https://www.npmjs.com/package/@hua-labs/dot-mcp)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-mcp.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Set your MCP client's stdio command to the absolute path of the installed
`node_modules/.bin/dot-mcp` executable. Call `tools/list` to see the tools
in that installation. Call `dot_discover` with `{}` to choose a tool, or
read `hua-dot://capabilities` for coverage and limits.

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Check the binary path in your MCP client. Restart the server and call
`tools/list` before relying on its installed Core and AOT.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict --save-exact @hua-labs/dot-mcp@0.3.1
```

## Quick Start

```bash
./node_modules/.bin/dot-mcp
# In your MCP client, call tools/list, then dot_discover with {}.
```

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/ai-docs/dot-mcp.ai.yaml)
