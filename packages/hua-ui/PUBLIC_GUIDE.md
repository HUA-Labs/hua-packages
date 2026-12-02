# HUA UI public profile candidate

## Box

Import the component from the package root. Dot spacing is available on its div with the default theme.

```tsx
import { Box } from "@hua-labs/ui";

export function Preview() {
  return <Box dot="p-4">Preview</Box>;
}
```

This example needs React 19 and uses inline styling. The expected default padding is 16px on each side.
The package manifest lists the 28 import paths for this candidate.

## Web stylesheet

Import the shared stylesheet once in your Web app and wrap its component tree with the provider.

```tsx
import "@hua-labs/ui/styles/web.css";
import { WebStylesProvider } from "@hua-labs/ui";

export function AppStyles({ children }: { children: React.ReactNode }) {
  return <WebStylesProvider>{children}</WebStylesProvider>;
}
```

## SDUI form validation

Validate the form schema before rendering it. An empty issues array indicates that the schema passed validation.

```js
import { validateSDUIPageSchemaV1 } from "@hua-labs/ui/sdui";

const form = {
  schemaVersion: "1.0.0",
  id: "contact",
  root: {
    id: "contact-fields",
    type: "Box",
    children: [
      { id: "reply-address", type: "Input", props: { placeholder: "Email" } },
    ],
  },
};
const issues = validateSDUIPageSchemaV1(form);
```

## Optional local MCP

Use a supported Node version (`^24.22.3 || ^26.13.1`). Install the selected UI and adapter versions together. Register the local adapter bin with the release's trusted installed-authority SHA-256. Read `hua-ui://installed-catalog` and pass its packageVersion, catalogDigest and designAuthorityDigest to `ui_discover` as expectedUiVersion, expectedCatalogDigest and expectedDesignAuthorityDigest. Request target `web` and surface `@hua-labs/ui`. The adapter README contains the registration command.
