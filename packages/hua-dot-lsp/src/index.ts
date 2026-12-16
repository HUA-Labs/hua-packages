#!/usr/bin/env node
/**
 * dot-lsp — LSP server for the @hua-labs/dot style engine.
 *
 * Features:
 *   - Completion: utility class suggestions inside dot('...') and dot="..."
 *   - Hover:      resolved CSS properties for a utility token
 *   - Diagnostics: warn on unrecognised tokens
 *
 * Start with: dot-lsp --stdio
 */

import {
  createConnection,
  TextDocuments,
  ProposedFeatures,
  InitializeParams,
  InitializeResult,
  TextDocumentSyncKind,
  CompletionItem,
  CompletionList,
  InsertTextFormat,
  CompletionItemKind,
  TextDocumentPositionParams,
  Hover,
  MarkupKind,
  DidChangeConfigurationParams,
} from "vscode-languageserver/node.js";
import { TextDocument } from "vscode-languageserver-textdocument";
import { createDot, type DotTarget } from "@hua-labs/dot";
import { createDotAuthoring } from "@hua-labs/dot/authoring";
import { flexCompletions } from "./flex-completions.js";
import { findDotRegions, type DotRegion } from "./dot-regions.js";
import { buildDotDiagnostics } from "./diagnostics.js";
import { readDotLspSettings, type DotLspSettings } from "./settings.js";
import { DOT_LSP_SERVER_INFO } from "./server-info.js";

// ---------------------------------------------------------------------------
// LSP connection
// ---------------------------------------------------------------------------

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);
let snippets = false;
let currentSettings: DotLspSettings = {};
let authoring = createDotAuthoring();
let engine = createDot<DotTarget>();

function updateSettings(input: unknown) {
  currentSettings = readDotLspSettings(input);
  authoring = createDotAuthoring(currentSettings.projectConfig);
  engine = createDot(currentSettings.projectConfig);
}

connection.onInitialize((params: InitializeParams): InitializeResult => {
  snippets =
    params.capabilities.textDocument?.completion?.completionItem
      ?.snippetSupport === true;
  updateSettings(params.initializationOptions);

  return {
    capabilities: {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      completionProvider: {
        triggerCharacters: ['"', "'", "`", " ", ":", "-"],
        resolveProvider: false,
      },
      hoverProvider: true,
    },
    serverInfo: DOT_LSP_SERVER_INFO,
  };
});

// Warm up completion cache on idle
connection.onInitialized(() => {
  // Pre-build the full completion list in the background
  setImmediate(() => authoring.getBaseCompletions());
});

connection.onDidChangeConfiguration((change: DidChangeConfigurationParams) => {
  updateSettings(change.settings);
  for (const document of documents.all()) {
    validateDocument(document);
  }
});

/**
 * Given a cursor offset, find the dot region it falls in and return:
 * - the prefix being typed and the complete whitespace-delimited token range
 */
