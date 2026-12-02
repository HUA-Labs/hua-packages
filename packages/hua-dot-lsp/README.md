# @hua-labs/dot-lsp

LSP server for the dot style engine — autocomplete, hover, and diagnostics for dot() utility strings in any editor.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-lsp.svg)](https://www.npmjs.com/package/@hua-labs/dot-lsp)
[![npm downloads](https://img.shields.io/npm/dm/@hua-labs/dot-lsp.svg)](https://www.npmjs.com/package/@hua-labs/dot-lsp)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-lsp.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)

## Features

- **Autocomplete — bounded project-aware authoring projection from @hua-labs/dot/authoring with configured tokens and breakpoint prefixes; each response is capped at 500 items and is not complete engine coverage or resolver/support authority**
- **Completion edits — explicit whole-token range and full suggestion preserve hyphens, variants, whitespace boundaries and mid-token replacement**
- **Project Settings — validated JSON projectConfig at initialize or configuration update drives completion, hover and diagnostics without executing config files**
- **Hover Preview — shows resolved CSS property values (e.g., p-4 → padding: 16px)**
- **Diagnostics — warns on unknown utilities and context/target caveats; incomplete utility prefixes may be hints; revalidates on file or settings changes**
- **Target Caveats — optional web/native/flutter diagnostics for dropped, approximated, and recipe-only output, annotated with package-owned AX family/category metadata**
- **Pattern Detection — works inside dot(), dot='', dot={''}, and template literal forms**
- **Dependency Boundary — @hua-labs/dot is a direct runtime dependency used for hover fallback and diagnostics; consumers do not supply it as a peer**
- **Initialize Identity — manifest-derived initialize server identity reports dot-lsp with the exact build-manifest version and does not create a JavaScript import API**
- **Editor Distribution — the repository contains first-party VSIX source, but its release channel is channel-pending and this package does not claim Marketplace availability or a prebuilt VSIX**

## Installation

```bash
pnpm add @hua-labs/dot-lsp
```

## Quick Start

```bash
# After the selected version/archive has been installed in this project:
./node_modules/.bin/dot-lsp --stdio

# The LSP client sends initialize with optional JSON projectConfig data.
# First-party VSIX source exists in the platform workspace, but its distribution channel is pending.

```

## API

| Export | Type | Description |
|--------|------|-------------|
| `dot-lsp` | variable | CLI binary — starts the LSP server via stdio transport. Provides completion, hover, and diagnostic capabilities for dot utility strings. |

## Detailed Guide

[Detailed Guide](./DETAILED_GUIDE.md) — CLI protocol, completion-catalog boundaries, editor distribution, and initialize identity.

The Detailed Guide is included in the package tarball.

## Package Surface

`@hua-labs/dot-lsp` is installed and executed as a CLI/LSP server package.
Its public package surface is the `dot-lsp` binary, normally started with
`dot-lsp --stdio` by an editor client or a locally built first-party VSIX.
The package does not publish a stable JavaScript import API or TypeScript
type surface; editor integrations should treat the stdio LSP protocol as
the contract.

`@hua-labs/dot` is a direct runtime dependency used by hover fallback and
diagnostics. The manifest-derived initialize server identity reports the
exact build-manifest version and does not create a JavaScript import API.

## Completion Catalog Boundary

Completion suggestions use a bounded project-aware authoring projection
from shared `createDotAuthoring` in `@hua-labs/dot/authoring`, built from
resolved tokens and the supplied JSON project settings at runtime. Each
request returns at most 500 matching entries. This is not complete engine
coverage or resolver/platform-support authority. Hover and diagnostics
also consult the configured direct `@hua-labs/dot` runtime dependency.

Suggestions carry a full-token `textEdit`, not a suffix-only `insertText`
that relies on an editor's language word range. Spaces, tabs and newlines
separate completion tokens; accepting in the middle replaces the remainder
of that token too. The server does not load or execute project Dot config
files; send `projectConfig` data explicitly rather than relying on cwd.

## Local Stdio Launch

Use the selected local installation, not a source path. Map this launch data to
your LSP client's supported configuration API (it is not a universal editor
settings-file schema):

```json
{
  "command": "./node_modules/.bin/dot-lsp",
  "args": ["--stdio"]
}
```

The client working directory must be the project containing that installation.
For a global installation, use `dot-lsp` on the client's PATH instead. A registry
install selects its published artifact, not this internal workspace candidate.
Inspect the selected manifest and initialize identity; do not infer publication
or current features from these source docs.

## Project Configuration

The current installed candidate accepts validated JSON `projectConfig` data in
`initializationOptions.dot` or directly in `initializationOptions`. Pass the same
data as the application and AOT build. It configures shared authoring completion,
hover and diagnostic resolution; it does not execute application setup code.

```json
{
  "initializationOptions": {
    "dot": {
      "target": "web",
      "projectConfig": {
        "theme": {
          "spacing": {
            "panel": "28px"
          }
        },
        "breakpoints": [
          "tablet"
        ],
        "breakpointWidths": {
          "tablet": "840px"
        }
      }
    }
  }
}
```

Here `p-panel` resolves to `28px`, and `tablet:p-panel` is offered as a completion.
Use responsive/state utilities in a CSS-enabled UI `dot` prop or a class/CSS
path. A `dot()` call resolves a selected render context; the LSP warns about
CSS-only variants there rather than claiming responsive inline styles.

Send `workspace/didChangeConfiguration` with `settings.dot` containing the full
`target` and `projectConfig` snapshot (or pass them directly in `settings`). The
server rebuilds its authoring/resolver settings and revalidates open documents.
Updates replace the snapshot, not merge it with previous settings. Invalid
project data falls back to Dot defaults; a separately valid target is retained.
No project config file is discovered, loaded or executed. Merely selecting a
working directory does not transfer application configuration into the server.

## Target Configuration

Clients may pass an optional target at initialization:

```json
{
  "initializationOptions": {
    "dot": {
      "target": "native"
    }
  }
}
```

When neither a target nor `projectConfig.runtime` is configured, diagnostics
keep token-recognition/context checks without target capability caveats.
An explicit target takes precedence over `projectConfig.runtime`.

Target caveat messages are sourced from `dotExplain()` and annotated with
`@hua-labs/dot` AX catalog family/category metadata, including composed
family metadata for `ring` and class-mode `divide` markers. The metadata
is diagnostic context only; it does not change resolver output, target
adapters, VS Code behavior, or runtime support.

## Supported Patterns

The LSP detects dot utility strings in these forms:

```tsx
dot("p-4 flex items-center")
dot('bg-primary-500')
dot={`hover:bg-gray-100`}
dot="p-4 rounded-lg"
dot={'shadow-md'}
```

## Editor Integration

- **VS Code**: Use a compatible LSP client with `dot-lsp --stdio`, or build the first-party VSIX source from this repository.
- **Neovim**: Configure `nvim-lspconfig` with `cmd = {"dot-lsp", "--stdio"}`
- **Other editors**: Any LSP client can connect via `dot-lsp --stdio`

The first-party VSIX source is release-classified as channel-pending with
unresolved distribution authority. This package does not claim Marketplace
availability or a prebuilt VSIX. Source/build presence alone is not an
installation or publication claim.

## Related Packages

- [`@hua-labs/dot`](https://www.npmjs.com/package/@hua-labs/dot)
- [`@hua-labs/dot-mcp`](https://www.npmjs.com/package/@hua-labs/dot-mcp)

## License

MIT — [HUA Labs](https://hua-labs.com)
