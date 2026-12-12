# HUA UI guide for coding assistants

Start with the app you are editing. HUA UI offers three common paths:

| Task                        | Where to start                                                                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React Web screen            | Use [Box](./DETAILED_GUIDE.md#box) from `@hua-labs/ui`. Load [web.css and WebStylesProvider](./DETAILED_GUIDE.md#web-stylesheet) for supported responsive and state styles.                                   |
| Web screen from JSON        | Use the [V1 example](./DETAILED_GUIDE.md#sdui-form-validation). Validate the descriptor with `validateSDUIPageSchemaV1` and pass it to `SDUIRenderer` from `@hua-labs/ui/sdui` when the issues list is empty. |
| Expo or React Native screen | Use `@hua-labs/ui/native` and match React and React Native to the [supported environments](./DETAILED_GUIDE.md#supported-environments).                                                                       |

For a responsive Web Box, use `dot="p-4 md:p-8"` inside `WebStylesProvider`.
Put app-owned CSS classes in `className` and measured values such as a numeric
width in `style`. For a JSON-authored screen, show the validation issue paths
when a descriptor needs fixing. Check the registered component and its host
when you want to know which conditional styles will apply.

## Check the installed Web contracts

Read the installed entry declarations before copying the
[Web examples](./DETAILED_GUIDE.md#web-component-controls). On 3.0.1,
keep DatePicker in single-date mode and use the existing ColorPicker tabs.
When the installed `@hua-labs/ui/form` exposes `DatePickerRange`, store
the pair together and use `mode="range"`. Check for `showDotPalette`
separately. Use `scrollContainer` on DotNav for an element scroll host,
`asset` and `motion` on LoadingSpinner, and `headerVariant` on CodeBlock
only when their declarations include those props. These React examples
do not register new SDUI nodes.

## With an MCP connection

For a Dot style question, start with the public
[Dot MCP server](https://www.npmjs.com/package/@hua-labs/dot-mcp). List its
tools and use `dot_validate` for the token or `dot_css` to preview a CSS rule.
Check the actual UI component with the stylesheet and provider in place.

If your operator has provisioned the private UI MCP adapter, connect to
its stdio server. The adapter requires matching UI and Dot packages and
the approved installation seal. Check that `tools/list` includes `ui_discover`.
Read `hua-ui://installed-catalog` with `resources/read`, parse its JSON text
as `catalog`, then pass these arguments to `ui_discover`.

```js
const args = {
  target: "web",
  expectedUiVersion: catalog.packageVersion,
  expectedCatalogDigest: catalog.catalogDigest,
  expectedDesignAuthorityDigest: catalog.designAuthorityDigest,
};
```

Parse the tool's JSON text reply and use `webStyles.boxExample` when the
installed profile returns it. For a responsive Box, the
[Web stylesheet guide](./DETAILED_GUIDE.md#web-stylesheet)
shows how to let `WebStylesProvider` generate the class from `dot`. Some
internal profiles include a `cssPreview` request for inspecting declarations.
For a plain DOM element, apply Dot's returned class and load its CSS yourself.
The [Detailed Guide](./DETAILED_GUIDE.md) covers the public package workflow
using local imports.
