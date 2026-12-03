# @hua-labs/dot-mcp

Resolve, validate, and inspect Dot styles over MCP stdio.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-mcp.svg)](https://www.npmjs.com/package/@hua-labs/dot-mcp)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot-mcp.svg)](https://www.npmjs.com/package/@hua-labs/dot-mcp)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-mcp.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Connect a local MCP client to inspect utility output, CSS and static
extraction. Call `tools/list` to see the tools in your installed version.
Use `dot_discover` or read `hua-dot://capabilities` for coverage and
limits. The server returns data over stdio. Your application owns
styling and rendering.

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
