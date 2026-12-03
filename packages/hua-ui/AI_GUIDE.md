# HUA UI guide for coding assistants

1. Check the installed `@hua-labs/ui/package.json` for the version, exports, and
   required peers before suggesting imports. Use [the public guide](./DETAILED_GUIDE.md)
   for examples that match this package.
2. For React Web, start with the [Box example](./DETAILED_GUIDE.md#box). Use
   [WebStylesProvider and web.css](./DETAILED_GUIDE.md#web-stylesheet) for
   supported conditional Dot styles. Keep app CSS classes in `className`, Dot
   tokens in `dot` and measured values in `style`.
3. For JSON-authored Web UI, use the
   [V1 validation and renderer example](./DETAILED_GUIDE.md#sdui-form-validation).
   Import both functions from `@hua-labs/ui/sdui`. Check the registered types
   and the chosen host before promising conditional styles.
4. For Expo or React Native, use `@hua-labs/ui/native` and follow the
   [supported environments](./DETAILED_GUIDE.md#supported-environments).

This installed guide works without an MCP server. The UI MCP stdio adapter
is internal and has no public npm installation or registration path.
