/**
 * A module importing the mutable runtime configuration API cannot be evaluated
 * with the build process's default tokens. Do not execute or interpret its config.
 * Namespace imports are also opaque: they may expose createDotConfig.
 * This is intentionally module-local, not a whole-program configuration analysis.
 */
export function hasRuntimeConfigImport(ast: unknown): boolean {
  if (!ast || typeof ast !== "object") return false;
  const root = ast as Record<string, unknown>;
  const program = root.type === "File" ? root.program : root;
  if (!program || typeof program !== "object") return false;
  const body = (program as Record<string, unknown>).body;
  if (!Array.isArray(body)) return false;
  return body.some((statement: Record<string, unknown>) => {
    const source = statement.source as { value?: unknown } | undefined;
    if (
      statement.type !== "ImportDeclaration" ||
      statement.importKind === "type" ||
      ![
        "@hua-labs/dot",
        "@hua-labs/dot/native",
        "@hua-labs/dot/flutter",
      ].includes(source?.value as string) ||
      !Array.isArray(statement.specifiers)
    ) {
      return false;
    }
    return statement.specifiers.some((specifier: Record<string, unknown>) => {
      if (specifier.importKind === "type") return false;
      if (specifier.type === "ImportNamespaceSpecifier") return true;
      const imported = specifier.imported as
        | { name?: string; value?: string }
        | undefined;
      return (
        specifier.type === "ImportSpecifier" &&
        (imported?.name ?? imported?.value) === "createDotConfig"
      );
    });
  });
}
