# HUA UI detailed guide

- [Supported environments and installation](#supported-environments)
- [Web and SDUI examples](#box)
- [Styling contracts and support](#styling-contracts)
- [Upgrade and troubleshooting](#upgrade-from-241)

## Supported environments

| Environment                     | Requirements                                                                                                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js for installs and builds | `^24.22.3 \|\| ^26.13.1`                                                                                                                                                                                                   |
| React Web                       | React 19 or later and matching React DOM. In a framework app, reuse its React and React DOM installation.                                                                                                                  |
| React Native                    | React 19 or later and React Native 0.78 or later. Use `@hua-labs/ui/native` and native style props.                                                                                                                        |
| Optional feature peers          | Motion Core `>=2.4.1` for the Motion integration, `lucide-react ^0.575.0` for app-provided Lucide icons, and `@dnd-kit/core ^6.3.1`, `@dnd-kit/sortable ^10.0.0` and `@dnd-kit/utilities ^3.2.2` for Kanban drag and drop. |

In your app:

```sh
npm install --engine-strict @hua-labs/ui@3.1.0
```

UI brings its own `@hua-labs/dot@0.4.1` dependency. Add Dot directly if your app
imports it, as the V1 example below does.

## Box

In a Web React component:

```tsx
import { Box } from "@hua-labs/ui";

export function App() {
  return <Box dot="p-4">Hello, HUA UI</Box>;
}
```

The default spacing scale gives the Box div 16px of padding.

## Web stylesheet

Load the shared stylesheet once in the Web app entry. In Next.js, import it
from the root layout or global CSS entry. Use the same provider configuration
during server rendering and hydration. Put app-compiled Tailwind classes or
CSS module classes in `className`.

```tsx
import "@hua-labs/ui/styles/web.css";
import { Box, WebStylesProvider } from "@hua-labs/ui";

export function App() {
  return (
    <WebStylesProvider>
      <Box dot="p-4 md:p-8">Responsive content</Box>
    </WebStylesProvider>
  );
}
```

With the default scale and breakpoints, this Box has 16px of padding below
768px and 32px at 768px and above.

## SDUI form validation

For this example, run `npm install @hua-labs/dot@0.4.1` as well. Validate JSON
before giving it to the renderer. The example renders two registered form
fields inside a responsive Box. In Next.js App Router, keep the example in
a client component and place the Web CSS import in the root layout as
shown above. Store `style.tokens` when writing V1 JSON.

```tsx
"use client";

import "@hua-labs/ui/styles/web.css";
import { parse } from "@hua-labs/dot";
import { WebStylesProvider } from "@hua-labs/ui";
import {
  SDUIRenderer,
  validateSDUIPageSchemaV1,
  type SDUIPageSchemaV1,
} from "@hua-labs/ui/sdui";

const contact = {
  schemaVersion: "1.0.0",
  id: "contact",
  root: {
    id: "contact-fields",
    type: "Box",
    style: { tokens: parse("p-4 md:p-8") },
    children: [
      {
        id: "reply-label",
        type: "Label",
        props: { htmlFor: "reply-address", children: "Email" },
      },
      {
        id: "reply-input",
        type: "Input",
        props: {
          id: "reply-address",
          name: "email",
          type: "email",
          autoComplete: "email",
        },
      },
    ],
  },
} satisfies SDUIPageSchemaV1;

export function App() {
  const issues = validateSDUIPageSchemaV1(contact);
  if (issues.length) return <pre>{issues.join("\n")}</pre>;

  return (
    <WebStylesProvider>
      <SDUIRenderer schema={contact} />
    </WebStylesProvider>
  );
}
```

An empty issues array means schema validation passed. Show the reported
paths, such as `root.children[1]`, for malformed nodes or fields so authors can
find the offending input. For example, wrap a child node in an array and
use objects for props, style, and events. Use
`getDefaultSDUIManifest` and `explainSDUITree` from `@hua-labs/ui/sdui` to
inspect registered capabilities and diagnostics. The application owns
submission, events, and data loading.

## Web component controls

These Web examples target UI 3.1.0. The 3.0.1 release
does not include the range mode or the DOT palette switch.

### Choose a date range and a color

Use `DatePicker` from `@hua-labs/ui/form` for both modes. Omit `mode` for a
single date (`DatePickerProps`). In range mode (`DateRangePickerProps`),
the first click marks a draft start. Change months or years to find the
other day. The second click commits a `DatePickerRange`, a readonly pair
of local dates ordered earliest first. Equal endpoints select one day.
Dismiss the panel before the second click to keep the previous value.

```tsx
"use client";

import { useState } from "react";
import { ColorPicker, DatePicker, type DatePickerRange } from "@hua-labs/ui/form";

export function BookingFields() {
  const [range, setRange] = useState<DatePickerRange | null>(null);
  const [color, setColor] = useState("#2563eb");
  return (
    <>
      <DatePicker mode="range" value={range} onChange={setRange}
        locale="en-US" placeholder="Choose travel dates" />
      <ColorPicker showDotPalette value={color} onChange={setColor} />
    </>
  );
}
```

Use local `Date` objects for `minDate` and `maxDate`. A `markedDateKeys`
entry such as `"2026-12-13"` adds a marker. For the empty trigger, an
explicit placeholder takes precedence over the locale default.

`showDotPalette` adds DOT beside Tailwind and Custom. It defaults to
`false`. A DOT swatch returns its resolved hex value, not a token name.
The separate `dot` prop styles the wrapper.

### Scroll within a panel

Import `DotNav` from `@hua-labs/ui/advanced/motion`. Give each item an
`id` matching a section and a descriptive `label`. Omit `scrollContainer`
for window scrolling. For a scrolling panel, store the panel element
with a React state setter as its callback ref. Pass the resulting
`HTMLElement | null` to `scrollContainer`. While it is null, navigation
waits for the panel. Once mounted, keep the target IDs inside that panel.

### Loading and code samples

- `LoadingSpinner` from `@hua-labs/ui/feedback` accepts a trusted static
  SVG element or component as `asset`. It replaces the variant artwork
  and spins by default. Choose `motion="pulse"`, `"spin"`, `"none"`, or
  pass an object such as `motion={{ animation: "breathe 2s infinite" }}`
  with your own keyframes. Give the status a localized `aria-label` or
  visible `text`. Set `aria-busy` on the region that is loading.
- `CodeBlock` from `@hua-labs/ui/data` uses `headerVariant="mac"` for
  window dots and `"plain"` for a simple header. By default the compact
  body uses plain and the regular body uses mac. `showHeader={false}`
  hides either header. Keep the `@hua-labs/ui/styles/codeblock.css` import.

### Display activity levels

Import `ActivityHeatmap`, `ActivityHeatmapProps` and `ActivityHeatmapLabels`
from `@hua-labs/ui/data`. The last two are types. Each column in `columns`
contains integer indexes into `colors`. Use 1–64 equal-length columns,
1–7 rows and 1–8 nonempty colors. Invalid input renders nothing. Supply
`gridLabel` for an accessible image name or omit it for a decorative grid.
Use `labels` for the start, end, less and more captions.

### Localized feedback

Pass `locale="en-US"` to Upload and Timeline for English built-in text.
Both default to `ko-KR`. Supply translated content for your own records.
Dashboard components such as BarChart and ActivityFeed accept `locale`
and partial `labels` overrides. An explicit label wins for that key.

## Styling contracts

- **React Web.** Use `dot` for portable tokens, `className` for classes your
  app compiles, and `style` for explicit or measured values. Check the
  component's documented host or slot. Without a provider, supported base
  Dot values can use inline styles. Breakpoint and state rules require Web
  CSS on a host that supports them.
- **V1 schemas.** Use `style.source` for a Dot string or serializable
  `style.tokens` on registered nodes. App `props.className` is unavailable in
  V1. Check the node's Web host and provider support before relying on
  breakpoint, state, or theme variants. Schema validation checks the wire
  format. Component prop values, rendered CSS, accessibility, and device
  behavior need their own checks.
- **Native.** The `/native` entry uses native styling. Use the documented
  native component and a supported runtime. Web CSS and app Tailwind
  class strings are Web inputs.
- **Public entry points.** The installed manifest lists 28 paths, including
  the root, `/form`, `/native`, `/advanced`, `/sdui`, and
  `/styles/web.css`. Import V1 validation from `/sdui`.
  `/sdui/validation` and `/ax` are workspace entries.
- **AI-assisted use.** The [AI guide](./AI_GUIDE.md) works from an ordinary
  npm installation. The separate UI MCP adapter uses internal stdio.

### V1 Web host examples

- Checkbox applies Dot and explicit CSS style to its outer row. Switch
  applies them to its visible track. Their native input receives input
  props such as `name`. In the public Web fixture, both stayed at 16px for
  `p-4 md:p-8` across the tested breakpoint with the provider mounted.
  Unbound `defaultChecked` allowed local editing with Space. Explicit
  `checked` kept control of the value and disabled inputs kept their state.
- Tooltip and Popover apply their node's Dot to the outer wrapper. A
  responsive wrapper padding result does not establish popup or hover
  behavior.
- Panel uses `props.style` for a named variant. Use the documented variant
  and V1 Dot style fields for their respective purposes. A valid V1 schema
  alone cannot establish that a CSS object is a valid Panel prop.

### Overlay focus

`Modal`, `Drawer`, and `Popover` use `initialFocusRef` when that element can
receive focus. For deliberate focus on a heading, give it `tabIndex={-1}`.
The overlay preserves focus that the requested target forwards inside the
panel. If focus has not entered, the overlay tries its available controls
in order and then the panel itself.

## Upgrade from 2.4.1

1. **Check Node and peers first.** Upgrade Node to a supported line and
   align your renderer with React. Keep a stable Motion version in the
   supported peer range if you use Motion. If your app imports Dot directly,
   use the version in the [SDUI form installation step](#sdui-form-validation)
   so your app and UI share the same Dot version.
2. **Keep your public imports.** All 27 paths from 2.4.1 are retained.
   Import the new `/styles/web.css` entry and add the provider where a
   supported Web host needs conditional Dot. Keep your application's own
   CSS build for `className`.
3. **Give each Select a name.** Pair `<Label htmlFor="plan">` with
   `<Select id="plan" name="plan">` or set an explicit `aria-label` if
   there is no visible label. Select no longer supplies the same fallback
   name for every field. `SelectOption` forwards DOM props to a native
   `option`; picker styling depends on the browser and OS.
4. **Review raw HTML in Markdown.** `parseMarkdown` in `/advanced` now
   escapes raw HTML. Write Markdown for supported formatting. Update
   snapshots that expected raw markup or the previous paragraph output.
5. **Review style-object assertions.** When a shorthand is followed by a
   directional override, `mergeStyles` can emit directional longhands.
   For example, a 12px padding followed by a 20px left padding still
   yields 20px on the left and 12px on the other sides. Assert final
   styles or longhands where you previously asserted the shorthand key.
6. **Keep legacy Landing and ActionToolbar styles working.** On the legacy
   Landing sections, top-level `className` still carries Dot. Use
   `dot` for new tokens and `sectionProps.className` for the app class
   where the section offers it. ActionToolbar item `className` keeps
   its legacy Dot behavior. Use item `dot` for the button and
   `wrapperDot` and `wrapperClassName` for the wrapping div.

### Troubleshooting

| Symptom                                            | Check                                                                                                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Conditional padding never changes                  | Confirm the Web CSS import and provider, then check the component host. An explicit inline style for the same property can take precedence. |
| An app class reaches the element but has no effect | Check that the app compiled or loaded the class and inspect the winning CSS layer or inline declaration.                                    |
| An SDUI node renders but a style is missing        | Inspect manifest and host diagnostics, then check the computed style on the registered Web host.                                            |
| An icon does not render                            | If using Lucide, install the peer and register your app's icon resolver with `registerLucideResolver` from the package root.                |
| A workspace import cannot be resolved              | Check your installed manifest. For V1 validators and the renderer, use the public `/sdui` entry.                                            |

See the [changelog](./CHANGELOG.md) for the release summary.