function getCursorContext(
  text: string,
  offset: number,
): {
  region: DotRegion;
  lastToken: string;
  tokenStart: number;
  tokenEnd: number;
} | null {
  const regions = findDotRegions(text);
  for (const region of regions) {
    if (offset >= region.contentStart && offset <= region.contentEnd) {
      const relative = offset - region.contentStart;
      let start = relative;
      let end = relative;
      while (start > 0 && !/\s/u.test(region.content[start - 1])) start--;
      while (end < region.content.length && !/\s/u.test(region.content[end]))
        end++;
      const lastToken = region.content.slice(start, relative);
      return {
        region,
        lastToken,
        tokenStart: region.contentStart + start,
        tokenEnd: region.contentStart + end,
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------

const labelCollator = new Intl.Collator("en");

function compareLabelParts(left: string[], right: string[]): number {
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const comparison =
      i % 2 === 0
        ? labelCollator.compare(left[i], right[i])
        : Number(left[i]) - Number(right[i]);
    if (comparison) return comparison;
  }
  return left.length - right.length;
}

connection.onCompletion(
  (params: TextDocumentPositionParams): CompletionItem[] | CompletionList => {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];

    const text = doc.getText();
    const offset = doc.offsetAt(params.position);
    const ctx = getCursorContext(text, offset);
    if (!ctx) return [];

    const completions = authoring.getCompletionsForPrefix(ctx.lastToken);

    const extra = flexCompletions(
      ctx.lastToken,
      (label) => !!authoring.getCompletionByLabel(label),
      (token) => engine.dot(token, { target: "web" }),
    );
    const ranked = (extra ? completions.concat(extra) : completions)
      .slice(0, 500)
      .map((entry) => ({
        entry,
        parts: entry.label.split(/(\d+(?:\.\d+)?)/u),
      }))
      .sort((left, right) => compareLabelParts(left.parts, right.parts));

    const items = ranked.map(({ entry }, index): CompletionItem => {
      const snippet =
        snippets && "snippet" in entry && typeof entry.snippet === "string"
          ? entry.snippet
          : undefined;
      return {
        ...(snippet ? { insertTextFormat: InsertTextFormat.Snippet } : {}),
        label: entry.label,
        kind: CompletionItemKind.Value,
        detail: entry.detail,
        documentation: entry.documentation
          ? { kind: MarkupKind.PlainText, value: entry.documentation }
          : undefined,
        // Editors replace a language-defined word when no edit is supplied. Dot
        // tokens contain ':'/'-', so that default range is not the utility range.
        textEdit: {
          range: {
            start: doc.positionAt(ctx.tokenStart),
            end: doc.positionAt(ctx.tokenEnd),
          },
          newText: snippet ?? entry.label,
        },
        // filterText so the client can rank properly
        filterText: entry.label,
        sortText: String(index).padStart(3, "0"),
      };
    });
    // Ask the client to refresh as the numeric prefix changes.
    return extra ? { isIncomplete: true, items } : items;
  },
);

// ---------------------------------------------------------------------------
// Hover
// ---------------------------------------------------------------------------

connection.onHover((params: TextDocumentPositionParams): Hover | null => {
  const doc = documents.get(params.textDocument.uri);
  if (!doc) return null;

  const text = doc.getText();
  const offset = doc.offsetAt(params.position);
  const context = getCursorContext(text, offset);
  if (!context) return null;
  const token = text.slice(context.tokenStart, context.tokenEnd);
  if (!token) return null;

  // First check our completion entries for the detail string
  const entry = authoring.getCompletionByLabel(token);
  if (entry) {
    const lines: string[] = [`**${token}**`, "", `\`${entry.detail}\``];
    if (entry.documentation) lines.push("", entry.documentation);
    return { contents: { kind: MarkupKind.Markdown, value: lines.join("\n") } };
  }

  // Fall back to resolving via dot() itself
  try {
    const resolved = engine.dot(token, { target: currentSettings.target });
    if (Object.keys(resolved).length === 0) return null;
    const cssLines = Object.entries(resolved)
      .map(([k, v]) => `  ${camelToKebab(k)}: ${v};`)
      .join("\n");
    return {
      contents: {
        kind: MarkupKind.Markdown,
        value: `**${token}**\n\n\`\`\`css\n.token {\n${cssLines}\n}\n\`\`\``,
      },
    };
  } catch {
    return null;
  }
});

// ---------------------------------------------------------------------------
// Diagnostics
// ---------------------------------------------------------------------------

documents.onDidChangeContent((change) => {
  validateDocument(change.document);
});

documents.onDidOpen((event) => {
  validateDocument(event.document);
});

async function validateDocument(doc: TextDocument): Promise<void> {
  const text = doc.getText();
  const allCompletions = authoring.getBaseCompletions();
  const diagnostics = buildDotDiagnostics(
    text,
    doc.positionAt.bind(doc),
    allCompletions,
    {
      ...currentSettings,
      hasCompletionForPrefix: (prefix) =>
        authoring.getCompletionsForPrefix(prefix).length > 0,
    },
  );
  connection.sendDiagnostics({ uri: doc.uri, diagnostics });
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function camelToKebab(str: string): string {
  return str.replace(/([A-Z])/g, (m) => `-${m.toLowerCase()}`);
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

documents.listen(connection);
connection.listen();
