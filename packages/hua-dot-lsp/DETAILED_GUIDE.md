---
title: DOT LSP detailed guide
type: package-guide
status: current
updated: 2026-11-30
mission: M1082
---

# @hua-labs/dot-lsp Detailed Guide

## Supported environment and first run

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Restart the editor server after upgrading. Check its initialize response.
The 0.3.0 candidate suggests numeric factors such as `grow-3` and
bracketed lengths like `basis-[120px]`. Verify the token in the app.

Use Node.js `^24.22.3 || ^26.13.1` for this release. Run `node --version`
in the process that will install or run the package.

```sh
npm install --engine-strict --save-dev --save-exact @hua-labs/dot-lsp@0.2.1
```

Continue to [Installation & Setup](#installation--setup) for setup and examples.

LSP server for the @hua-labs/dot style engine.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Installation & Setup](#installation--setup)
3. [Core Concepts](#core-concepts)
4. [Editor Configuration](#editor-configuration)
5. [Advanced Usage](#advanced-usage)
6. [Troubleshooting](#troubleshooting)

---

## Architecture

### LSP Protocol

`@hua-labs/dot-lsp` implements the [Language Server Protocol](https://microsoft.github.io/language-server-protocol/) specification. It operates as a standalone server process that any LSP-capable editor can connect to, decoupling the dot style intelligence from any specific editor extension.

### Transport

The supported integration here is **stdio**, selected by `--stdio`. The server
reads framed LSP messages from `stdin` and writes protocol frames to `stdout`.
Keep diagnostic logging on stderr or in the client's trace facility; do not mix
unframed log text into stdout. Other transport modes inherited from the language
server library are not part of the verified integration described here.

```
Editor (client) ──stdin──▶ dot-lsp ──stdout──▶ Editor (client)
```

No TCP socket or pipe configuration is needed. The editor spawns the process and wires up the streams automatically.

### Providers

The server exposes three capabilities:

| Provider    | LSP Method                        | Trigger                                 |
| ----------- | --------------------------------- | --------------------------------------- |
| Completion  | `textDocument/completion`         | `"` `'` `` ` `` space `:` `-`           |
| Hover       | `textDocument/hover`              | Cursor over a token                     |
| Diagnostics | `textDocument/publishDiagnostics` | File open, file change, settings change |

**Completion provider** — Scans the cursor position to determine whether it is inside a `dot(...)` call or `dot="..."` attribute. If so, it returns matching utility tokens from the bounded authoring projection. The response is capped at 500 items per request. Each result supplies a `textEdit` containing the full suggestion and the complete token range, including text after the cursor. The editor must not infer a language word range or replace a typed prefix with a suffix: hyphens and colons are part of a Dot token. Spaces, tabs and newlines separate completion tokens. Every catalogued base token is also expanded with each supported variant prefix, so the list covers `hover:p-4`, `dark:bg-white`, etc.

**Hover provider** — Resolves the token under the cursor and returns a Markdown popup showing the token name and its CSS output. Spaces, tabs, and line breaks separate hover tokens just as they do for completion. If the token is not in the bounded authoring projection, resolution falls back to the dot engine directly. No popup is shown when the engine produces no output.

**Diagnostics provider** — Runs on file open/change and revalidates open documents
when settings change. Unknown tokens produce `Warning`; a recognized incomplete
prefix may produce `Hint`. CSS-only variants in `dot()` calls warn that a render
context is required. Configured target caveats are separate from token recognition.
Variant/important prefixes are stripped for base-token resolution, which uses the
same supplied project data as completion and hover.

With a strict project configuration, diagnostics still show unknown tokens and capability caveats for the recognized styles in the same input. The application's strict runtime behavior stays in effect.

### Completion Catalog Ownership

The completion provider uses a bounded project-aware authoring projection from
shared `createDotAuthoring` in `@hua-labs/dot/authoring`. It is built at runtime
from resolved token data and the supplied project settings, not from a separate
LSP-owned fixed catalog or a build-time generated inventory. It does not represent
complete engine coverage or resolver/platform-support authority. The configured
direct Dot runtime dependency remains the fallback used by hover and diagnostics.

### Initialize Identity

The LSP initialize response includes a manifest-derived initialize server identity: name `dot-lsp` plus the exact package-manifest version bundled by the build. The value is validated and frozen by the package's internal server-info module. This protocol identity does not create a JavaScript import API; the supported public surface remains the `dot-lsp --stdio` binary and LSP protocol.

---

## Installation & Setup

### Global Install

Install globally to make the `dot-lsp` binary available on your `PATH`:

```bash
npm install --global --engine-strict @hua-labs/dot-lsp@0.2.1
```

After installation, verify the binary is reachable:

```bash
dot-lsp --stdio
# Server starts and waits for LSP messages on stdin
```

Press `Ctrl+C` to exit.

### Local Install

Use the pinned project installation in [Supported environment and first run](#supported-environment-and-first-run). Point your editor at its executable:

```bash
./node_modules/.bin/dot-lsp --stdio
```

### Binary Name

The executable is named **`dot-lsp`** regardless of install method. All editor configuration examples below use this name and assume it is on `PATH`. Substitute the full path if using a local install.

### Local Stdio Launch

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
install selects the version published in that registry.
Inspect the selected manifest and initialize identity; do not infer publication
or current features from these source docs.

### Direct Runtime Dependency

`@hua-labs/dot` is a direct runtime dependency of `@hua-labs/dot-lsp`. Package installation resolves it through the package dependency graph; consumers do not need to supply it separately. Hover fallback and diagnostic resolution call that installed dependency when a token is outside the bounded authoring projection.

---

## Core Concepts

### Project Configuration

Version 0.2.0 accepts validated JSON `projectConfig` data in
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
        "breakpoints": ["tablet"],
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

### Recognized Syntax Patterns

The server identifies dot regions using the following patterns:

| Pattern         | Example                      |
| --------------- | ---------------------------- |
| `dot("...")`    | `dot("p-4 rounded-lg")`      |
| `dot('...')`    | `dot('flex gap-2')`          |
| ``dot(`...`)``  | ``dot(`text-lg font-bold`)`` |
| `dot="..."`     | `<Box dot="bg-white p-4">`   |
| `dot='...'`     | `<Box dot='text-sm'>`        |
| `dot={"..."}`   | `<Box dot={"sr-only"}>`      |
| `dot={'...'}`   | `<Box dot={'capitalize'}>`   |
| ``dot={`...`}`` | ``<Box dot={`flex`}>``       |

Completion and diagnostics are active only inside these recognized regions. Tokens written outside of them are ignored.

### Completion Catalog Categories

The bounded authoring projection covers the following categories:

| Category          | Example tokens                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| Spacing           | `p-4`, `mx-auto`, `gap-2`, `space-y-4`                                                         |
| Color             | `bg-white`, `text-primary`, `border-slate-200`, `ring-cyan-500`                                |
| Sizing            | `w-full`, `h-screen`, `max-w-prose`, `min-h-0`                                                 |
| Typography        | `text-lg`, `font-bold`, `font-sans`, `leading-tight`, `tracking-wide`, `uppercase`, `truncate` |
| Layout / position | `flex`, `grid`, `hidden`, `relative`, `absolute`, `z-10`, `overflow-hidden`                    |
| Flexbox           | `flex-col`, `items-center`, `justify-between`, `flex-1`, `flex-wrap`                           |
| Grid              | `grid-cols-2`, `col-span-3`, `row-start-1`, `auto-rows-fr`                                     |
| Border            | `rounded-lg`, `border`, `border-2`, `divide-y`, `ring-2`                                       |
| Shadow            | `shadow`, `shadow-lg`, `shadow-none`                                                           |
| Background        | `bg-cover`, `bg-center`, `bg-no-repeat`                                                        |
| Transition        | `transition`, `transition-colors`, `duration-300`, `ease-in-out`, `ease-spring`                |
| Animation         | `animate-spin`, `animate-pulse`, `animate-bounce`, `animate-ping`, `animate-none`              |
| Transform         | `scale-100`, `rotate-45`, `translate-x-4`, `origin-center`, `skew-x-3`                         |
| Filter            | `blur`, `blur-lg`, `brightness-90`, `grayscale`, `backdrop-blur-md`, `drop-shadow`             |
| Interactivity     | `cursor-pointer`, `select-none`, `pointer-events-none`, `resize`, `sr-only`                    |

These examples describe default/configured token families, not a fixed LSP-owned
inventory. Explicit project settings can add or replace relevant tokens.

Semantic color tokens such as `bg-primary` and `text-muted-foreground` are included and resolve to CSS custom property values (e.g. `var(--color-primary)`).

### Variant Handling

Every base token in the bounded authoring projection is also offered as a completion item prefixed with each of the supported variants:

```
hover:   focus:   active:   focus-visible:   focus-within:
disabled:   dark:   sm:   md:   lg:   xl:   2xl:
```

The default breakpoint variants above follow the resolved Dot configuration; supplied
`projectConfig.breakpoints` adds/replaces that breakpoint selection. Variant prefixes
are stripped for base-token recognition: a known `p-4` avoids an unknown-token
warning, not every diagnostic. In `dot("hover:p-4")`, the CSS-only variant still
produces a render-context warning before token recognition, even though `p-4` is
known. Use a CSS-enabled UI `dot` prop or a class/CSS path for that variant.

The `!` important prefix is also stripped before validation, so `!p-4` is checked as `p-4`.

### Diagnostic Source Identifier

All diagnostic messages emitted by the server carry the source identifier **`dot-lsp`**. Editors that allow filtering diagnostics by source use this string. Unknown utilities and context/target caveats use `Warning`; recognized incomplete
utility prefixes may use `Hint`. These are editor diagnostics, not runtime errors.

### Target Caveat Diagnostics

When neither an explicit target nor `projectConfig.runtime` is configured,
`dot-lsp` checks token recognition and CSS-only variant usage without target
capability caveats. An explicit target overrides `projectConfig.runtime`. If a
target is supplied, diagnostics also include target capability caveats from `dotExplain()`:

```json
{
  "initializationOptions": {
    "dot": {
      "target": "native"
    }
  }
}
```

Supported target values are `"web"`, `"native"`, and `"flutter"`. Invalid or
missing target values are ignored, preserving the no-target diagnostic path.
Clients may also send `workspace/didChangeConfiguration` with either
`{ "target": "native" }` or `{ "dot": { "target": "native" } }`; open
documents are revalidated after the setting changes.

When a caveat property is covered by the package-owned `@hua-labs/dot` AX
catalog, the diagnostic appends the AX family label and category. For example,
`filter=unsupported` may be shown as `filter=unsupported (Filter,
visual-effect)`. This is editor/AI diagnostic context only; it does not change
resolver output, target adapters, VS Code runtime behavior, or platform
support.

---

## Editor Configuration

### VS Code — Client Configuration

Use the repository's first-party `dot-vscode` VSIX build or an independently
chosen LSP client. There is no universal VS Code `lsp.servers` settings schema:
third-party client installation, settings and supported editor versions belong to
that client, not this package. The executable server contract to configure is:

- **command:** `["dot-lsp", "--stdio"]`
- **filetypes:** `typescript`, `typescriptreact`, `javascript`, `javascriptreact`
- **initializationOptions.dot.projectConfig:** JSON data shared with the application/AOT build (see [Project Configuration](#project-configuration))
- **initializationOptions.dot.target:** optional `"web"`, `"native"`, or
  `"flutter"` for target caveat diagnostics

The repository also contains first-party VSIX source (`dot-vscode`) that can bundle this LSP server. Its release classification is `channel-pending` with unresolved distribution authority. This package does not claim Marketplace availability or a prebuilt VSIX. Building or packaging that source locally is separate from installing a published editor extension.

### Neovim — nvim-lspconfig

`dot-lsp` is not part of the official `nvim-lspconfig` server registry, so you must register it as a custom config before calling `setup`:

```lua
local lspconfig = require("lspconfig")
local configs = require("lspconfig.configs")

if not configs.dot_lsp then
  configs.dot_lsp = {
    default_config = {
      cmd = { "dot-lsp", "--stdio" },
      filetypes = { "typescript", "typescriptreact", "javascript", "javascriptreact" },
      root_dir = lspconfig.util.root_pattern("package.json", ".git"),
    },
  }
end

lspconfig.dot_lsp.setup({
  init_options = {
    dot = {
      target = "native",
    },
  },
})
```

This is an illustrative legacy `nvim-lspconfig` setup shape, not a verified
current-Neovim installation recipe. Use it only with versions providing these
APIs, or translate the same executable/arguments/filetypes into your client's
current configuration API. The `root_dir` pattern selects a workspace boundary;
it does not load project Dot configuration into this server. Pass `projectConfig`
explicitly in initialization options or configuration updates as shown above.

You can pass additional options to `setup({})` as you would for any other lspconfig server — for example, attaching keymaps via `on_attach` or overriding capabilities.

### Helix — languages.toml

Add `dot-lsp` alongside your existing TypeScript language server in `~/.config/helix/languages.toml`:

```toml
[[language]]
name = "typescript"
language-servers = ["typescript-language-server", "dot-lsp"]

[language-server.dot-lsp]
command = "dot-lsp"
args = ["--stdio"]
```

This is an illustrative Helix configuration shape; verify language identifiers
and multi-server configuration against your installed editor version. Helix and
Neovim were not installed in the current actual-consumer environment, so their
settings are not claimed as executed integration proof. Running alongside another
server may produce overlapping suggestions; this package does not arbitrate them.

---

## Advanced Usage

### Running Manually

You can start the server directly from the command line to verify it is installed and working:

```bash
dot-lsp --stdio
```

The server starts and blocks, waiting for LSP messages on `stdin`. It will not print anything until it receives a valid `initialize` request. This is expected behavior — the server is not interactive.

### Integration with Custom Editors

Any editor or tool that can spawn a subprocess and communicate over stdio using the LSP protocol can use `dot-lsp`. The minimum LSP handshake is:

1. Client sends `initialize` request with `capabilities`.
2. Server replies with `InitializeResult` advertising completion, hover, and diagnostics support plus its manifest-derived name/version identity.
3. Client sends `initialized` notification.
4. Client sends `textDocument/didOpen` to begin receiving diagnostics.

The server advertises the following trigger characters for completion: `"` `'` `` ` `` ` ` (space) `:` `-`

No custom LSP extensions are required. A client still needs compatible process,
framing, document synchronization and completion-edit handling. A protocol
response alone does not verify how a particular editor inserts the suggestion.

### Debugging LSP Communication

Prefer the editor's LSP trace facility to inspect messages. stdout must remain
only Content-Length-framed protocol data: `2>&1` would merge diagnostics into the
protocol stream and can break parsing. A stderr-only wrapper can capture server
diagnostics without replacing or corrupting protocol traffic:

```bash
#!/bin/sh
# Set DOT_LSP_STDERR to a private, task-owned log path before launching the client.
: "${DOT_LSP_STDERR:?Set a private log path}"
umask 077
exec dot-lsp --stdio 2>"$DOT_LSP_STDERR"
```

This captures stderr, not both directions of JSON-RPC. An empty diagnostic log is
normal. Trace setting names and log locations depend on the client/version; use
that client's supported facility. Protocol traces can contain source text and
file paths, so keep them private and do not attach raw logs without review.

---

## Upgrade from 0.1.4

Update the Node executable used by the editor and update the project's installed
`dot-lsp`. The `dot-lsp --stdio` launch remains valid; the server reports its
installed version in the initialize response. The direct Core dependency
moves from 0.3.0 to 0.4.1 in LSP 0.2.1.

Pass JSON `initializationOptions.dot.projectConfig` when the project uses
custom tokens or breakpoints. Configuration updates replace that snapshot.
The server does not execute `dot.config` files. The CLI supports bounded
completion, hover and diagnostics; the editor owns document activation and
presentation. The first-party VSIX source remains channel-pending.

## Troubleshooting

### Server Not Starting

**Symptom:** The editor reports that it could not start the LSP server, or no completions appear at all.

**Checks:**

1. Verify the binary is on your `PATH`:
   ```bash
   which dot-lsp
   dot-lsp --stdio
   ```
2. If using a local install, confirm the path in your editor config points to `./node_modules/.bin/dot-lsp` and that `node_modules` exists (run `npm install` if not).
3. Check the Node.js version (see [Node.js version requirements](#nodejs-version-requirements) below).
4. Look at the editor's LSP output panel or log file for the exact error message from the process.

### Completions Not Appearing

**Symptom:** The server starts, but no suggestions appear when typing inside `dot(...)` or `dot="..."`.

**Checks:**

1. Confirm the cursor is inside a recognized syntax pattern (see [Recognized Syntax Patterns](#recognized-syntax-patterns)). Completions are not offered outside these regions.
2. Trigger completion manually using your editor's completion keybind (e.g. `Ctrl+Space` in VS Code) rather than relying solely on auto-trigger.
3. Verify the file type is one of the four configured types: `typescript`, `typescriptreact`, `javascript`, `javascriptreact`.
4. The completion list is capped at 500 items per request. If you have already typed several characters and the list appears empty, try triggering again with fewer characters typed — the filter may be excluding all results at a high specificity.

### False Positive Diagnostics

**Symptom:** Warnings appear for tokens that are valid dot utilities.

**Checks:**

1. Confirm the installed package graph includes the direct `@hua-labs/dot` runtime dependency. A partial or manually copied Dot LSP installation can leave hover fallback and diagnostic resolution unavailable for tokens outside the bounded authoring projection.
2. A token defined only in a project file is not automatically available. Send
   validated `projectConfig` JSON through the client as shown above; changing cwd
   does not transfer that data. Invalid project data falls back to defaults.
   Check that initialization/configuration updates include the full intended
   snapshot, including custom tokens and breakpoints.
3. Confirm the token is not a typo, but do not treat hover as diagnostic clearance.
   Hover can resolve a known token while a context or target warning remains.
   Read the diagnostic message: a CSS-only variant in `dot()` still needs a
   CSS-enabled UI `dot` prop or class/CSS path, even when hover is available.

### Node.js Version Requirements

The supported range is **Node.js `^24.22.3 || ^26.13.1`**: the minimum is 24.22.3 on the 24.x LTS line or 26.13.1 on the 26.x LTS line. Earlier patches (including 24.22.2 and 26.13.0), other majors and prereleases are unsupported. Version 0.2.0 follows the [November 11, 2026 security releases](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases/); it does not change the support claims of previously published artifacts. Package managers may warn or refuse installation when engine enforcement is enabled. Runtime behavior outside the supported range is not guaranteed.

Check your version:

```bash
node --version
```

If you have multiple Node.js versions installed (e.g. via `nvm` or `fnm`), ensure the version active in the shell environment used by your editor satisfies `^24.22.3 || ^26.13.1` (not simply any version newer than 24). Editor processes do not always inherit the same shell environment as your terminal.
