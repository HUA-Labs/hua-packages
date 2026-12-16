# @hua-labs/ui Detailed Guide

Usage and public-surface reference for the modern React UI component library.
Start with the generated [UI agent entry](./AI_GUIDE.md) for import, provider,
state and styling decisions; this guide owns the longer contracts.

## Public Package Boundary

UI 3.1 and the UI 4 release profile share 28 public entries (20 JavaScript
and 8 CSS). Use Node `^24.22.3 || ^26.13.1`. Check the installed version
before choosing named exports. In particular, see
[the Drawer migration](#detaildrawer-and-transactiondetaildrawer).

```text
@hua-labs/ui
@hua-labs/ui/advanced
@hua-labs/ui/advanced/dashboard
@hua-labs/ui/advanced/emotion
@hua-labs/ui/advanced/motion
@hua-labs/ui/data
@hua-labs/ui/feedback
@hua-labs/ui/form
@hua-labs/ui/icons
@hua-labs/ui/icons-bold
@hua-labs/ui/iconsax
@hua-labs/ui/iconsax-extended
@hua-labs/ui/interactive
@hua-labs/ui/interactive/kanban
@hua-labs/ui/landing
@hua-labs/ui/native
@hua-labs/ui/navigation
@hua-labs/ui/overlay
@hua-labs/ui/sdui
@hua-labs/ui/styles/base.css
@hua-labs/ui/styles/codeblock.css
@hua-labs/ui/styles/landing.css
@hua-labs/ui/styles/prose.css
@hua-labs/ui/styles/recommended-theme.css
@hua-labs/ui/styles/toast.css
@hua-labs/ui/styles/utilities.css
@hua-labs/ui/styles/web.css
@hua-labs/ui/theme
```

The following 16 entries exist in the platform source manifest and its local
pack, but the public repository projection omits them. Do not copy them into
code that targets the published package:

- `@hua-labs/ui/ax` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/layout` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/lucide` — public projection: deferred; the Lucide registrar remains platform-workspace-only.
- `@hua-labs/ui/motion` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/primitives` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/sdui/hosts` — platform-workspace-only.
- `@hua-labs/ui/sdui/motion-web` — platform-workspace-only.
- `@hua-labs/ui/sdui/renderer` — platform-workspace-only.
- `@hua-labs/ui/sdui/web-motion-validation` — platform-workspace-only.
- `@hua-labs/ui/styles/button.css` — platform-workspace-only.
- `@hua-labs/ui/styles/layout.css` — platform-workspace-only.
- `@hua-labs/ui/sdui/manifest` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/sdui/motion-core-validation` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/sdui/validation` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/theme/foundation` — public projection: deferred; platform-workspace-only.
- `@hua-labs/ui/utils` — public projection: deferred; platform-workspace-only.

The public projection does not ship the `@hua-labs/ui/lucide` registrar, so
selecting the Lucide provider is not published-package guidance. It remains
available in the platform workspace. Check the installed package's
`exports` map for the paths your application can resolve.

---

## Table of Contents

- [Architecture](#architecture)
- [Installation & Setup](#installation--setup)
- [Entry Points](#entry-points)
- [Core Components](#core-components)
- [Style System](#style-system)
- [Icon System](#icon-system)
- [Theme System](#theme-system)
- [Hooks](#hooks)
- [Advanced Usage](#advanced-usage)
- [Server-Driven UI](#server-driven-ui)
- [Troubleshooting](#troubleshooting)

---

## Server-Driven UI

The public `@hua-labs/ui/sdui` entry exports the React renderer, types, core
helpers and `validateSDUIPageSchemaV1`. Import that public entry in a client
component; the focused server-safe validation/manifest subpaths are still
platform-only as listed above. A local workspace pack does not establish
registry parity.

### Validate and explain an installed V1 form

In the internal Web candidate, `ui_discover` for `@hua-labs/ui/form` returns
a page in `webStyles.formExample.sdui.schema`. Pass that page to
`validateSDUIPageSchemaV1` from `@hua-labs/ui/sdui/validation`. An empty
array means the page passes schema validation. The MCP tool
`ui_validate_usage` checks the supplied imports and icon/provider selections.

To inspect conditional Dot on a registered field, use the same registry,
WebStylesProvider context and stylesheet availability as the preview. This hook
uses the default registry. Pass the preview's registry when rendering custom
adapters. The result's `issues` describe the selected SDK's coverage.

```tsx
import {
  defaultRegistry,
  explainSDUITree,
  useSDUIWebStyleHost,
  type SDUIPageSchemaV1,
} from "@hua-labs/ui/sdui";

function useFormExplanation(
  schema: SDUIPageSchemaV1,
  stylesheetLoaded: boolean,
) {
  const resolveWebStyleHost = useSDUIWebStyleHost(
    defaultRegistry,
    stylesheetLoaded,
  );
  return explainSDUITree(schema, { targets: ["web"], resolveWebStyleHost });
}
```

Load `@hua-labs/ui/styles/web.css` for the provider-backed preview. To check
a responsive field, read its computed style on both sides of the breakpoint.

### Renderer example

```tsx
import { SDUIRenderer, type SDUIPageSchemaV1 } from "@hua-labs/ui/sdui";

const schema: SDUIPageSchemaV1 = {
  schemaVersion: "1.0.0",
  id: "greeting",
  data: { message: "Welcome" },
  root: {
    id: "content",
    type: "Box",
    style: { source: "p-4" },
    children: [
      { id: "message", type: "Text", children: "{{ message }}" },
      {
        id: "update",
        type: "Button",
        props: { type: "button" },
        children: "Update greeting",
        events: {
          click: [
            {
              id: "update-message",
              type: "setState",
              config: { path: "message", value: "Welcome back" },
            },
          ],
        },
      },
    ],
  },
};

export function GuideSDUI() {
  return <SDUIRenderer schema={schema} />;
}
```

### Explicit registries

For public installations, use `@hua-labs/ui/sdui` and its built-in registry
with `components` overrides. The platform workspace also provides
`@hua-labs/ui/sdui/renderer` with an explicit registry and adapters from
`@hua-labs/ui/sdui/hosts`. A missing node type renders the unknown-component
fallback. Applications own descriptor validation and action policy.

### Live host bindings

Pass host-owned values, such as translated copy, through the optional
`bindingData` prop. The renderer reads the latest values in node text,
props, and other existing bindings without requiring a different React key.
Keep the renderer mounted so its editable fields and local actions retain
their state while the host changes language.

```tsx
<SDUIRenderer
  schema={schema}
  data={{ selectedSection: "summary" }}
  bindingData={{ copy: translatedCopy }}
/>
```

`data` seeds writable state when the renderer mounts. Each top-level key
in `bindingData` takes precedence over the entire matching state value.
State actions under that key are ignored while the host supplies it. When
the host removes the key, the underlying writable value is visible again.
Keep host-provided values in a dedicated namespace such as `copy`.

### Activity heatmaps

`ActivityHeatmap` from `@hua-labs/ui/data` renders an ordered matrix of
integer palette indexes. It accepts up to 64 columns of 1–7 rows and up to
eight colors. Columns must have equal lengths and every index must refer to a
color. The grid reduces its horizontal spacing in narrow containers to leave
room for the cells. For dated records, use `YearlyHeatmap`.

To use an activity matrix in SDUI, register the component in the host's
`components` map and bind `columns` and `colors` to host data. The document
can place a separate title or link and bind the legend's `start`, `less`,
`more`, and `end` labels. The grid and swatches add no tab stops. Supply
`gridLabel` if the visualization needs an accessible name.

### Runtime boundaries

- Page `data` and renderer `data` initialize local state once; the latter
  overrides initial page keys. They are not controlled props. Use the existing
  `useSDUI().setData(path, value)` inside a registered component, a `setState`
  action, or a deliberate keyed remount for a new data authority.
- Text/props/style bindings resolve against current data. `each` uses a scoped
  item/index context and optional item key. Registry names are adapters, not a
  guarantee that every original React component prop is supported.
- V1 node `when` groups read current data using dot-separated paths such
  as `copy.tags`. The default `and` requires every rule to match. Use
  `operator: "or"` for any match. Empty groups impose no condition, and
  malformed groups keep the node hidden. A group on an `each` node reads
  the same item and index as the repeated content. Legacy single conditions
  still gate the entire repeat using the parent scope. Conditional or disabled
  V1 actions are skipped.
- The Web `Image` adapter renders a native `img`. Use `alt: ""` for
  a decorative image and a meaningful description for an informative one.
  With `WebStylesProvider` and `@hua-labs/ui/styles/web.css`, responsive Dot
  targets the image itself. App classes and explicit inline styles can be
  supplied through the image props.
- Only `click`, `submit` and `change` events are mapped, with the first
  supported non-disabled/non-conditional action from each V1 array. Additional
  actions, focus/blur/hover/load and success/error chains are not executed.
  Change actions receive their configured payload, not the native field value.
- `navigate` invokes `onNavigate` or browser navigation; `setState` updates
  local data. API/custom intents go to `onAction`; toast/modal/analytics V1
  intents are forwarded as custom metadata, not executed services. Motion
  metadata is not executed by this renderer.
- `SDUIFromJSON` handles JSON syntax errors, not schema validation or descendant
  React errors. Validate external descriptors and apply application-specific
  component/prop/action policy before rendering. Validation is neither an
  authorization boundary nor a complete untrusted-input sandbox; a valid
  descriptor does not imply full renderer support.
- Default Input/Textarea adapters use a supplied `value`, including an empty
  string; Checkbox/Switch use a supplied `checked`, including false. Without
  those props they own local state initialized from `defaultValue/defaultChecked`.
  Controlled bindings do not mutate descriptor data on native change: update it
  through an explicit action or registered component. Do not switch between
  controlled and uncontrolled modes within an adapter lifetime.
- Web SSR/hydration and representative keyboard/state behavior are separate from
  physical assistive-technology, native/Flutter or complete registry acceptance.
  Root `style.source` becomes component `dot`; normal component-specific
  styling/override and theme requirements still apply.

## Architecture

### Design Philosophy

`@hua-labs/ui` is built on four core principles:

1. **Layered public surface** - The compatibility root and focused subpath exports provide explicit import boundaries
2. **Runtime-first styling** - The dot style engine works without Tailwind; Tailwind-specific theme CSS is an optional integration
3. **Evidence-backed accessibility** - ARIA, keyboard, and naming contracts are documented per component without package-wide certification
4. **Developer Experience** - TypeScript-first with full type safety and IntelliSense support

### Package Structure

```
@hua-labs/ui
├── Root compatibility  → Button, Input, Card, Badge, Alert, Avatar...
├── /form               → Form, Select, DatePicker, Autocomplete, Upload...
├── /overlay            → Modal, Popover, Dropdown, Drawer, BottomSheet...
├── /data               → Table, CodeBlock...
├── /interactive        → Accordion, Tabs, Menu, Command...
├── /interactive/kanban → Optional-peer Kanban drag-and-drop components
├── /navigation         → Navigation, Breadcrumb, Pagination...
├── /feedback           → Toast, LoadingSpinner...
├── /advanced/*         → Advanced, motion, emotion, dashboard compatibility
├── /sdui               → Server-Driven UI components
├── /landing            → Landing-page components
├── /native             → React Native Box, Text, Pressable primitives
├── /theme              → Theme contract
├── /theme/foundation   → Server-safe semantic token foundation preview (platform-workspace-only)
├── /icons, /icons-bold → Raw Iconsax line and bold component barrels
├── /iconsax            → Essential project Iconsax registration
├── /iconsax-extended   → Extended Iconsax registration and gallery
└── /styles/*           → CSS files
```

### Component Categories

| Category    | Entry Point                | Purpose                                 |
| ----------- | -------------------------- | --------------------------------------- |
| Atomic UI   | `@hua-labs/ui`             | Buttons, inputs, cards, badges, avatars |
| Layout      | `@hua-labs/ui`             | Container, Grid, Stack, Card, Panel     |
| Form        | `@hua-labs/ui/form`        | Complete form components                |
| Overlay     | `@hua-labs/ui/overlay`     | Modals, popovers, dropdowns, drawers    |
| Data        | `@hua-labs/ui/data`        | Tables, code blocks                     |
| Interactive | `@hua-labs/ui/interactive` | Accordions, tabs, menus                 |
| Navigation  | `@hua-labs/ui/navigation`  | Navigation, breadcrumbs, pagination     |
| Feedback    | `@hua-labs/ui/feedback`    | Toast notifications, spinners           |
| Advanced    | `@hua-labs/ui/advanced`    | Complex domain components               |

### Runtime and Styling Support

| Surface           | Public import                                                                | Runtime                                                | Styling and CSS contract                                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web components    | `@hua-labs/ui` and focused Web subpaths                                      | React DOM; component-specific SSR or client boundaries | `dot` resolves component styles at runtime. Load `styles/web.css` or define semantic `--color-*` variables; import feature CSS only when its documentation requires it.                         |
| Native primitives | `@hua-labs/ui/native`, or the root export under the `react-native` condition | React Native                                           | Only `Box`, `Text`, `Pressable`, and native dot helpers are exported. dot resolves React Native style objects; Web CSS is not used.                                    |
| SDUI renderer     | `@hua-labs/ui/sdui`                                                          | Web React renderer                                     | Uses Web component and dot contracts; motion slots are metadata, not executed animation. The platform-only motion validation adapter requires `@hua-labs/motion-core`. |
| Theme state       | `@hua-labs/ui/theme`                                                         | Web client context                                     | Toggles the root `light`/`dark` class and persists state. The consumer owns semantic CSS variable values.                                                              |
| Theme foundation  | `@hua-labs/ui/theme/foundation`                                              | Server-safe platform source                            | Preview metadata and deterministic base → brand → app token, CSS-variable, and Dot projections; deferred from the published projection.                                |
| Stylesheets       | `@hua-labs/ui/styles/*`                                                      | Browser CSS pipeline                                   | Feature assets are opt-in. Recommended theme variables work as ordinary CSS; optional Tailwind v4 aliases and dark variant support are separate.                       |

The Web component roster is not a claim that every component works in React
Native. Use the explicit native entry for its bounded primitive surface.

`<Text dot="truncate">` gives the React Native Text host one line with tail
ellipsis when its width is constrained. Explicit `numberOfLines` and
`ellipsizeMode` props take precedence. The Web SDUI registry's Text uses
the existing Web Dot styles when V1 `style.tokens` contains `truncate`.
React Native `<Text dot="tabular-nums">` applies `fontVariant: ["tabular-nums"]`
for fonts with tabular figures. An explicit Text style can override
`fontVariant`. Native Box keeps its style-only behavior. Web SDUI Text
accepts `tabular-nums` through the same V1 `style.tokens` path.

---

## Installation & Setup

### Basic Installation

```bash
pnpm add @hua-labs/ui
# or
npm install @hua-labs/ui
```

These commands use the registry. For an isolated local build, replace
`@hua-labs/ui` with the path to its tarball.

The component package uses `@hua-labs/dot` internally. Add it as a direct
dependency only when application code imports `dot`, `dotMap`, or
`dotVariants` itself:

```bash
pnpm add @hua-labs/dot
```

### Peer Dependencies

Required:

```json
{
  "react": ">=19.0.0"
}
```

The public profile declares these optional peers. Install those used by your entries or features:

```json
{
  "react-dom": ">=19.0.0",
  "react-native": ">=0.78.0",
  "@hua-labs/motion-core": ">=2.4.1",
  "lucide-react": "^0.575.0",
  "@dnd-kit/core": "^6.3.1",
  "@dnd-kit/sortable": "^10.0.0",
  "@dnd-kit/utilities": "^3.2.2"
}
```

- Install `react-dom` for the Web root entry and portal-backed components such
  as `Modal`. Match the exact `react` version to avoid server rendering errors.
  For example, use `npm install --save-exact react@19.2.4 react-dom@19.2.4`.
- For the React Native condition or the `@hua-labs/ui/native` entry, use
  React Native 0.78 or later and the React 19 version its peer range requires.
- `@hua-labs/motion-core` enables the optional landing-page motion hooks; the
  landing components retain a non-motion fallback when it is absent.
- The three `@dnd-kit/*` packages are required by
  `@hua-labs/ui/interactive/kanban` and `@hua-labs/ui/advanced/dashboard`
  in UI 3.1 and 4. The dashboard entry statically
  re-exports Kanban even when you import only one card.

For a metric card without drag and drop, use the data entry.

```tsx
import { MetricCard } from "@hua-labs/ui/data";
```

For either Kanban or the full dashboard entry, add all three peers.

```bash
npm install @dnd-kit/core@6.3.1 @dnd-kit/sortable@10.0.0 @dnd-kit/utilities@3.2.2
```

### dot-first Styling Setup

HUA UI resolves its component styles with `dot` at runtime. It does not need
Tailwind, a utility-class scanner, or a CSS build step. Palette tokens such as
`bg-primary-500` resolve directly to inline values. Semantic tokens such as
`bg-primary` resolve to the `--color-*` variables in the Web stylesheet. A complete plain-CSS example appears in [CSS Variables](#css-variables).

The UI 4 version of `styles/web.css` includes neutral defaults in
`theme.hua-ui-defaults`. The root follows the system color scheme unless you
set `.light` or `.dark`. Override tokens in unlayered app CSS or load the
recommended palette in either order. The stylesheet sets no body styles.
With UI 3.1, supply a palette explicitly alongside `styles/web.css`.

The optional `styles/recommended-theme.css` defines ordinary CSS semantic
variables and shared thin native scrollbars; a Tailwind compiler is not required
for those declarations. Its `@theme` aliases and the `styles/base.css` dark variant
are optional Tailwind v4 integration, ignored by ordinary CSS consumers.

`base.css` only declares the dark variant; it supplies no browser reset,
semantic colors, margin normalization, or border-style normalization. If your
application needs a reset, explicitly select one in its own CSS pipeline (for
example Tailwind's preflight when using Tailwind). HUA does not install a global
reset on import. The physical `src/styles/component-vars.css` file is an internal
legacy palette reference, **not an exported import path**. Do not deep-import it;
define the documented semantic variables instead.

### Interactive basic examples and declared styling extensions

The existing [browser examples](https://github.com/HUA-Labs/HUA-platform/blob/main/apps/hua-docs/tests/ui-browser/app/showcase/reviewed/page.tsx)
show ten public component families: Button, Input, Textarea, Select, Autocomplete,
Checkbox, Radio, Switch, Card and Modal. From the platform workspace, run
`pnpm --filter hua-docs dev:ui-browser` and open `/showcase/reviewed` on that command's
local address (port 3040 by default). This is a private development example,
not a published demo or an installation recipe for the public package.

Every family starts with “Default — no appearance overrides”: only content, structurally
required options/state and an accessible name are supplied. Size, variant,
rounded, shadow, padding, dot, style and className are omitted, including explicit
repetition of their default values. The Card baseline uses untouched CardHeader,
CardTitle and CardContent slots; container spacing does not add card padding.
A separate single-prop comparison changes only disabled (or Card padding / Modal
size), followed by the existing combined state/controlled examples. Modal must
own isOpen/onClose/children; Autocomplete must receive options. Their Korean
captions explain these requirements without calling them visual customization.

Each minimal baseline is its own runnable TSX file, read unchanged by its code
panel. The other code panels also read the checked-in TSX that the page renders.
The CSS-extension example also exposes its CSS Module. Keep the server-side source
files with this development app when running it. The page uses the existing
ThemeProvider, recommended theme, sidebar and showcase sections; its responsive
layout rules target playground chrome rather than overriding component defaults.
The existing Tailwind preflight is this app’s explicit common reset; it is not
a reset automatically installed by HUA. This baseline fixes that application
environment and does not certify arbitrary host CSS.

These are selected defaults from the current source and public declarations,
not an exhaustive prop catalog:

| Family           | Defaults shown without a size/style correction                                                                            | Ownership in the example                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Button           | variant `default`, size `md`, size-adjusted radius, shadow `none`, color-only hover; native button defaults to non-submit | Native click/keyboard; `iconOnly` supplies an accessible name; loading disables activation                              |
| Input            | variant `default`, size `md`, rounded `md`                                                                                | Minimal baseline supplies an accessible name only; combined examples use FormControl and value/change handlers          |
| Textarea         | variant `default`, size `md`, resize `none`                                                                               | Native textarea value and label; sm/lg are explicit comparison samples                                                  |
| Select           | variant `default`, size `md`, indicatorSize `16`                                                                          | Native options and controlled value/onChange; no forced indicatorSize or padding                                        |
| Autocomplete     | size `md`; `options` is required                                                                                          | Minimal baseline supplies options only; controlled combinations own value/onChange; external id/ref address the wrapper |
| Checkbox / Radio | variant `default`, size `md`; uncontrolled checked value belongs to the native input                                      | Label, native keyboard and form reset; Radio shares one name per group                                                  |
| Switch           | variant `default`, size `md`, defaultChecked `false`                                                                      | The minimal baseline starts unchecked; explicit checked/controlled samples are separate comparisons                     |
| Card             | variant `default`, rounded `lg`, padding `none`; hover is opt-in                                                          | Compound slots retain their own spacing; a separate `dot="p-6"` sample explicitly selects padding                       |
| Modal            | isOpen, onClose and children are required                                                                                 | Minimal baseline supplies required state/content and title; combined form example also supplies triggerRef and submit   |

Use `value`/`checked` with the corresponding change callback when the application
owns state. Native reset restores uncontrolled defaults. A controlled form must
also reset its React state explicitly; the choices example does that in onReset.
Defaults are not replaced merely to make screenshots match a preferred design.
The Select's 16px decoration remains explicit inside a larger IconProvider.
Icon currently emits a sized empty span on the server and resolves the glyph
after mount: hydrated arrow geometry is not a no-JavaScript glyph guarantee.
The minimal one-instance Autocomplete remains unnamed unless the caller supplies a
label. For explicit labels and two-instance form/Modal usage, see
[Autocomplete input and list identity](#autocomplete-input-and-list-identity).

**Dot is the official primary styling route.** `dot` and explicit `style` remain
the normal component customization path. Existing `classDot` is available only
where declared; it is not a universal prop. The Button example's `className`
reaches its real native host and accepts ordinary CSS, CSS Modules or compiled
Tailwind classes. A non-conflicting ordinary CSS underline and CSS Module
letter spacing apply alongside defaults. Ordinary class background/radius rules
do not automatically beat Button's inline defaults. Button's declared `unstyled`
removes those defaults so an explicitly selected consumer stylesheet can own
them, while native disabled/busy semantics remain. It does not imply that every
component has unstyled or that arbitrary inner slots are caller-owned.

No full Tailwind replica of Dot is required or recommended. The optional playground Tailwind v4 pipeline checks
one Button extension through generated CSS, hover/focus-visible/disabled,
responsive padding and its configured dark variant; this is a representative
boundary, not complete styling precedence across every component or selector.
The recommended theme imports the existing base dark variant. A different
consumer CSS pipeline owns its reset, scanning and dark-mode configuration.

Example presence, representative interaction checks and visual inspection are
separate scopes. The other existing showcase routes are linked from this page;
the public-family coverage map and devlog retain what was checked and what is
still unknown. Native popup differences, other icon providers, physical devices,
assistive technology and the full variant/background matrix remain separate.

### Callback refs and host lifetime

A ref addresses the actual native host documented by that component; styling
extensions do not change its target. Button's unstyled native, anchor and asChild
routes retain event cancellation, ARIA, explicit submit ownership and forwarded
refs. Its className bytes remain opaque. The optional compiled CSS route does
not create a universal className/unstyled prop for other components.

On React19, a callback ref can return its detach cleanup. Select, Modal, Drawer,
GlowCard, TiltCard and SpotlightCard compose that cleanup with their internal
host ref. A stable caller ref stays attached during ordinary rerenders and card
hover updates. Replacing the caller ref cleans up the old attachment before
attaching the new one; unmount cleans the final attachment. Void callbacks keep
their null fallback, and object refs are cleared. This uses the existing shared
composition contract, not a new public hook or ref manager. User cleanup should
release resources owned by that attachment; it is not an unmount-only notification.

```tsx
"use client";
import { useCallback, useState } from "react";
import { Select } from "@hua-labs/ui/form";

export function MeasuredChoice() {
  const [width, setWidth] = useState(0);
  const measure = useCallback((node: HTMLSelectElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <Select ref={measure} aria-label="Choice" defaultValue="one">
        <option value="one">One</option>
        <option value="two">Two</option>
      </Select>
      <output>Field width: {width}</output>
    </>
  );
}
```

The returned-cleanup example requires React19 and browser ResizeObserver; it is
not registry-install, React18 cleanup, geometry or device/AT acceptance. Existing
Modal/Drawer open/close/focus behavior and the cards' motion policy stay separate.
No visual default or public prop was added for this lifetime correction.

### TypeScript Configuration

No additional setup required. The library includes comprehensive type definitions.

---

## Entry Points

### Core Export (`@hua-labs/ui`)

**Basic UI:**

- `Button` - Multi-variant button with loading states
- `Action` - Lightweight button alternative
- `Input` - Text input with validation
- `NumberInput` - Numeric input with step controls
- `Link` - Styled anchor element
- `Icon` - Universal icon component
- `Avatar` - User avatar with fallback
- `Badge` - Status/label indicator

**Layout:**

- `Container` - Responsive container
- `Grid` - CSS grid wrapper
- `Stack` - Flexbox stack (vertical/horizontal)
- `Card` - Card with compound components (CardHeader, CardTitle, CardDescription, CardContent, CardFooter)
- `Panel` - Content panel
- `Divider` - Visual separator
- `ActionToolbar` - Action button toolbar

**Feedback:**

- `Alert` - Alert with variants (Success, Warning, Error, Info)
- `Toast` - Toast notification system (ToastProvider, useToast)
- `LoadingSpinner` - Loading indicator

LoadingSpinner is available from `@hua-labs/ui/feedback` (also the root).
Button remains a root export, not a `@hua-labs/ui/primitives` export:

```tsx
import { Button } from "@hua-labs/ui";
import { LoadingSpinner } from "@hua-labs/ui/feedback";

<section aria-busy={true} aria-label="Loading record">
  <LoadingSpinner variant="ring" text="Loading record" />
  <Button loading>Save record</Button>
</section>;
```

Default/ring, ripple, dots and bars own namespaced keyframes rather than relying
on an application to define `spin`, `ping`, `dotPulse` or `barWave`. The same
internal CSS owner supplies Button and ConfirmModal's built-in loading SVGs.
Styles are emitted with the indicator and apply to server-rendered content before
hydration. `prefers-reduced-motion: reduce` leaves a static visible indicator;
changing the preference stops/restores these default animations without a React
media listener. Duplicate component instances emit identical scoped rules, not a
global style registry. A CSP that rejects inline style elements requires the
consumer's existing CSP integration; no nonce API is invented here.

LoadingSpinner's `className`, `unstyled`, `dot` and `style` still target the outer
wrapper. It has `role="status"` and uses `aria-label`, then `text`, then
`"Loading"` as its accessible name. Set the surrounding busy state and remove
the indicator when the operation completes. A trusted static SVG `asset`
replaces the variant artwork. It spins by default. Use `motion="none"` for
static artwork or `motion="pulse"` for a pulse.
Button retains its existing disabled/busy behavior while loading, and ConfirmModal
retains its controlled callback/dismissal contract. These motion checks are not
color-contrast, physical-device or assistive-technology certification.

- `Tooltip` - Tooltip with light/dark variants

**Form Elements:**

- `Label` - Form label
- `Switch` - Toggle switch
- `Toggle` - Toggle button

**Data Display:**

- `Progress` - Progress bar with variants
- `Skeleton` - Loading skeletons (Text, Circle, Rectangle, Card, Avatar, Image, UserProfile, List, Table)
- `ChatMessage` - Message content with an optional typing indicator
- `Timeline` - Caller-supplied events and status indicators

`ChatMessage` is available from `@hua-labs/ui/data` and `@hua-labs/ui/advanced`.
The default, compact, and bubble variants all apply `className`, inline Dot,
explicit `style`, and `ref` to the outer div. Explicit style overrides Dot
with or without WebStylesProvider. The default Web SDUI registry has no
ChatMessage entry.

```tsx
<ChatMessage
  message={{
    id: "welcome",
    role: "assistant",
    content: "How can I help?",
    timestamp: new Date(),
  }}
  variant="bubble"
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
/>
```

With `message.isTyping`,
its three dots own their namespaced bounce keyframes through the existing
loading CSS owner; application Tailwind keyframes are not required. The one-second
cycle and 100/200ms offsets remain consistent across the default, compact and
bubble variants. Native `prefers-reduced-motion: reduce` leaves static dots.
Setting `isTyping={false}` replaces the indicator with message content, and
removing it does not remove a sibling loading indicator's CSS. The existing
inline-style CSP boundary described above also applies here. Callers retain
ownership of message/busy announcements and completion state.

`Timeline` is available from `@hua-labs/ui/data` and the retained advanced entry.
The empty, horizontal, and vertical layouts apply the caller's `className`,
inline Dot, and explicit `style` to the outer div. Explicit style overrides
Dot with or without WebStylesProvider. The populated layouts retain their
ordered list and list items. The default SDUI registry has no Timeline entry.

Its `active` status indicator owns a namespaced two-second opacity pulse through
the same loading CSS owner in vertical and horizontal layouts. It does not
depend on an application's global `pulse` keyframe. Native reduced-motion
preference leaves the status indicator static; highlighted scaling remains
independent. The caller updates each item's status and decides when work is
complete. Other indicators keep their own CSS when a Timeline is removed.

`StatsPanel` from `@hua-labs/ui/data` keeps one column below 1024px. From
1024px it uses up to two, and from 1280px it uses the requested `columns`
(1–4). Each instance keeps its own count. The component owns these media rules;
application utility CSS is not required for its column layout. `loading` replaces
values with `columns` intrinsic-size cards using the existing Skeleton motion
owner, including native reduced preference. The caller supplies data and loading
completion; no fetch or busy/announcement policy is inferred. Existing host
palette variables and the inline-style CSP boundary remain consumer-owned.

The panel's outer `div` receives `className`, `dot`, `style`, and `ref`.
For example, use `<StatsPanel items={items} className="mt-6" dot="p-4"
style={{ paddingLeft: 24 }} />` for a Tailwind margin and a Dot padding
override. The root defaults, inline Dot, and explicit style apply in that
order with or without `WebStylesProvider`. The inner grid and item cards
keep their own layout and styling. The default Web SDUI registry registers
`StatsPanel` and supports V1 `style.tokens` on the panel root.

`Bookmark` from `@hua-labs/ui/data` or `@hua-labs/ui/advanced` applies
`className`, inline Dot, explicit `style`, and `ref` to its button.
Explicit style overrides Dot with or without WebStylesProvider. The default
Web SDUI registry has no Bookmark entry.

```tsx
<Bookmark
  id="draft"
  aria-label="Bookmark draft"
  className="mt-6"
  dot="w-10 h-10"
  style={{ width: 44 }}
/>
```

The component uses `id` to identify the item in `storageKey`.
Changing either selects that item's stored state, or the current
`defaultBookmarked` seed when the list has no saved value. Updating the default
alone keeps the same selection uncontrolled. Selection changes read state;
the built-in user toggle writes the selected list and calls `onBookmarkChange`.

**Theme & Scroll:**

- `ThemeProvider` - Theme context provider
- `ThemeToggle` - Theme switcher
- `ScrollArea` - Custom scrollbar
- `ScrollToTop` - Scroll to top button

### Primitive, layout and utility bridge exports

These Web components and utilities are available from the retained root entry.
The narrower primitives/layout/utils bridge subpaths are platform-workspace-only;
use the root imports below when targeting the public-core projection. These Web
examples are not React Native components:

```tsx
import {
  Box,
  Text,
  Pressable,
  Container,
  Grid,
  Stack,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Slot,
  composeRefs,
  cn,
} from "@hua-labs/ui";

<Box as="main" className={cn("example")} classDot="p-2 md:p-6">
  <Container size="sm" padding="sm">
    <Stack direction="horizontal" spacing="sm" wrap>
      <Pressable onClick={() => console.log("explicit action")}>
        Update
      </Pressable>
    </Stack>
    <Grid cols={3} gapX="lg" gapY="sm">
      <Card hoverable onMouseEnter={() => console.log("entered")}>
        <CardHeader>
          <CardTitle>Dynamic title</CardTitle>
        </CardHeader>
        <CardContent>
          <Text as="p">Content with natural word wrapping.</Text>
        </CardContent>
      </Card>
    </Grid>
  </Container>
</Box>;
```

- `Box` and `Text` preserve the selected `as` element and forwarded ref. Use
  `Text as="label" htmlFor="field-id"` for a native input label. Text defaults
  are followed by `dot` and explicit `style`; `unstyled` removes its defaults.
- `Pressable` defaults to a non-submit button. `asChild` uses `Slot` and keeps
  the child's native element; disabled anchors receive disabled semantics and
  leave keyboard tab order. Its default minimum target is 44px below 640px and
  natural-sized above that boundary; `disableMinTouch` opts out. `classDot`
  emits CSS rules rather than being the inline `dot` API. Server CSS extraction
  remains the application's responsibility, not a CSS-free first-paint promise.
- `Container` owns max-width, padding and centering; `fluid` replaces the named
  width cap with `max-width: 100%`.
  `Stack` owns flex direction, gap and optional wrapping.
- Responsive `Grid` uses one column below 768px, up to two from 768px and the
  requested columns from 1024px. `responsive={false}` fixes the requested count.
  The component emits its own React 19 stylesheet resource, so this viewport
  policy works in SSR before hydration and without JavaScript. Multiple and
  nested grids keep independent requested counts; changing `cols` or `responsive`
  updates the same element. `gapX`/`gapY`, then `dot` and explicit `style`, retain
  their override order. A supplied inline `gridTemplateColumns` replaces the
  default responsive layout at every viewport. This does not change the public
  `useBreakpoint` hook's desktop SSR default or add responsive Dot-token handling.
  The host must permit the emitted style resource; strict CSP and ShadowRoot
  integration are not certified by the browser fixture.
- `Card hoverable` is a visual effect, not an interactive role or click action.
  External mouse enter/leave callbacks compose with that effect; reduced motion
  removes its translation but retains the shadow. Put native buttons/links inside
  for activation. Naturally spaced dynamic text wraps; applications still own
  policies for unbroken URLs. `Divider` is decorative unless the caller supplies
  appropriate semantic attributes. Its omitted size now uses `sm` (1px); explicit `md` (2px) and `lg` (4px) retain their widths. Consumers that require the former default should specify `size="md"`.
- `Slot` composes its handler before the child's handler; a prevented event
  stops the child handler. `composeRefs` points both refs at the actual child
  node. With stable supplied refs and the same child node, ordinary prop,
  interaction-state and environment renders keep that attachment. Replacing a
  ref or the child node runs the old cleanup before attaching its replacement;
  removal runs each attachment's cleanup once, including React 19 callback-ref
  cleanup returns. This applies to `Slot` through root/utils and to `asChild`
  consumers such as `Button` and `Pressable`. Custom child components must
  forward the supplied props and ref; callers must keep their own ref callbacks
  stable when they want to preserve the attachment.

### Layout, labels and section examples

Run `pnpm --filter hua-docs dev:ui-browser` and open `/showcase/layout-flow`. The [rendered public TSX](https://github.com/HUA-Labs/HUA-platform/blob/main/apps/hua-docs/tests/ui-browser/app/showcase/layout-flow/LayoutFieldsExample.tsx)
is also the page's copyable code. It uses the root entry for Container, Stack,
Divider and ComponentLayout, `/form` for Label/Input and `/data` for SectionHeader.
The default samples leave component size and style untouched; separate controls
select explicit comparison props.

`Divider` and `ComponentLayout` are also available from `@hua-labs/ui/layout`.
`@hua-labs/ui/advanced` also exports `ComponentLayout`. For Divider, the
caller class, Dot, explicit style, and ref target the decorative div.
For ComponentLayout, they target the content div containing the heading,
breadcrumb and in-flow page links. The outer shell and fixed shortcuts
have their own styles. With `WebStylesProvider`, supported responsive and
state Dot rules apply to those same divs. For example, a vertical Divider
can use `dot="h-12 md:h-16"`, and ComponentLayout can use
`dot="p-4 md:p-8"` on the content div. Without the provider, both use
the static inline Dot values. Explicit style overrides overlapping Dot
values. Load your stylesheet for external Tailwind or CSS classes.

| Family          | Current defaults / required props                                                            | Native target and ownership                                                                                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Container       | size `lg`, padding `md`, centered `true`, fluid `false`                                      | Root div; `fluid` replaces the size cap with `100%`. At the example's 16px root, lg caps at 1152px and md padding is 24px horizontal / 48px vertical.                                                                        |
| Stack           | direction `vertical`, spacing `md`, align/justify `start`, wrap `false`                      | Root flex div; md gap is `1.5rem`. Horizontal stacks do not wrap automatically; select `wrap` when needed.                                                                                                                   |
| Divider         | horizontal, solid, size `sm`, spacing `md`, color `default`                                  | Decorative div; default sm thickness is 1px (explicit md 2px, lg 4px) and md spacing is 24px on its orientation's margin axis. A vertical line needs a parent with a definite height.                                        |
| ComponentLayout | `title`, `description`, `children` required; default Components breadcrumb; prev/next absent | Inner content div receives ref, native attributes, `dot` and `style`. Optional prev/next links render in flow; desktop also shows fixed shortcuts. The caller supplies destinations. It does not provide preview/code slots. |
| Label           | variant `default`; required/error/disabled `false`                                           | Native label receives `htmlFor` and ref. Those states affect the label's display; set native `required` and `disabled` on the linked input separately.                                                                       |
| SectionHeader   | `title` required; description/action absent                                                  | Root div with h3 title; description is optional and `action` is a caller-supplied React node. The caller owns the action's name and event behavior.                                                                          |

The example combines label-click and ref focus, native required/disabled fields,
a local form submit, a keyboard-activated header action and optional navigation.
It shares the playground's semantic theme variables and offers light/dark and
narrow-screen comparisons. These six components declare `dot` and native `style`
for customization. The example does not cover all variants, long content, every
background or physical assistive technology. Divider's decorative appearance
does not add a separator role automatically. Supply semantics appropriate to
the surrounding content.

### SectionHeader and HeroSection web styles

`SectionHeader` from `@hua-labs/ui/data` applies `className`, `dot`, `style`,
and `ref` to its outer div. The caller owns the action element and its
behavior. `HeroSection` from `@hua-labs/ui/data` or `@hua-labs/ui/advanced`
applies the same props to its outer section in single and slide modes.
Inline Dot overrides the root defaults, then explicit style wins on
overlapping properties in both WebStylesProvider modes. The default Web
SDUI registry applies V1 `style.tokens` to each root.

```tsx
import { HeroSection, SectionHeader } from "@hua-labs/ui/data";

<SectionHeader
  title="Latest activity"
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
  action={<a href="/activity">View activity</a>}
/>;
<HeroSection
  title="Welcome"
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
  primaryAction={{ label: "Start", href: "/start" }}
/>;
```

### Native action buttons inside forms

`LanguageToggle` forwards its existing native root: a button for `variant="button"`,
and a containing div for `icon`/`dropdown`. The root receives `className`
and the forwarded ref. For the menu variants, `dot` and explicit `style`
apply to the trigger button inside that div. For the button variant, all
four apply to the same button. With `WebStylesProvider`, responsive and
state Dot apply on the same trigger in all three variants. For example,
`dot="w-12 md:w-16 hover:bg-red-500"` changes the trigger width and hover
color. Explicit style wins, and without the provider the trigger retains its
inline Dot behavior. Load the stylesheet for your app classes.

Stable caller refs keep their attachment through language, focus and
style updates; replacing the ref or native host cleans the previous attachment.
The existing private outside-click ref is composed with the caller ref. Callers
own any focus initialization and controlled `currentLanguage` updates; this does
not add a focus trap, automatic focus return or a new menu keyboard policy.

Bookmark toggles, LanguageToggle controls, DotNav targets, HeroSection slide
controls, ActivityFeed view-all/more, ProfileCard settings, EmptyState retry,
Toolbar callback actions, LandingProjects filters and IconsaxGallery copy cells
are non-submit actions. Their native buttons default to `type="button"`, so they
can run their local action without implicitly submitting an ancestor form.
Link branches keep native anchor behavior. The form owns validation and submit;
use an explicitly declared submit control for saving.

```tsx
import { useState } from "react";
import { Button, LanguageToggle } from "@hua-labs/ui";
import { Bookmark } from "@hua-labs/ui/data";

function ActionForm() {
  const [language, setLanguage] = useState("ko");
  const [saved, setSaved] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(String(new FormData(event.currentTarget).get("title") ?? ""));
      }}
    >
      <label htmlFor="action-form-title">Title</label>
      <input
        id="action-form-title"
        name="title"
        defaultValue="Draft"
        required
      />
      <LanguageToggle
        currentLanguage={language}
        onLanguageChange={setLanguage}
      />
      <Bookmark id="draft-bookmark" aria-label="Bookmark draft" />
      <Button type="submit">Save</Button>
      <output>{saved}</output>
    </form>
  );
}
```

Compatibility: forms that relied on an incidental submit from one of these
actions need an explicit submit control. This does not add a universal `type`
prop to wrapper or internal-control APIs. Existing forwarded native props keep
their order and any previously supported explicit choice. Callback/state,
focus/ref, link navigation and visual variants keep their existing contracts;
`preventDefault`/controlled authority is not replaced by a global form guard.

The focused regression consumer is
[`packed-native-actions-consumer.tsx`](https://github.com/HUA-Labs/HUA-platform/blob/main/packages/hua-ui/test/packed-native-actions-consumer.tsx).
It covers native click/keyboard and an explicit submit positive control through
physical public entries. Its client-only optional-motion-absent scope does not
certify SSR, every action branch, all overlays or a fresh installation.

### IconsaxGallery container styling

Import `IconsaxGallery` from `@hua-labs/ui/iconsax-extended`. Its
`className`, `dot`, and explicit `style` apply to the outer div that
contains the search, variant controls, and icon grid. With
`WebStylesProvider` from `@hua-labs/ui`, the outer div applies supported
responsive and state rules such as `dot="p-4 md:p-8"`. Without the provider
the outer div uses static inline Dot. Explicit style overrides overlapping
Dot values. Load your stylesheet for external CSS or Tailwind classes.
The grid keeps its own responsive column rules, or uses the fixed
`columns` prop when supplied.

### Native content, scrolling and copying

Use the declared entries to build a native content flow. `Link`, `Action` and
`ScrollArea` are root exports; Table parts and CodeBlock come from
`@hua-labs/ui/data`. `Scrollbar` (lowercase b) is a separate container exported
by `@hua-labs/ui/advanced`. The internal `ScrollBar` (capital B) decorative
part has no public package import.
The [interactive source example](https://github.com/HUA-Labs/HUA-platform/blob/main/apps/hua-docs/tests/ui-browser/app/showcase/native-content/NativeContentExample.tsx)
and `/showcase/native-content` in the existing playground show these owners
in one flow. The example's code panel renders that same source through CodeBlock.

```tsx
"use client";
import { Action, Link, ScrollArea } from "@hua-labs/ui";
import { Scrollbar } from "@hua-labs/ui/advanced";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
  CodeBlock,
} from "@hua-labs/ui/data";
import "@hua-labs/ui/styles/codeblock.css";

export function NativeContentExample() {
  return (
    <section>
      <Link
        href="#record"
        onClick={(event) => {
          if (!window.confirm("Open record?")) event.preventDefault();
        }}
      >
        Open record
      </Link>
      <form onSubmit={(event) => event.preventDefault()}>
        <Action type="submit">Submit</Action>
      </form>
      <Table variant="striped">
        <TableCaption>Local records</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Name</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Draft</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Ready</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <ScrollArea
        className="outline-offset-4"
        dot="h-48 p-2"
        style={{ paddingLeft: 20 }}
        tabIndex={0}
        aria-label="Record notes"
      >
        <p>Put enough naturally flowing content here to overflow the height.</p>
      </ScrollArea>
      <Scrollbar
        className="outline-offset-4"
        dot="h-48 p-2"
        style={{ paddingLeft: 20 }}
        autoHide={false}
        tabIndex={0}
        aria-label="More notes"
      >
        <p>The advanced container has its own native scrollbar policy.</p>
      </Scrollbar>
      <CodeBlock
        code={"const ready = true;"}
        language="typescript"
        filename="record.ts"
        copySuccessMessage="Record code copied"
      />
    </section>
  );
}
```

Dot remains the default style path; the height token is application-owned
layout, not a repair to a control's default appearance. These components do not
need a second Tailwind implementation. Use public declarations for each prop;
Link's limited prop interface is not a promise to forward every anchor attribute
or ref. Link defaults to default/md; `external` selects a native new window with
noopener/noreferrer. Its onClick receives the actual React anchor event, so
preventDefault cancels navigation. Existing notification-only `() => ...`
callbacks remain valid. Code manually invoking a typed LinkProps.onClick must
now supply the event; no new Link prop or wrapper click policy is added.

Action keeps Button's native default non-submit button and href branch. Explicit
type="submit" opts into form submission; canceling the native click suppresses
that default. Disabled/loading anchors keep Button's activation boundary.
Action defaults actionType to primary and feedback metadata to ripple, while
particle/ripple/sound/haptic flags are false. Do not infer that the feedback
metadata alone enables an effect. This representative native flow is not
acceptance of every decorative effect, audio/haptic device or actionType design.
Explicit ripple/particle effects provide a relative-position fallback, and
ripple provides hidden overflow, through the existing Dot recipe before caller
dot/style and slotted-child styles. They do not overwrite the clicked element's
inline geometry. For example, `rippleEffect dot="absolute overflow-visible"`
keeps the caller's position and clipping choice during and after the ripple.
In unstyled mode these feedback defaults exist only while the corresponding
effect is enabled and motion is allowed; withdrawing the flags removes them.
The existing 600ms ripple and 500ms particle removal timers are unchanged.

ScrollArea defaults to vertical, hover and a 600ms hide delay. It uses native
scrolling with CSS scrollbar-width: hover shows on entry and hides after exit,
scroll shows while scroll events arrive and hides after the delay, auto leaves
native overflow-driven availability enabled, and always keeps it enabled.
Actual thumb appearance and OS overlays remain browser-owned. Mouse/scroll
callbacks compose with this visibility policy. Returning before a delayed hide
cancels that hide; changing type/delay and unmounting cancel the old timer.
The root `className`, inline `dot`, explicit `style`, and ref all target the
same scrollable div. Explicit style overrides overlapping Dot values. Load your
stylesheet for external Tailwind or CSS classes. Native wheel/keyboard scrolling
works while the thumb is hidden. The fixed-height region and its tabIndex/name
belong to the example. ScrollArea has no default SDUI entry, so it has no
component-specific V1 `style.tokens` path in the default registry.
Scrollbar defaults to both axes, `autoHide={true}`, `smooth={true}`, and
size `md`. Its `className` joins the instance's own scrollbar selector on
the scrollable div. The same div receives the ref, Dot, and explicit
style. Caller Dot overrides the default container styles, and explicit
style overrides overlapping Dot values. Load your stylesheet for external
Tailwind or CSS classes. Native scrollbar appearance follows the browser's
CSS support. Scrollbar has no default SDUI entry or component-specific
V1 `style.tokens` path.

Table defaults to default/md. Use TableHead scope and native caption/cell
semantics; Table preserves native table roles.
Striped colors even tbody rows in native DOM order and emits its scoped React19
stylesheet for SSR as well as client updates. Explicit row dot/style backgrounds
win over that CSS. The host must permit the existing inline stylesheet resource
pattern; no strict-CSP nonce or ShadowRoot guarantee is introduced.

CodeBlock is available from `@hua-labs/ui/data`. Its outer div around the
header and code body receives `className`, `dot`, and explicit `style`.
Explicit style overrides overlapping Dot values. Load your stylesheet for
external classes and the exported `styles/codeblock.css` for highlighting.

Use `InlineCode` from `@hua-labs/ui/data` inside a paragraph. Its `className`,
`dot`, and inline `style` apply to the `<code>` element.

With `WebStylesProvider`, both hosts accept conditional Dot alongside app
classes. For example, `dot="p-4 md:p-8 hover:opacity-50"` changes padding
at the breakpoint and opacity on hover. Base Dot keeps its inline priority
and explicit `style` takes precedence. Without the provider, each host
keeps its existing inline Dot behavior. An inline shorthand such as the
CodeBlock surface border can still govern its longhand properties.

CodeBlock requires code. language is a display label, not a language-parser
selection. Defaults are dark theme, no line numbers and a copy button. Import
its exported syntax CSS. Dark keeps the existing palette; light uses the app's
semantic foreground/status tokens for highlighted text, matching its semantic
container. The per-CodeBlock theme scope avoids changing another code block's
palette. Clipboard writes require the browser's normal secure-context/permission
boundary. Only successful writes update copied state and invoke onCopy; a custom
copySuccessMessage supplies the copied button's accessible name and title.
The omitted message retains the existing Copied/Copied! name/title. Failure is
not reported as success. Changing `code` clears feedback for the previous code.
Each successful copy of the displayed code restarts the existing two-second
feedback period; replacement and unmount release its reset timer. An in-flight
clipboard write is not canceled: its original `onCopy` still follows success,
but an older completion does not mark newly displayed code as copied.
Browser copy here is not a registry install, clipboard
permission grant for another app or physical AT certification.

### Web interaction map selection

`useDotMap` takes a utility string, not an already resolved style map. It is
exported from root and `@hua-labs/ui/motion`; `Pressable` consumes the same Web
hook. Spread all returned handlers on the actual element, or forward the same
focus, mouse-down and key-down events when composing your own handlers:

```tsx
import { useDotMap } from "@hua-labs/ui";

function InteractionExample({ disabled = false }: { disabled?: boolean }) {
  const { style, handlers } = useDotMap(
    "opacity-100 bg-[#ffffff] focus:bg-[#112233] focus-visible:opacity-50",
    { disabled },
  );
  return (
    <button type="button" disabled={disabled} style={style} {...handlers}>
      Action
    </button>
  );
}
```

Selection order is base → hover → own focus → focus-visible. Focus-visible is
an additional layer when the browser matches `:focus-visible`; it does not
replace the entire focus layer or apply to every pointer focus. Key-down and
mouse-down handlers refresh that predicate while the element remains focused.
Bubbling focus from a descendant is not the element's own `:focus`. Existing
explicit no-argument focus/hover handler calls remain supported, but cannot
invent the browser's modality when no DOM target is available.

With `disabled: true`, only base and an optional disabled layer are selected,
even when the input has no disabled bucket. The hook does not itself set a
native disabled property or block activation; the caller owns that behavior.
`Pressable` forwards the actual events to the hook and retains its native-button
or guarded asChild activation and caller/child callback behavior.

The Web hook still does not track Dot's `active` or `focus-within` buckets;
those remain unresolved Web-hook coverage gaps rather than an all-state
promise. Selected layers share the physical padding/margin normalization described
below. Opaque padding/margin need the host attachment described next; other
shorthand families and full CSS cascade remain outside that contract. React Native has a
separate hook/host model; this example is Web-only.

### Physical spacing across Web renders

`useDotMap`, `mergeStyles` and Slot's parent/child style merge share a Web
spacing boundary. Finite numeric padding/margin and one-to-four scalar
px/rem/em/% values become `Top`/`Right`/`Bottom`/`Left` properties. Units are
preserved; this does not resolve CSS against a font, viewport or Dot config.
Margin also accepts scalar `auto` and negative values. Negative padding,
unsupported units/values and opaque expressions are not expanded.

```tsx
import { useDotMap, mergeStyles } from "@hua-labs/ui";

function SpacingExample({ expanded = false }: { expanded?: boolean }) {
  const { style, handlers } = useDotMap("pl-0 hover:p-8");
  return (
    <button
      type="button"
      style={mergeStyles(
        style,
        expanded ? { padding: "1rem 2rem" } : undefined,
      )}
      {...handlers}
    >
      Stable spacing
    </button>
  );
}
```

The same representation is emitted on SSR and used after hydration. It keeps
React from removing a shorthand while skipping an unchanged virtual side
property when a hover or explicit style layer is withdrawn. This also reaches
Box/Text/Pressable through their existing `mergeStyles` calls; Slot keeps the
child's later style authority and its existing ref/event lifetime.

Compatibility: supported shorthand keys in returned style objects are now
physical side keys, so consumers inspecting `.padding` or `.margin` must use
those side properties instead. Later declarations still win in source order;
a later whole padding/margin declaration owns all four sides. An explicit
`undefined` or empty-string shorthand clears all four sides, while omitting
that declaration leaves previous sources intact.

The same merger restores supported `gap` values when `rowGap` or `columnGap`
layers change, including Stack caller styles and Grid's `gapX`/`gapY`. With an
axis declaration present, a finite nonnegative number or one/two scalar
px/rem/em/%/`normal` values becomes `rowGap`/`columnGap` in CSS row/column order.
Later declarations and explicit clears retain their authority. Without an axis
declaration, the returned object keeps its original `gap` shorthand shape.
For example, removing `style={{ columnGap: 3 }}` from a Stack with `dot="gap-2"`
restores its 8px column gap; removing that Dot override restores `spacing`.
Opaque gap expressions pass through without parsing; their mixed shorthand/axis
restoration is not covered by this finite-value path or the padding/margin host
attachment below.

`var()`, `calc()` and other opaque values retain their original shorthand
value. A later opaque whole override replaces previous physical sides, but is
not parsed or validated. Other shorthand families, logical properties and full
CSS cascade/React-style-diff coverage remain separate gaps. `!important` strings are not converted to DOM
priority setters. No Dot token, breakpoint, dark, resolver or native-adapter
policy is reconstructed here.

### Explicit opaque inline host attachment

Web Box, Text, Pressable and Slot attach their final merged padding/margin to
the actual host. After a React commit, an opaque whole declaration is reapplied
before its final side overrides. This restores the whole family when a side
override is withdrawn, including input/environment changes before any event.
CSS expands a multi-value variable; the binding does not copy that variable to
four longhands, parse its value or read layout. Caller styles and Slot child
styles retain their existing later-declaration authority. A native Pressable
binds its button; asChild delegates to Slot. Slot attaches a direct native
child. A composed bound primitive owns its final host; a custom wrapper must
attach `useWebStyleRef` after computing its own final style. Slot leaves
unattached custom wrappers untouched rather than guessing that internal style.

Bare `useDotMap` and `mergeStyles` consumers opt in with the additive
`useWebStyleRef(style)` hook, exported from the Web root and `motion` entries:

```tsx
import type { CSSProperties } from "react";
import { useDotMap, useWebStyleRef } from "@hua-labs/ui";

function BoundOpaqueSpacing() {
  const { style, handlers } = useDotMap("p-[var(--spacing)] hover:pl-0");
  const ref = useWebStyleRef<HTMLButtonElement>(style);
  return (
    <div style={{ "--spacing": "10px 20px" } as CSSProperties}>
      <button type="button" ref={ref} style={style} {...handlers}>
        Explicit host attachment
      </button>
    </div>
  );
}
```

The pure merger remains usable without a hook. Attach its final result when
that result needs opaque restoration:

```tsx
import { mergeStyles, useWebStyleRef } from "@hua-labs/ui";

function BoundMergedSpacing({ active }: { active: boolean }) {
  const style = mergeStyles(
    { margin: "var(--spacing)" },
    active ? { marginLeft: 0 } : undefined,
  );
  const ref = useWebStyleRef<HTMLDivElement>(style);
  return (
    <div ref={ref} style={style}>
      Merged spacing
    </div>
  );
}
```

Pass the same final style to both the hook and host. Compose an existing caller
ref before the style ref with `composeRefs(callerRef, styleRef)` and memoize
that composition. The callback stays stable across style changes and supports
React 19 returned cleanup. Cleanup releases the attachment without clearing
styles. When composed components attach to the same host, the final host's
attachment owns its final merged values; an outer Slot does not reapply a
superseded parent style.

Compatibility: `useDotMap` still returns only its existing style and handlers;
`mergeStyles` and `mergeProps` stay pure with unchanged return shapes. Existing
bare style-object-only calls remain source-compatible but are **not**
automatically repaired. No ref or class is hidden in the handlers spread.
SSR emits the same initial style declarations; attachment restoration runs
after the client commit, not on the server. React development builds can still
warn about mixing shorthand/side declarations; the binding does not suppress
those warnings. Invalid CSS, general CSS grammar, other families, logical
properties and important-priority setters are not added by this hook.

### Opaque CSS variable spacing

When a CSS custom property supplies multiple padding values, keep its stateful
spacing in one CSS rule owner. The existing `classDot` path on Box/Text and a
native Pressable can use browser hover/active/focus-within rules without React
removing overlapping inline shorthand/side properties:

```tsx
import type { CSSProperties } from "react";
import { Box } from "@hua-labs/ui";

function OpaqueSpacingExample() {
  return (
    <div style={{ "--spacing": "10px 20px" } as CSSProperties}>
      <Box classDot="p-[var(--spacing)] hover:pl-0 md:pr-0 dark:pb-0">
        CSS owns this spacing
      </Box>
    </div>
  );
}
```

For SSR, the host must collect and include the rules in that response. The
existing request-scoped class collector can wrap a synchronous render:

```tsx
import { renderToString } from "react-dom/server";
import { dotRunInScopeAsync } from "@hua-labs/dot/class";

const { result: html, css } = await dotRunInScopeAsync(async () =>
  renderToString(<OpaqueSpacingExample />),
);
```

Place `css` in a response `<style data-dot-ssr>` before the rendered `html`, then
hydrate the same tree. Omitting those rules leaves the component's class bytes
without its product styles before JavaScript. Browser injection handles newly
requested class rules after hydration; it does not replace the host's SSR step.
Streaming/RSC integration and strict CSP are outside this example's evidence.

These are ordinary CSS selectors: host specificity and source order apply.
A later `.example { padding: ... }` can override a generated base class with
the same specificity; use an appropriately ordered or low-specificity reset
such as `:where(.example)` when it should supply defaults. Inline `dot`, `style`
or component defaults still win ordinary class rules. Leave that spacing family
out of inline styles when class rules own it; the native Pressable evidence
uses `unstyled` with no inline spacing.

This route preserves application-owned variable updates and browser CSS state.
It does not add `active`/`focus-within` tracking to `useDotMap`, repair that
unattached hook's opaque-base/side restoration, or certify arbitrary CSS grammar, every
component, atomic naming, physical touch or assistive technology. The inline
and class paths remain distinct public contracts.

### Content layout contracts (retained root entry)

Both `ActionToolbar` and `Prose` are also available from `@hua-labs/ui/layout`.
Load your stylesheet for external Tailwind or CSS classes.

```tsx
import { Panel, Section, ActionToolbar, Prose } from "@hua-labs/ui";
import "@hua-labs/ui/styles/prose.css";

<Section spacing="sm" header={{ title: "Records", decorator: false }}>
  <ActionToolbar
    dot="p-4 md:p-8 md:mt-8 hover:opacity-50"
    className="outline-offset-4"
    actions={[
      {
        label: "Refresh records",
        labelMobile: "Refresh",
        onClick: refresh,
        dot: "w-[240px]",
        wrapperDot: "w-[240px]",
        wrapperClassName: "outline-offset-4",
      },
    ]}
  />
  <Panel style="outline" interactive onMouseEnter={observeHover}>
    <Prose as="article" size="lg" className="outline-offset-4">
      <h2>Details</h2>
      <p>Dynamic content.</p>
    </Prose>
  </Panel>
</Section>;
```

`refresh` and `observeHover` are application callbacks, not exported package APIs.

`InfoCard` is available from `@hua-labs/ui`, `@hua-labs/ui/data`, and
`@hua-labs/ui/advanced`. The title and icon are required, and the tone defaults
to blue. The outer div receives `className`, `dot`, `style`, and `ref` with or
without `WebStylesProvider`. Dot overrides the recipe and explicit style wins
for overlapping properties.

```tsx
<InfoCard
  title="Status"
  icon="info"
  className="mt-6"
  dot="p-5"
  style={{ borderWidth: 4 }}
/>
```

Removing the four-pixel override restores the existing one-pixel border for
the current tone. An explicit caller `border` shorthand remains
authoritative, independently of radius. The component installs its local palette
variables after mount and follows the root `.dark` class; this is not a new
no-JavaScript palette or physical contrast/AT guarantee.

- `Section` renders a semantic section, optional visible header and a `Container`
  (`fullWidth` skips the container). Root spacing CSS is included in server markup;
  `spacing="sm"` is 48px vertically below 640px and 64px above. `unstyled` removes
  root defaults, not the header or nested container. Header text does not itself
  set the section's accessible name; supply native labeling where needed.
- `Panel` is a styled Card wrapper, **not a collapsible panel**. Its `style` prop
  selects a named visual preset rather than accepting a CSS object. `dot` is the
  final visual override. `interactive` enables visual scale/rotation/glow only;
  it does not add click/keyboard semantics. Mouse callbacks compose with that
  visual state. `glowIntensity` works alone or with `shadowOpacity` shadow.
  The forwarded ref identifies the inner Card, not the relative outer wrapper.
  `hoverEffect` currently has no behavior; `particleEffect`/`animationEffect`
  currently render empty decorative layers, not particle/animation engines.
  Interactive hover scale/rotation follows the browser's reduced-motion media
  preference after mount and on changes; glow remains with a shadow-only
  transition. Explicit `dot` transforms/transitions still take precedence.
  This uses the existing `useReducedMotion` hook (false during SSR), not a new
  provider policy. Effect presets such as `effect="animated"`, background video,
  and caller-authored motion remain application-owned; this is not a complete
  reduced-motion policy for those effects.
- `ActionToolbar` uses controlled `isSelectMode`/counts and callback intents; it
  does not own selected records or execute batch work. `loading` disables custom
  actions, not cancel/select-all controls. Below 640px only `labelMobile` (or the
  full-label fallback) is shown; above it only `label` is shown. The component
  ships this CSS in SSR, without requiring a host Tailwind scan. Native buttons
  preserve keyboard activation and do not submit surrounding forms by default.
  In both `actions` and `selectModeActions`, the current major treats item
  `className` as legacy Dot on the button and its surrounding div. Migrate
  `className: "w-[240px]"` to `dot: "w-[240px]"` on the button plus
  `wrapperDot: "w-[240px]"` on the div, as in the example. An explicit
  `dot` or `wrapperDot` replaces only that host's legacy input. Use an empty
  string or explicit `undefined` to clear it for that host. Each host keeps
  its component defaults. With `WebStylesProvider`, an eligible explicit
  `wrapperDot` emits CSS on the wrapper, including supported breakpoints and
  states. For example, combine `wrapperDot: "mt-4 md:mt-8 hover:opacity-50"`
  with `wrapperClassName: "outline-offset-4"` compiled by the app. Default flex
  sizing and minimum width stay inline unless the Dot input styles the
  corresponding property. Without the provider, the wrapper keeps its inline
  base styles and the app class.
  Breakpoint and hover tokens in `wrapperDot` are inactive in that fallback.
  Legacy item `className` still uses the inline Dot path on the wrapper.
  The next major is planned to treat item `className` as an ordinary class
  on the button.
  The toolbar's root `className` and ref target its container div. With
  `WebStylesProvider`, eligible root Dot variants style properties that the
  inline path leaves unset. For resolved padding lengths, conditional Dot can
  also update the inline padding, so `p-4 md:p-8` changes from 16px to 32px
  with the default scale. Normal app padding rules retain their existing
  priority below that inline value. The app class can still set the outline
  offset independently. Explicit `style` retains priority and rollback keeps
  the inline fallback. For other properties, an inline value takes precedence
  over a generated variant rule.
  Without the provider, the root uses its inline base styles and the app
  class. For example,
  `<ActionToolbar style={{ borderWidth: 4 }} />` uses a four-pixel root border;
  removing that override restores the existing one-pixel semantic border.
  Explicit caller `border` shorthand remains authoritative and radius is
  independent. The forwarded ref/native attributes still target the root div.
- `Prose` requires the exported `styles/prose.css` and the application's semantic
  color variables. It styles supplied HTML, **does not parse or sanitize Markdown**,
  and does not load a font. `as`/ref preserve the chosen semantic element;
  `size` changes typography through data attributes. The same semantic
  element receives the caller's `className` alongside `hua-prose`, plus
  `dot` and explicit `style` in that order. Theme colors follow the
  application's CSS variables. For example, `dot="p-4 md:p-8 opacity-80 hover:opacity-50"`
  on an article follows the viewport with or without the provider. With
  `WebStylesProvider` and `styles/web.css`, hover changes opacity to 0.5.
  The inline fallback keeps opacity at 0.8 and observes the viewport and
  the root `.dark` class. Normal app classes can style other properties,
  while an explicit `style={{ paddingLeft: 11 }}` wins over the Dot padding.

### Avatar image and fallback ownership

```tsx
import { Avatar, AvatarImage, AvatarFallback } from "@hua-labs/ui";

<Avatar src="/profile.png" alt="Ada Example" fallbackText="AE" size="lg" />;
<Avatar src="/decorative.png" alt="" />;
```

`Avatar` owns its image failure state per selected `src`. A failed URL shows
fallback content; changing the URL starts a new selection, including returning
to a previously failed URL. It does not automatically retry the same unchanged
URL. The DOM image's completed failure is also recognized when hydration attaches
after its error event. Server HTML can still contain the original image before
client attachment; the server does not fetch or validate it.

Fallback priority is non-empty `fallbackText`, children, the first uppercase
character of `alt`, then `U`. Children are fallback content, not an unconditional
image overlay. `alt=""` stays decorative on the image; omitting alt preserves the
legacy `avatar` default. Image alt does not automatically name a fallback wrapper:
use native outer labeling when the full identity must remain available without
the image. No live-region announcements or full assistive-technology behavior
are implied by the default initials.

Sizes sm/md/lg are 32/40/48px. The class, Dot, explicit style, and ref
target the outer div for `Avatar`, the native img for `AvatarImage`, and
the standalone div for `AvatarFallback`. Web classes follow the normal
cascade in either WebStylesProvider mode. Explicit style overrides
Dot on the same element. For `AvatarImage` and `AvatarFallback`,
`dot="p-1 md:p-2"` uses responsive padding with `WebStylesProvider` and
`@hua-labs/ui/styles/web.css`. With a conditional Dot, the part defaults and
caller Dot use the package CSS layers, and explicit style stays inline.
Base-only calls and calls without the provider keep their inline styles.

`AvatarImage` and `AvatarFallback` are standalone public elements with
native props and refs. The caller owns any failure handling when using
them directly. Fallback colors consume semantic primary and
primary-foreground variables from the application's theme.

### Form Export (`@hua-labs/ui/form`)

```tsx
import {
  Form,
  FormField,
  FormGroup,
  FormControl,
  Select,
  DatePicker,
  Upload,
  Autocomplete,
} from "@hua-labs/ui/form";
```

Components:

- `Form` - Native form with a submit callback
- `FormField` - Field wrapper with error and required support
- `FormGroup` - Stack or row of fields
- `FormControl` - Form field wrapper
- `Select` - Dropdown select
- `Checkbox` - Checkbox input
- `Radio` - Radio input
- `Textarea` - Multiline text input
- `Slider` - Range slider
- `DatePicker` - Date picker
- `Upload` - File upload
- `Autocomplete` - Autocomplete input
- `ColorPicker` - Color picker

#### Form structure styling

`className`, `dot`, and `style` apply to the native form for `Form` and to
the outer div for `FormField` and `FormGroup`. The Web class follows the
normal cascade. Explicit style overrides inline Dot on the same element
with or without WebStylesProvider. Apply any field-specific class to the
field itself.

`Form` prevents the default submit navigation and calls `onSubmit`.
`FormField` links an error to supported direct field children, preserving
existing descriptions. It also forwards its required state to those fields.
These three components have no default SDUI registration.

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

#### DatePicker and Autocomplete wrapper styling

Both components apply `className`, `dot`, and `style` to their outer div.
The Web class follows the normal cascade, and explicit style overrides inline
Dot with or without WebStylesProvider. DatePicker's trigger and calendar,
and Autocomplete's input and list, keep their own styles. DatePicker's
`triggerId` and Autocomplete's `inputId` identify the respective controls.
Neither component has a default SDUI registration.

#### Autocomplete selection in forms

`Autocomplete` from `@hua-labs/ui/form` uses a selected option's `value` and
`onChange(value, option)`; its input displays that option's label. Keep the
selected value in application state when including it in a form submission.
The forwarded ref and ordinary HTML props target the wrapper div; there is no
native form-field `name` serialization contract on that wrapper.

A primary mouse press on an option retains input focus until click, so input
blur cannot remove the option before selection. Selection belongs to click:
pressing and releasing elsewhere does not commit a value. A controlled caller
can refuse the requested value; the existing selected label is restored through
the normal blur path. Keyboard Arrow/Enter selection, clear handling and the
Modal/Drawer focus owner retain their existing contracts. This behavior does not
establish a complete combobox accessibility, async-search, touch or nested-widget
Escape contract.

#### Autocomplete input and list identity

An open Autocomplete list, including an empty result list, joins the existing
shared overlay dismissal owner. Escape closes only the top list and preserves
its existing input-blur behavior; a subsequent Escape can dismiss the parent
Modal. The wrapper's caller `onKeyDown` runs before shared dismissal, so
`preventDefault()` or `stopPropagation()` can retain the list and input focus.
This does not add a focus trap or automatic input-focus restoration to the list.

The clear action uses `Icon name="close"` through IconProvider (Phosphor `X`
regular by default). Its button centers the icon with flex layout at all three
input sizes; custom providers keep their existing authority. The playground's
Autocomplete identity page includes a separate sm/md/lg comparison in the form
and Modal. Modal's own close control is a separate inline SVG, not this icon.
The existing 4px floating-list gap is unchanged.

`id` and the forwarded `ref` keep targeting the wrapper div. Use the additive
`inputId` with a native label's `htmlFor`, and `inputRef` when a caller needs the
actual input (including object refs and React19 callback cleanup). Omitting
`inputId` generates a hydration-stable input ID. Each instance separately owns
its listbox and option IDs; while open, the input's `aria-controls` targets that
list, and `aria-activedescendant` targets its highlighted option. The input now
exposes `role="combobox"`; callers querying the former implicit textbox role
should query combobox instead. Closed/unmounted lists are not referenced.
Caller-supplied IDs must be unique. Separate React roots need their usual matching
SSR/client `identifierPrefix`; this change does not coordinate independent roots.

```tsx
import { useId, useRef, useState } from "react";
import { Autocomplete } from "@hua-labs/ui/form";

export function ProjectField() {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [project, setProject] = useState("");
  return (
    <>
      <label htmlFor={id}>Project</label>
      <Autocomplete
        inputId={id}
        inputRef={input}
        options={[{ value: "docs", label: "Documentation" }]}
        value={project}
        onChange={setProject}
      />
      <input type="hidden" name="project" value={project} />
    </>
  );
}
```

Selection remains caller-owned: the hidden field serializes the chosen value,
not the editable query label. No native `name`, required validation or automatic
form-reset contract is added to Autocomplete. Wrapper event bubbling, mouse click
selection and search lifetime remain unchanged. The existing playground route
`/showcase/autocomplete-identity` renders two labeled fields both in an ordinary
form and in a Modal, including native submit and trigger-focus return. Its code
panel reads the rendered TSX. These representative interactions do not establish
full combobox/APG, every nested-overlay combination, IME, touch or physical
assistive-technology support.

#### Autocomplete asynchronous search lifetime

`onSearch(query)` supplies an option array or a Promise of one, replacing local
filtering. Each committed search effect owns its result and internal loading
state. A newer query, provider/options change or unmount releases that ownership;
an older completion cannot replace the current list or release a newer request's
loader. This ignores obsolete completions rather than aborting provider work.

Removing `onSearch` releases internal loading and restores `options` with the
existing `filterable` behavior. Synchronous result arrays still apply directly,
and explicit `loading` remains caller-owned. Existing options stay displayed
while a search is pending. A current Promise rejection settles to an empty list
and the existing `emptyText`, without changing the selected value; obsolete
rejections are consumed without changing the current view. Application-specific
error presentation belongs to the provider/consumer rather than a new error prop.

#### Select native field naming

`Select` forwards the caller's `aria-label` without generating a localized
fallback. A native associated/wrapping label or `FormControl label` therefore
names the field when no ARIA name is supplied, whether or not `placeholder` is
present. Explicit `aria-label` and `aria-labelledby` keep native ARIA precedence;
use them when an external visible label is unavailable.

Compatibility: an unlabeled Select no longer receives the former automatic
Korean name (meaning “Select”). Supply a meaningful label or ARIA name; the placeholder option is
not a field label. Native value/change, required validation, FormData and reset
ownership remain unchanged. Physical assistive-technology acceptance is separate.

#### Mixing Dot and app classes on Select

```tsx
import { Select, SelectOption } from "@hua-labs/ui/form";

<Select dot="p-4 md:mt-8" className="pl-[7px]" aria-label="Category">
  <SelectOption value="all">All</SelectOption>
</Select>;
```

Both props apply to the native select. In the current major, Dot's normal
inline padding keeps the left side at 16px with default tokens, even with an
app-compiled Tailwind `pl-[7px]` class. With `WebStylesProvider`, the package
stylesheet and the recommended CSS layer order, the independent margin-top
changes from 0 to 32px at the `md` breakpoint. Responsive CSS can supply
host properties without inline declarations. This mixed path emits no child
selectors for options. Without the provider, the inline fallback keeps the
16px padding and leaves the responsive margin unset.

An explicit `style={{ paddingLeft: 11 }}` yields 11px. A
`revert-layer` declaration stays on the select and keeps the existing inline
rollback path, where the browser resolves the result from the stylesheet.

The next-major contract changes the CSS-eligible Provider path: with app
utilities ordered after `hua-ui`, this same class is intended to yield 7px
while the responsive margin still applies. That cascade change is a separate
migration.

#### Select indicator provider and size

`Select` remains a native select. Its decorative `chevronDown` uses the existing
`IconProvider` provider/weight/color contract. `indicatorSize={24}` selects a
24px square; omitted size stays 16px even when the provider default is 24px.
Larger indicators reserve additional trailing text padding. Explicit `dot` or
`style` padding overrides remain the caller's responsibility. The indicator is
hidden from accessibility navigation and cannot intercept pointer input.
Native options, keyboard selection, refs, disabled and focus/change callbacks
keep their existing contracts.

```tsx
import { IconProvider, Select, ScrollToTop } from "@hua-labs/ui";

<IconProvider set="phosphor" size={24}>
  <Select aria-label="Category" indicatorSize={24} defaultValue="all">
    <option value="all">All categories</option>
    <option value="saved">Saved</option>
  </Select>
  <ScrollToTop iconSize={32} size="lg" />
</IconProvider>;
```

These web props do not add Figma recipe variants or expand the BIT planner's
supported component/property set.

#### ColorPicker HSL plane and keyboard equivalents

ColorPicker applies `className`, `dot`, and `style` to its outer div.
Explicit style overrides inline Dot with or without WebStylesProvider.
Use the controlled `value` and `onChange` when a form needs the selected
color. The default SDUI registry has no ColorPicker entry.

The Custom view's horizontal axis is saturation (0–100%) and its vertical
axis is lightness (100% at the top, 0% at the bottom), not HSV value. At any
hue the top is white, bottom black, middle-left gray and middle-right the
fully saturated hue. The cursor and selected HEX use those same HSL axes.
The visual plane is hidden from accessibility navigation; named native
Saturation and Lightness range inputs provide the equivalent one-axis
keyboard controls with percentage value text. Hue retains its own range.

```tsx
import { useState } from "react";
import { ColorPicker } from "@hua-labs/ui/form";

function AccentColor() {
  const [accent, setAccent] = useState("#ff0000");
  return (
    <fieldset>
      <legend>Accent color</legend>
      <ColorPicker value={accent} onChange={setAccent} />
    </fieldset>
  );
}
```

Primary mouse, touch and pen pointer gestures use element-owned capture;
dragging outside clamps to the nearest endpoint. Release, cancel, capture
loss or disabling ends the gesture. The plane uses `touch-action: none` so
touch dragging there selects color instead of scrolling; page scrolling
outside the plane is unchanged. Native range Arrow/Home/End behavior offers
keyboard selection without a custom two-axis ARIA slider. Disabled blocks
the plane and range inputs. No new public props, alpha/color-space API or
global pointer listeners are introduced. Packed desktop pointer/keyboard and
Chromium touch-emulation evidence is distinct from physical touch/pen or
screen-reader-device acceptance.

#### Upload visual slots and unstyled mode

`Upload` is a controlled file selector/list, not a network uploader.
`onChange(File[])` proposes newly selected files; the consumer owns the
`UploadedFile[]` list, upload progress/status, server validation and transport.
The named drop zone is keyboard reachable: Enter or Space opens its hidden
native file picker. Disabled blocks picker/drop/change and remove actions.
The input resets after selection so the next explicit selection can propose
the same file; this is not deduplication or an automatic retry.

Picker and drop share metadata checks. `multiple={false}` selects only the
first candidate of a drop; `maxFiles` rejects the whole candidate batch when
existing list plus candidates exceed the cap. `accept` checks comma-separated,
case-insensitive filename extensions, MIME types or MIME wildcards, and
`maxSize` checks bytes. Invalid type/size candidates trigger the existing
alert and are filtered; other candidates may still be proposed. Zero limits
are meaningful. These browser metadata checks are not trusted file-content or
security validation; retain server-side checks. Duplicate files are not
automatically removed.

Uploading progress is a named progressbar; visual width, label and ARIA use
the same 0–100 value (non-finite values become zero). Completion/error status
remains caller-supplied, not evidence of delivery. Existing private
`--upload-*` overrides are retained with public semantic color fallbacks;
provide the documented semantic theme. Physical OS drag and assistive
technology behavior are not certified by the browser test harness.

Upload applies the root `className`, `dot`, and `style` to the outer div
(`data-slot="root"`). Root style overrides inline Dot with or without
WebStylesProvider. Use `slotProps.dropzone.className` for the interactive
drop zone. The hidden file input has no styling slot. The default SDUI
registry has no Upload entry.

Upload provides `unstyled` and visual `slotProps` for
`dropzone`, `content`, `icon`, `primaryText`, `hintText`, `fileList`, `file`,
`fileIcon`, `fileContent`, `fileName`, `fileMeta`, `fileSize`, `progressTrack`,
`progressIndicator`, `progressLabel`, `status`, and `remove`. Each slot accepts
only `{ dot, className, style }`.

```tsx
import { Upload, type UploadedFile } from "@hua-labs/ui/form";

function BrandedUpload({ files }: { files: UploadedFile[] }) {
  return (
    <Upload
      files={files}
      unstyled
      slotProps={{
        dropzone: {
          className: "app-upload-dropzone",
          dot: "p-6 rounded-lg",
          style: { border: "1px dashed var(--app-border)" },
        },
        file: { className: "app-upload-file" },
        progressIndicator: {
          style: { backgroundColor: "var(--app-accent)" },
        },
        remove: { className: "app-upload-remove" },
      }}
    />
  );
}
```

Visual values merge as library default, library visual state, slot `dot`, then
slot `style`. Protected structure and runtime values compose last. They include
drop-zone positioning and motion, structural layout, progress-track clipping,
and the current progress-indicator width and motion. A visual drag, error, or
remove-hover state therefore cannot silently replace a consumer Dot/style
value, while current progress geometry remains truthful.

`unstyled` removes library palette, border, radius, spacing, typography,
cursor/opacity, hover, error, and status decoration. It preserves the hidden
native file input, its ref and attributes, validation, click and drag/drop
handlers, disabled/remove behavior, Icon identity, consumer-owned file/status/
progress values, DOM structure, and motion. Slot props cannot supply children,
refs, event handlers, native-input props, or progress geometry.

All rendered visual slots expose `data-slot`. The drop zone exposes truthful
`data-state="idle|dragging|disabled"`; file rows expose their present
`pending|uploading|success|error` value and omit the attribute when no status is
present; status slots expose `success|error`. These hooks do not alter CSS
cascade precedence. In styled mode, inline declarations outrank ordinary class
CSS, so use slot `dot`/`style`, or pair `className` with `unstyled`, to replace
those visuals. Responsive and pseudo-state Dot strings are not introduced by
this API.

### Overlay Export (`@hua-labs/ui/overlay`)

```tsx
import {
  Modal,
  Drawer,
  Popover,
  Dropdown,
  BottomSheet,
} from "@hua-labs/ui/overlay";
```

Components:

- `Modal` - Modal dialog with initial focus, focus containment/return, Escape handling, body scroll ownership, and background isolation
- `Drawer` - Directional dialog with modal behavior by default and an explicit truthful `modal={false}` non-modal mode
- `Popover` - Named non-modal dialog with actual-trigger ARIA, initial focus, Escape/return and outside-click dismissal
- `Dropdown` - Dropdown menu

#### Dropdown trigger and menu ownership

Import Dropdown and its Item, Label, Separator, Menu, and Group parts from
`@hua-labs/ui/overlay`. Each part's `className`, `dot`, `style`, and
ref target its own DOM host. Dropdown targets the outer trigger wrapper div,
DropdownItem targets its button, and the other parts target their own divs.
For styles on the positioned portal panel, use Dropdown's `portalStyle`.
`DropdownMenu` wraps the content inside that panel.

```tsx
import { Dropdown, DropdownItem, DropdownMenu } from "@hua-labs/ui/overlay";

<Dropdown trigger={<button type="button">Record actions</button>}>
  <DropdownMenu>
    <DropdownItem onClick={() => console.log("Inspect selected record")}>
      Inspect
    </DropdownItem>
    <DropdownItem disabled>Unavailable action</DropdownItem>
  </DropdownMenu>
</Dropdown>;
```

A single element trigger receives Floating UI's reference, menu ARIA and
interaction props directly; its own ref and click/key callbacks are composed.
Custom trigger components must forward those props and the ref to their actual
interactive element. Cancelling a trigger click/key event prevents the internal
interaction. Plain text keeps a focusable wrapper fallback; grouped interactive
children/fragments are not a substitute for one accessible trigger.

DropdownItem uses native `type="button"` unless explicitly overridden. Within a
Dropdown it registers as a menuitem with the existing Floating UI list/focus
owner: Arrow keys, Home/End, typeahead, disabled-item skipping and Escape/Tab
departure. Pointer opening follows Floating UI's input-modality policy; keyboard
opening focuses an enabled item. Standalone DropdownItem remains a button rather
than claiming a menu parent. Focus/blur/hover callbacks run once alongside internal
visual state; explicit dot/style overrides retain precedence.

Dropdown joins the shared Escape stack after its portaled menu mounts. Item and
outer React keyboard handlers run before dismissal; `preventDefault()` keeps the
menu open, and stopping propagation before the document listener also opts out.
An uncancelled Escape proposes closing only the top menu. Floating UI continues
to own menu navigation, pointer dismissal and focus return; the shared owner does
not move initial focus or restore it a second time. A controlled close refusal
keeps the menu and its current focus. A menu nested in Modal/Drawer remains in
that parent's focus/isolation scope until it closes.

`open` is controlled when supplied, and `onOpenChange` only proposes a value. A
rejected proposal does not open the menu. Disabled prevents an open proposal.
An item callback does not automatically close the menu: consumers needing that
behavior accept `open={false}` in their callback. Nested submenu navigation,
arbitrary embedded form widgets, grouped triggers and physical assistive
technology are outside this representative menu contract; no blanket conformance
or action-completion guarantee follows from rendering a menuitem.

- `BottomSheet` - Bottom sheet (mobile-first)

#### BottomSheet scroll and dismissal ownership

```tsx
import { useState } from "react";
import {
  BottomSheet,
  BottomSheetHeader,
  BottomSheetContent,
} from "@hua-labs/ui/overlay";

function DetailsSheet() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Details</button>
      <BottomSheet
        isOpen={open}
        onClose={() => setOpen(false)}
        aria-label="Record details"
        closeOnEscape={false}
      >
        <BottomSheetHeader
          dot="px-4 md:px-8"
          className="outline-offset-4"
          onClose={() => setOpen(false)}
        >
          Record details
        </BottomSheetHeader>
        <BottomSheetContent dot="pb-4 md:pb-8" className="outline-offset-4">
          Selected record content
        </BottomSheetContent>
      </BottomSheet>
    </>
  );
}
```

The public `className`, `dot`, and `style` props style the dialog panel.
Caller Dot resolves breakpoint utilities inline with or without
`WebStylesProvider`. It takes precedence over ordinary app classes, and
explicit `style` takes precedence over caller Dot.

The existing controlled props are `isOpen` and `onClose`, not `open` and
`onOpenChange`. A close request does not change the selected value by itself.
`closeOnEscape` only controls Escape dismissal, not body scrolling. Every open
sheet owns a shared body-scroll lock; closed mounts do not change host styles.
The final sheet/modal owner restores the original inline overflow and right
padding, including unmount and either overlapping-close order. Lock ownership
ends when `isOpen` becomes false, independently of the 300ms exit rendering.
With `closable` omitted, the header button uses its own `onClose` or the sheet's
callback and respects `showCloseButton`. When the sheet has an `onClose`
callback, `closable={true}` shows the sheet's own close button. The two parts
apply `dot`, opaque Web `className`, explicit `style`, and their forwarded
refs to their respective `div`s. The content div owns vertical scrolling.
With `WebStylesProvider` and `@hua-labs/ui/styles/web.css`, eligible Dot
breakpoint and state rules apply to the same div as the app's compiled
classes. Without the provider, the default styles and base Dot utilities
use the inline fallback. When `dot` is omitted, the parts retain their inline
defaults. Explicit `style` overrides overlapping normal defaults and Dot
declarations in both modes.

Scroll locking is not modal accessibility: provide `aria-label` or
`aria-labelledby`; BottomSheet does not isolate the background, contain/restore
focus, or claim `aria-modal`. Header close and backdrop/Escape policies remain
separate. Touch snapping and physical-device/assistive-technology behavior need
their own evidence; the scroll-owner checks do not certify those interactions.

- `ConfirmModal` - Confirmation dialog

#### Popover trigger and focus ownership

```tsx
import { Popover } from "@hua-labs/ui/overlay";

<Popover
  trigger={<button type="button">Details</button>}
  contentLabel="Detail options"
  align="start"
>
  <label>
    Filter <input />
  </label>
  <button type="button">Action</button>
</Popover>;
```

Use one trigger that forwards its props/ref to the actual DOM activator. A native
button or HUA Button works without an extra nested button; consumer native
behavior (including form type and link navigation) is preserved. Set
`type="button"` when a trigger should not submit its enclosing form. Plain text
and the presentational PopoverTrigger fallback receive button role/tab stop and
Enter/Space activation. Fragments/arrays containing multiple interactive controls
are not a supported single accessible activator; custom components that discard
props/ref cannot receive the library's relationships or returned focus.

- `aria-expanded`, `aria-controls` and `aria-haspopup="dialog"` belong on the
  activator, not its layout wrapper. IDs are stable through SSR/hydration.
  The panel is a non-modal `dialog` (no aria-modal, scroll lock or focus trap).
  Its default name comes from the trigger; `contentLabel`, `contentLabelledBy`
  and `contentDescribedBy` provide explicit panel naming/description. Root
  `aria-*` props still belong to the outer wrapper, not the panel.
- Opening moves focus to `initialFocusRef`, the first focusable child, or the
  panel itself. Tab is not trapped. Escape closes only the top shared overlay
  and returns focus to its trigger; `closeOnEscape={false}` disables this
  dismissal. Pointer/click dismissal outside preserves the outside focus target.
  Outside dismissal now happens on click, not the old mousedown boundary.
- Native trigger click callbacks run first; preventDefault cancels opening.
  A controlled `open` value changes only when the parent updates it. Refused
  close requests do not return focus or pretend the dialog closed. `disabled`
  blocks opening, but a panel already open can still be dismissed. It is not a
  blanket suppression of arbitrary side effects in caller-owned trigger code.
- With `WebStylesProvider` and `@hua-labs/ui/styles/web.css`, wrapper `dot`
  and panel `contentDot` use CSS classes, including responsive utilities such
  as `contentDot="p-3 md:p-5"`. The wrapper accepts ordinary DOM `className`.
  Explicit `style` and `contentStyle` still override their respective Dot
  styles. Without the provider, the component retains its inline styling path.
  The panel stays under the trigger wrapper; consumers own clipping and any
  measured placement passed through `contentStyle`.

PopoverTrigger and PopoverContent exported alone are presentational wrappers,
not a separate context-driven compound controller. This behavior is verified
through the packed overlay entry and existing DatePicker/Modal consumers;
physical screen-reader/device and every custom trigger implementation remain
separate acceptance boundaries.

#### Nested overlay dismissal and caller events

Modal, Drawer and Popover share the dismissal stack. Dropdown also joins for
Escape while retaining Floating UI's pointer-dismissal policy. Escape and outside click
remember the top registered layer when the event enters the document. A nested
Popover therefore receives an outside click on its Modal/Drawer backdrop; that
same click does not also close the outer surface. An event that removed its
original top layer is not reassigned to a remaining parent.

Caller keyboard/click handlers run before shared dismissal. Use
`event.preventDefault()` to cancel that event's dismissal, for example when an
input uses Escape to cancel its own edit. Stopping propagation before the
document bubble listener also prevents shared dismissal. Do not rely on Escape
being swallowed before your input handler runs. Tab containment retains its
existing behavior.

`closeOnEscape={false}` on the top layer does not pass Escape through to close
an outer layer. Controlled close callbacks remain requests: keeping `open` true
keeps the panel and its focus. Escape returns focus only to a connected return
target; outside click preserves the clicked target. Removing a trigger does not
create a replacement focus target or a new focus policy.

These rules cover registered shared overlays and ordinary light-DOM event
delivery. A native select popup remains browser-owned; opening it does not add
a shared overlay entry. Custom document listeners, Shadow DOM, iframe focus and
physical assistive technology are not certified by this contract.

#### Modal surface and root ownership

`Modal` from `@hua-labs/ui/overlay` renders a body portal after client mount;
it does not render an open dialog during SSR. Put theme variables on `:root`,
`body`, or the Modal fullscreen root, not only an app subtree outside the portal.
No private stylesheet or CSS reset is required for the panel surface:

- Background: `--modal-bg` → `--color-card` → white.
- Border: `--modal-border` → `--color-border` → `#bac6ca`, with an explicit
  1px solid border independent of browser reset rules.
- Text: `--color-card-foreground` → `--color-foreground` → `#0a161a`.

Custom `--modal-*` values still win over semantic values. A bare `.dark` class
without dark tokens does not create a theme. Header/control colors continue to
consume the documented semantic theme; the last-resort panel values are not a
complete unthemed-component or contrast certification.

`className`, `dot`, and `style` apply to the **fullscreen root**, with
explicit `style` last. Use `size`, `rounded`, and `shadow` for the panel's
presets, `slotProps.panel` for a panel class, Dot or explicit style, and
`backdropDot` for backdrop styling. The forwarded ref points to the dialog
panel. With `WebStylesProvider`, each host supports its own responsive and
state Dot tokens alongside its own app-compiled Tailwind class. Caller base Dot
keeps its inline precedence, and explicit `style` overrides conditional Dot.
Conditional tokens can update the panel border preset on all sides
(`dark:border-red-500`) or on a specific side
(`dark:border-t-red-500 md:border-t-4`). A literal base Dot border
can supply the fallback for the other sides. Opaque base Dot shorthands,
such as `var()`, keep their existing inline behavior.
Without the provider, each host uses its existing inline Dot behavior.

```tsx
<Modal
  isOpen={open}
  onClose={close}
  className="outline-offset-4"
  dot="p-4 md:p-8"
  slotProps={{ panel: { className: "mt-6", dot: "p-2 md:p-6 hover:opacity-50 dark:border-red-500" } }}
>
  <p>Dialog content</p>
</Modal>
```

Use `slotProps.positioner` for the flex container that positions the dialog,
and `slotProps.content` for the Box that holds its children. Each slot accepts
app classes and its own base and responsive Dot values. With
`WebStylesProvider`, a slot such as `{ dot: "p-4 md:p-8" }` responds to the
breakpoint on that host. Explicit slot `style` takes precedence; without
the provider, the original inline Dot remains in use.

#### ConfirmModal preset ownership

```tsx
import { useState } from "react";
import { ConfirmModal } from "@hua-labs/ui/overlay";

function RemovePreview() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Review removal
      </button>
      <ConfirmModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
        title="Remove selected item"
        message="This example closes the preview; it does not delete data."
        className="mt-6"
        dot="p-4 md:p-8"
        style={{ paddingLeft: 24 }}
        showInput
        inputLabel="Type REMOVE"
        inputValue={confirmation}
        onInputChange={setConfirmation}
        requiredInputValue="REMOVE"
      />
    </>
  );
}
```

The preset reuses Modal's dialog/focus/isolation owner. Its visible title is
the dialog name; message plus an optional warning form its description. IDs
are instance-local and hydration-stable, including the optional input/label.
`className`, `dot`, and `style` target the inner confirmation content. Caller
Dot resolves breakpoint utilities inline with or without `WebStylesProvider`,
so it takes precedence over ordinary app classes. Explicit `style` takes
precedence over caller Dot. The forwarded ref points to the dialog panel
around the inner Box.
An empty title falls back to `confirmButtonText || confirmText`; missing/empty
`inputLabel` uses the built-in Korean confirmation-input fallback. Supply localized
title, message, labels and button text explicitly for application language.

State stays controlled: `onConfirm` is a callback, not a deletion, automatic
close or Promise/async owner. `requiredInputValue` uses exact case-sensitive
equality when nonempty and `showInput` is enabled. Without `onInputChange`, the
provided input value cannot be edited. `disabled` blocks confirmation only;
`loading` blocks confirmation and cancel buttons and marks content busy. Escape
and backdrop still request `onClose` during loading; a caller that must retain
pending work should refuse that request. The input is not implicitly disabled.
`showCancel={false}` hides that button, not the overlay's dismissal behavior.
`dot` and `style` apply to the inner content; `size` selects Modal's width.

Packed browser naming/ref/duplicate-instance/keyboard/input and loading semantics
are verified separately from physical assistive technology. The current custom
spinner still references global `spin` keyframes; the minimal packed recommended
theme consumer observed no spinner animation. That visual loading-owner gap is
recorded for the loading family, not declared fixed by `aria-busy`.

### Data Export (`@hua-labs/ui/data`)

```tsx
import { Table, CodeBlock } from "@hua-labs/ui/data";
```

Components:

- `Table` - Data table
- `CodeBlock` - Syntax-highlighted code block

### Interactive Export (`@hua-labs/ui/interactive`)

```tsx
import { Accordion, Tabs, Menu, Command } from "@hua-labs/ui/interactive";
```

Components:

- `Accordion` - Collapsible accordion
- `Tabs` - Tab navigation
- `Menu` - Menu component
- `ContextMenu` - Context menu
- `Command` - Command palette

#### Menu actions and context-menu ownership

Import Menu, MenuItem, MenuLabel, MenuSeparator, MenuHorizontal, MenuVertical,
and MenuCompact from `@hua-labs/ui/interactive`. Their `className`, `dot`,
`style`, and refs apply to the root div for Menu and its variants, the item
button, and the label or separator div. Apply button styling to MenuItem
directly.

For Menu and Dropdown, Dot resolves inline, and explicit `style` overrides
overlapping Dot values. Load the stylesheet for any external Tailwind or CSS
classes. These Menu and Dropdown exports have no default SDUI registration.

`Menu` is a layout for native action buttons, not an ARIA menu or a roving
keyboard composite. Use ordinary Tab/Enter/Space navigation. `MenuItem` and
`ContextMenuItem` default to `type="button"`; opt into form submission explicitly.

```tsx
import {
  ContextMenu,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
} from "@hua-labs/ui/interactive";

<ContextMenu
  aria-label="File actions"
  className="outline-offset-4"
  dot="p-2"
  style={{ paddingLeft: 20 }}
  trigger={<button type="button">File target</button>}
  placement="bottom"
  align="start"
  offset={16}
>
  <ContextMenuLabel>File actions</ContextMenuLabel>
  <ContextMenuGroup>
    <ContextMenuItem onClick={() => console.log("Copy")}>Copy</ContextMenuItem>
    <ContextMenuItem disabled>Unavailable action</ContextMenuItem>
    <ContextMenuSeparator />
    <ContextMenuItem variant="destructive">Remove</ContextMenuItem>
  </ContextMenuGroup>
</ContextMenu>;
```

- Right-click uses the pointer position; Shift+F10, the ContextMenu key, or
  ArrowDown/ArrowUp uses the trigger. The single trigger preserves its ref and
  event callbacks; a custom component must forward those DOM props/ref.
  Opening is not attached to primary click or automatic hover. Trigger handlers
  run first and may cancel opening with `preventDefault()`. Disabled roots do
  not suppress the browser's native context menu.
- The popup uses the existing Floating UI owner: menu/menuitem semantics,
  Arrow/Home/End navigation, typeahead, and disabled/hidden item skipping across
  groups. Supply an accessible menu name. Nested submenus are not implemented.
- An enabled action runs its `onClick` and then requests close. Cancel with
  `preventDefault()` to keep it open. `open`/`onOpenChange` are controlled state,
  not a command receipt: a parent can refuse the close request. Escape, Tab and
  outside interaction dismiss through the same owner; this is non-modal and
  does not lock background scrolling. Focus returns to the trigger after Escape
  or action selection, while Tab may proceed to the next control.
- `placement`, `align` and pixel `offset` are consumed; viewport collision
  avoidance may flip/shift the requested position. Long labels wrap and the
  popup scrolls within the viewport. Touch long-press and physical assistive
  technology behavior have not been certified by the browser fixture.
- The popup is client-mounted in a **body portal**, including controlled-open
  usage; server rendering does not render the popup. Put theme variables on
  the document/body, not only on the trigger's ancestor. Existing private
  `--context-menu-*` variables take priority over public semantic popover,
  foreground, muted, destructive and border fallbacks.
- ContextMenu's `className`, `dot`, `style`, and ref target the outer trigger
  wrapper div. To style the trigger itself, pass props to the trigger element.
  For panel colors, use the theme variables described above. ContextMenuItem
  styles its button. ContextMenuLabel, ContextMenuSeparator, and
  ContextMenuGroup each style their own div inside the portal. All four parts
  forward the class and ref to that same element. Dot resolves inline and
  explicit style overrides overlapping Dot values. Load the stylesheet for
  external Tailwind or CSS classes. The semantic `hidden` attribute still
  hides an item. ContextMenu and these parts have no default SDUI registration.

#### Command palette ownership

`Command` and its `CommandDialog` alias are client-mounted modal palettes.
Import their parts from `@hua-labs/ui/interactive`.

`className`, `dot`, `style`, and the ref target the following elements:

- Command and CommandDialog target the wrapper div.
- CommandInput targets the native input and CommandItem targets the button.
- CommandList, CommandGroup, CommandSeparator, and CommandEmpty target
  their own divs.

These parts resolve Dot to inline styles in both WebStylesProvider modes.
Explicit style takes precedence over Dot, and Web classes follow the normal
cascade. Command's wrapper is separate from the portalled dialog and
listbox. The default SDUI registry has no Command entries.

```tsx
import { useState } from "react";
import {
  Command,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
  CommandEmpty,
} from "@hua-labs/ui/interactive";

function Actions() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const visible = ["Alpha", "Beta"].filter((name) =>
    name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open actions
      </button>
      <Command
        open={open}
        onOpenChange={setOpen}
        aria-label="Actions"
        searchValue={query}
        onSearchChange={setQuery}
      >
        <CommandInput aria-label="Find action" placeholder="Find action" />
        <CommandList>
          <CommandGroup heading="Actions">
            {visible.map((name) => (
              <CommandItem key={name} onSelect={() => console.log(name)}>
                {name}
              </CommandItem>
            ))}
          </CommandGroup>
          {visible.length === 0 && (
            <CommandEmpty>No matching actions</CommandEmpty>
          )}
        </CommandList>
      </Command>
    </>
  );
}
```

- Open and search are independently controlled. Omit `searchValue` for internal
  text state, even with controlled `open`. A refused controlled value stays
  unchanged; selecting requests `onOpenChange(false)`, not guaranteed closure.
- Use the built-in input, or **one** explicit `CommandInput` directly under
  Command (a fragment is supported). Custom wrappers are opaque; do not hide
  a second search input inside a list/group. Inside Command, the root owns its
  search value; input callbacks/ref/native attributes and dot → style overrides
  are preserved. Outside Command, CommandInput remains a standalone native input.
- Filtering and empty content are consumer-owned; there is no implicit text
  matcher or automatically hidden CommandEmpty. Remove excluded items or use
  `hidden`; CSS-only hiding is not the keyboard admission contract.
- Arrow keys, Home/End and Enter in the search input use the same enabled,
  non-hidden DOM order, including nested lists/groups/fragments. The active
  option has a stable ID and `aria-selected`; removals/disabled changes
  reconcile selection. Composing input and repeated Enter do not select.
- Item `onClick` runs before `onSelect`; preventDefault cancels selection and
  closure. Input onChange/onKeyDown may similarly cancel their internal action.
  Items default to `type="button"`; explicit submit behavior is caller-owned.
  Standalone item `selected` styling remains available, while a palette owns
  its active item. Native disabled and semantic `hidden` values remain effective.
- The existing overlay owner provides dialog naming, modal focus containment,
  Escape dismissal, background isolation, scroll lock and focus restoration.
  Supply a palette aria-label or aria-labelledby; the placeholder is the fallback.
  Ctrl/Meta+K toggles one palette; do not install competing global shortcuts.
  A disabled palette is neither rendered nor opened by the shortcut.
- SSR renders the wrapper only, including initially open state; the dialog is
  portalled to the document body after mounting. Put theme variables at the
  document/root scope, as with other portalled overlays. A local wrapper theme
  does not cross the portal. This is not an inline/server-rendered command list.

The packed public consumer covers strict declarations, server rendering and
hydration, keyboard/pointer selection, callbacks, cancellation, nested/dynamic
items, modal focus return and a 390px dark viewport. Physical assistive
technology, touch, custom input wrappers and arbitrary CSS-only hiding are not
certified by that browser evidence.

#### Accordion ownership and keyboard behavior

```tsx
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@hua-labs/ui/interactive";

<Accordion type="single" defaultValue="overview" collapsible>
  <AccordionItem value="overview">
    <AccordionTrigger>Overview</AccordionTrigger>
    <AccordionContent>Content may change after opening.</AccordionContent>
  </AccordionItem>
  <AccordionItem value="details">
    <AccordionTrigger>Details</AccordionTrigger>
    <AccordionContent>More information.</AccordionContent>
  </AccordionItem>
</Accordion>;
```

In default SDUI, supply `items` for the triggers and panels. V1 `style.source`
or `style.tokens` styles the outer Accordion div. For example, `p-4 md:p-8`
changes root padding with WebStylesProvider and the Web stylesheet. The inline
fallback keeps the base padding.

Use direct `AccordionItem` children, with direct trigger/content children. Values
must be unique **within one Accordion**; independent instances may reuse values.
Generated IDs are instance-scoped and SSR/hydration-stable, not the historical
`accordion-trigger-{value}` strings. Explicit trigger ID/ARIA overrides remain
caller-owned and must preserve the matching panel relationship.

- ArrowDown/ArrowUp wrap through this owner's enabled triggers; Home/End focus
  the first/last. Nested accordions and content inputs are not navigated by the
  parent. Moving focus does not change expansion. Enter/Space activate the native
  button. Triggers default to `type="button"`, not implicit form submission.
- Root `onKeyDown` and trigger `onClick` compose with internal behavior once.
  `event.preventDefault()` cancels navigation/activation. Modified navigation keys
  are left to the caller/browser. All enabled triggers remain in normal tab order.
- Without `value`, `defaultValue` initializes local state. With `value`, only a
  parent prop update changes rendered expansion; `onValueChange` is a request,
  not optimistic acceptance. Single mode emits a string (empty string when
  collapsed), multiple mode emits an array. Use nonempty values for unambiguous
  single-mode collapse; an explicit empty item value is still preserved. `[]`
  represents no open items. Changing controlled/uncontrolled mode is not a
  documented state-transfer mechanism.
- Collapsed content stays mounted but hidden. Open content height tracks layout
  changes through ResizeObserver, including narrow-width wrapping, late media
  and nested expansion. Without ResizeObserver, initial/React-child updates are
  measured but asynchronous size changes need a consumer polyfill. `style` on
  AccordionContent styles the inner content, not the height-owning wrapper.

The package supplies the region/trigger linkage, not a heading level: choose
headings appropriate to the containing page. Arbitrary wrappers/custom children
must forward the injected props; they are not automatically discovered.
Browser ARIA/keyboard evidence is separate from physical assistive-technology
or React Native device acceptance.

### Navigation Export (`@hua-labs/ui/navigation`)

```tsx
import { Navigation, Breadcrumb, Pagination } from "@hua-labs/ui/navigation";
```

Components:

- `Navigation` - Navigation component
- `Breadcrumb` - Breadcrumb trail
- `Pagination` - Page pagination
- `PageNavigation` - Page-level navigation
- `PageTransition` - Page transition animations

`Breadcrumb` is available from the root and navigation entries.
`BreadcrumbItem` is available from the navigation entry. `className`, `dot`,
and `style` target the `nav` for Breadcrumb, the `a` for a linked item, and
the `span` for an unlinked or current item. A current item renders a span
with `aria-current="page"`. Dot resolves inline with or without
`WebStylesProvider`, and explicit `style` overrides overlapping Dot values.
Load your Tailwind or other external stylesheet to use its classes.

```tsx
import { Breadcrumb, BreadcrumbItem } from "@hua-labs/ui/navigation";

<Breadcrumb className="outline-offset-4" dot="p-2" style={{ paddingLeft: 20 }}>
  <BreadcrumbItem href="/products" className="underline">
    Products
  </BreadcrumbItem>
  <BreadcrumbItem isCurrent className="uppercase">
    Details
  </BreadcrumbItem>
</Breadcrumb>;
```

The default SDUI registry includes Breadcrumb. Use its existing `items`
data shape and V1 `style.tokens`. BreadcrumbItem has no default registry entry.

`Navigation` is local tab-style content selection, not a URL/router adapter.
Import it from `@hua-labs/ui/navigation`. The named
`NavigationList`/`NavigationItem`/`NavigationContent` exports and the
compound `.List`/`.Item`/`.Content` parts use the same implementations.

For each component, `className`, `dot`, explicit `style`, and ref target
the same element. Navigation uses its outer div, List the tablist div,
Item the tab button, and Content the active tabpanel div. Dot resolves
inline, and explicit style overrides overlapping Dot values. Load your
stylesheet for external Tailwind or CSS classes.

```tsx
import { Navigation } from "@hua-labs/ui/navigation";

<Navigation defaultValue="overview">
  <Navigation.List
    aria-label="Document sections"
    className="outline-offset-4"
    dot="p-2"
    style={{ paddingLeft: 20 }}
  >
    <Navigation.Item value="overview">Overview</Navigation.Item>
    <Navigation.Item value="details">Details</Navigation.Item>
  </Navigation.List>
  <Navigation.Content value="overview">Overview content</Navigation.Content>
  <Navigation.Content value="details">Detail content</Navigation.Content>
</Navigation>;
```

Use `value`/`onValueChange` for controlled selection or `defaultValue` for its
initial local value. When omitted, the first enabled item in the supplied child
tree seeds selection; an explicit empty string remains a distinct value.
Fragments/DOM wrappers do not overwrite item values. Custom components that
generate items internally should supply an explicit initial value. Dynamic
removal of the selected value is caller-owned, not an automatic route change.
Inactive panels unmount. Separate roots have separate tab/panel IDs; explicit
`id`/ARIA overrides must be kept consistent by the caller.

In a list, ArrowLeft/ArrowRight wrap among enabled tabs; Home/End move to the
first/last. Selection follows keyboard focus, respecting caller key cancellation
and nested list ownership. Click handlers run before selection and may cancel
it; focus/blur handlers compose with the visible focus state. `variant`, `scale`,
`dot` and `style` retain component-local styling and explicit style wins. Root
and list change callbacks run once per changed selection; controlled refusal
does not silently change the panel. A standalone Item remains a native button
with explicit `active`/`onValueChange`; a standalone List is caller-controlled.
This is horizontal local navigation, not a menu/vertical/RTL routing system or
physical assistive-technology certification.

The default SDUI registry includes the Navigation root with its existing
`defaultValue`, `variant`, `scale`, and V1 `style.tokens` path. List, Item,
and Content are React parts with no default SDUI entries.

`Pagination` and `PaginationWithInfo` are available from the root and
navigation entries. `PaginationOutlined` and `PaginationMinimal` are
available from the navigation entry. All four take controlled
`currentPage`, `totalPages`, and `onPageChange`. WithInfo uses
`totalItems` and `itemsPerPage` to show the result range.

For Pagination, Outlined, and Minimal, `className`, `dot`, `style`,
and the ref target the same controls wrapper. WithInfo forwards `className`,
the ref, and other DOM attributes to its inner controls wrapper. Its `dot`
and `style` target the outer wrapper that contains both the range and controls.
With `WebStylesProvider`, caller classes coexist with the generated classes.
Without it, base styles and Dot resolve inline. Explicit `style` overrides
overlapping Dot values.

```tsx
import { PaginationWithInfo } from "@hua-labs/ui/navigation";

<PaginationWithInfo
  currentPage={page}
  totalPages={10}
  onPageChange={setPage}
  totalItems={100}
  itemsPerPage={10}
  className="outline-offset-4"
  dot="p-2"
  style={{ paddingLeft: 20 }}
/>;
```

Supply positive integer page counts and keep controlled page state in range.
The controls use native buttons for keyboard activation and mark the current
page with `aria-current="page"`. At the first or last page, unavailable
direction controls are omitted.

When the visible page window moves, a numbered button that remains visible keeps
its native DOM identity and focus. Selecting that current page again does not
request another page. This retained-button behavior does not choose a new focus
target when a caller removes that page from the visible range.

The earlier `PageNavigation` default-hidden-at-desktop observation belongs to
the pre-PR2611 baseline. The adopted viewport correction below is separate from
the local Navigation selection owner; that original RED remains preserved.

#### PageNavigation viewport visibility

```tsx
import { PageNavigation } from "@hua-labs/ui/navigation";

<PageNavigation
  nextPage={{ title: "Next chapter", href: "/next" }}
  showOnMobile
  className="outline-offset-4"
  dot="p-2"
  style={{ paddingLeft: 20 }}
/>;
```

By default, this previous/next link row is hidden below **768 CSS pixels**
and displayed as flex at 768px and above. The component emits its static media
rule during SSR; visibility does not require JavaScript, hydration, a provider,
or a resize listener. `showOnMobile` displays it at every width. Inline `dot`
styles override the default media rule, and explicit `style` overrides `dot`:
`dot="flex"` also opts into mobile visibility, while `style={{display: "none"}}`
hides it even with `showOnMobile`.

`className`, `dot`, explicit `style`, and ref target the outer row div.
Load the stylesheet for external Tailwind or CSS classes. The previous link
keeps the start of the row and the next link keeps the end, including when
only one link is supplied. Links retain native Tab/Enter navigation and
their supplied URLs and titles. The row is omitted when both pages are absent.
A router, current-page discovery, document heading structure, and arbitrary
unbroken-title overflow policy remain consumer-owned. Browser keyboard/SSR evidence is not physical
assistive-technology or mobile-device acceptance.

The default SDUI registry includes PageNavigation and its existing
`prevPage`, `nextPage`, `showOnMobile`, and V1 `style.tokens` path. The
default SDUI wrapper supplies `showOnMobile: true` when omitted.

#### Document scroll controls

`ScrollIndicator` and `ScrollProgress` are available from both
`@hua-labs/ui/navigation` and `@hua-labs/ui/advanced`.

```tsx
import { ScrollIndicator, ScrollProgress } from "@hua-labs/ui/navigation";
import { ScrollToTop } from "@hua-labs/ui";

<ScrollProgress
  animated={false}
  showPercentage
  aria-label="Reading position"
  className="outline-offset-4"
  dot="h-2"
  style={{ height: 10 }}
/>;
<ScrollIndicator targetId="chapter-two" text="Next chapter" />;
<ScrollToTop
  smooth={false}
  className="outline-offset-4"
  dot="bottom-6 right-6 w-[64px]"
  style={{ width: 52 }}
  onClick={() => console.log("Back to top")}
/>;
```

`ScrollIndicator` uses a supplied `targetId`, or the rendered wrapper's next
element sibling when no ID is supplied. The default does not require a ref;
object/callback refs are forwarded to that same wrapper. Scrolling is smooth;
`animated={false}` disables its decorative entrance/icon animation, not smooth
scrolling. A missing target is a no-op. `autoHide` follows document scroll Y
against `hideThreshold`; changing it to false makes the indicator visible
again. The outer wrapper div receives `className`, `dot`, explicit
`style`, and ref. The inner button owns activation and keeps its own styles.

`ScrollProgress` measures **document/window** scroll, not an arbitrary nested
scroll container. Its named progressbar exposes a bounded 0–100 value (0 for
an unscrollable page), optional percentage text, and a fill transition only
when `animated` is true. It listens to window scroll/resize and, when available,
observes document/body size changes for ordinary dynamic flow content. Without
ResizeObserver it retains the scroll/resize fallback. It is not an observer of
every absolutely positioned overflow mutation. Use `aria-label` or
`aria-labelledby` for a localized name; the latter takes precedence. The
outer progressbar div receives `className`, `dot`, explicit `style`, and
ref. Its inner fill width tracks the measured percentage and uses the
`color` prop.

Both components resolve Dot inline. Explicit style overrides overlapping
Dot values. Load your stylesheet for external Tailwind or CSS classes.
The default SDUI registry exposes ScrollProgress and its existing V1
`style.tokens` path. ScrollIndicator has no default SDUI entry.

`ScrollToTop` is a non-submit button exported from `@hua-labs/ui`. Its
`className`, `dot`, and `style` apply to that button. The default Dot
styles apply first, then caller Dot, then explicit style. Load a stylesheet
for external Tailwind or CSS classes. ScrollToTop has no default SDUI
registry entry.

Its supplied `onClick` runs once before the existing scroll action.
`iconSize` sets the decorative Icon's square pixel size
(default 20, opt in to 24 or 32); `size` still independently selects the button
size. Provider selection is inherited, while an omitted `iconSize` preserves
20px regardless of the provider's default size. `preventDefault()` in the caller
callback cancels the scroll. `showOnMount` controls initial visibility. Once
the scroll listener is attached, the button is visible when document scroll
Y exceeds `threshold` (400px by default). While hidden it has
`aria-hidden="true"` and `tabIndex={-1}`. When visible it restores the caller's
tabIndex and respects an explicit `aria-hidden`. Browser scroll, keyboard,
and SSR checks cover this behavior. Physical assistive technology, device
behavior, and reduced-motion styling require separate checks.

#### Simple PageTransition lifecycle

```tsx
import { PageTransition } from "@hua-labs/ui/navigation";

<PageTransition
  className="outline-offset-4"
  dot="p-2"
  style={{ paddingLeft: 20 }}
  duration={300}
  loadingText="Loading page"
  onTransitionEnd={() => console.info("Content revealed")}
>
  <main>Current page content</main>
</PageTransition>;
```

This component reveals its children after a timer; it does not await data,
coordinate a router, or report a browser `transitionend` event. Its mounted
effect and explicit `duration` changes own the timer. Replacing inline callbacks
or updating children does not restart it; completion calls the latest committed
callback. Unmount cancels the timer. A duration change replaces the pending
timer and starts a new notification cycle, without hiding already-revealed
content. Remount with a new React key when a new loading phase is intended.
React development Strict Mode may replay effect setup/cleanup; callbacks are
not a globally exactly-once side-effect mechanism.

The server initially renders the loading branch unless `showLoading={false}`.
That option renders children immediately but still uses the initial hidden
visual state until the timer reveals them. The outer div in both phases
receives the caller's `className`, `dot`, and explicit `style`. Styles apply
in order from phase defaults to caller Dot to explicit style. Load a
stylesheet for external Tailwind or CSS classes. The forwarded ref points
to that div after hydration and after the content reveal.

`unstyled` removes the loading shell's centering, minimum height and
background and the content shell's default full width. Caller styles,
the spinner and content transition behavior still apply. `duration` is
both the reveal delay and content CSS transition duration. The end
callback reports the timer's completion.

`PageTransition` is exported from `@hua-labs/ui/navigation`. The distinct
`AdvancedPageTransition` component, `usePageTransition` hook and transition
manager are available from `@hua-labs/ui/advanced/motion`. Neither transition
component has a default SDUI registry entry.

### Advanced Export (`@hua-labs/ui/advanced`)

```tsx
import { StatsPanel, BarChart, Table } from "@hua-labs/ui/data";
import { EmptyState } from "@hua-labs/ui/feedback";
import { Sidebar } from "@hua-labs/ui/navigation";
import { Toolbar } from "@hua-labs/ui/interactive";
import { KanbanBoard } from "@hua-labs/ui/interactive/kanban";
import { GlowCard } from "@hua-labs/ui/advanced/motion";
import { EmotionSelector } from "@hua-labs/ui/advanced/emotion";
```

Domain-specific advanced components.

#### Advanced motion and navigation style hosts

`@hua-labs/ui/advanced/motion` and `@hua-labs/ui/advanced` expose the same
components below. Each element receives `className`, `dot`, explicit `style`,
and the forwarded ref. Load your stylesheet for Tailwind or other web classes.
With `WebStylesProvider`, breakpoint and state Dot rules apply to these same hosts.
Without the provider, base Dot stays inline. Explicit style takes precedence.

| Component | Styled element |
| --- | --- |
| `AdvancedPageTransition` and its named transition variants | Animated content `div` inside the relative wrapper. The optional progress indicator uses `progressDot` and `progressStyle`. |
| `AnimatedGradient` | Outer `div` that contains the gradient layer and content. |
| `VideoBackground` | Outer `div` that contains the media, overlay, and content. |
| `DotNav` | Outer `nav` for the section buttons. Use `activeDotStyle` and `inactiveDotStyle` for the buttons. |

Conditional Dot can override an inline default when it sets the same CSS
property. For example, use `md:gap-8` on DotNav to change both gaps. Its
inline `gap` takes precedence over a conditional `row-gap` alone. To override the row gap and retain the 12px column gap, use
`style={{ gap: "32px 12px" }}`. Using the same shorthand also lets React
restore the original gap when the explicit style is removed.

AnimatedGradient and VideoBackground start with inline `overflow: hidden`.
Use `md:overflow-auto` to change both axes, or set
`style={{ overflow: "auto hidden" }}` for a horizontal override. On AnimatedGradient,
a base Dot that sets the whole border width or color also takes precedence
over conditional Dot on a single edge. For an independently responsive top
edge, use matching base and conditional top-edge tokens, for example
`border-solid border-t-2 border-t-blue-500 md:border-t-4 md:border-t-red-500`.
An explicit `style.border` sets the whole border.

The default Web SDUI registry includes `DotNav`, whose existing adapter
forwards Dot to the `nav`.

```tsx
import { FadePageTransition } from "@hua-labs/ui/advanced/motion";

<FadePageTransition
  className="outline-offset-4"
  dot="p-4 md:p-8"
  style={{ paddingLeft: 24 }}
>
  <p>Page content</p>
</FadePageTransition>;
```

#### GlowCard, SpotlightCard, and TiltCard web styles

Import these cards from `@hua-labs/ui/advanced/motion`. The outer div
receives `className`, `dot`, explicit `style`, and the forwarded ref.
Caller Dot overrides the card's inline defaults. Explicit style
overrides overlapping Dot values. The inner content and effect layers
keep their own styles.

With WebStylesProvider and `@hua-labs/ui/styles/web.css`, GlowCard and
SpotlightCard apply `p-6 md:p-8` to the outer div. The content moves with
the root padding and retains its own text styles. TiltCard applies
conditional `dot` tokens such as `bg-white dark:bg-gray-800` to the outer div.
An explicit `style.backgroundColor` takes precedence. Removing it restores the
current theme color. Without the provider, the base Dot styles apply inline.

TiltCard combines its existing `classDot` rules with the caller's class
on the outer div. External classes and generated CSS rules follow the
normal CSS cascade. Load your external stylesheet and use the existing
Dot SSR collection when rendering `classDot` rules on the server.

```tsx
import {
  GlowCard,
  SpotlightCard,
  TiltCard,
} from "@hua-labs/ui/advanced/motion";

<GlowCard className="outline-offset-4" dot="p-2" style={{ paddingLeft: 20 }}>
  Featured item
</GlowCard>;
<SpotlightCard className="outline-offset-4">Product details</SpotlightCard>;
<TiltCard className="outline-offset-4" classDot="md:mt-8">
  Preview
</TiltCard>;
```

#### EmptyState wrapper styling

Import `EmptyState` from `@hua-labs/ui/feedback`. The existing
`@hua-labs/ui/advanced/dashboard` entry exports the same implementation.
The outer div receives the generated Dot class, the caller's `className`,
explicit `style`, and the ref. Responsive Dot rules run in both
WebStylesProvider modes. External CSS follows the normal cascade, and
explicit inline style takes precedence over ordinary class rules.

An `actionHref` renders a native link. With `actionOnClick` alone, the
action is a native button with `type="button"`. The default SDUI registry
has no EmptyState entry.

#### Emotion entry compatibility and paired examples

Use `@hua-labs/ui/advanced/emotion` for new Emotion code. The older
`@hua-labs/ui/advanced` also exports EmotionButton, EmotionSelector,
EmotionMeter and EmotionAnalysis. These remain separate implementations, not
aliases. Both entries support the native selection and numeric-meter contracts
below. The legacy entry keeps its existing rem dimensions and Analysis card
header padding; this does not promise identical pixels between entries.

The legacy default EmotionButton now uses `type="button"`. Applications that
relied on implicit form submission must set `type="submit"` explicitly. Supplied
children now render instead of the fallback `emotion` string, and selector button
labels use `emotions[].label`; callbacks still return the unchanged key. Legacy
card/chip options are native buttons, so selectors targeting their former div
hosts must migrate. Existing style/dot, caller native props and ref ownership
remain. No entry or family has been removed to hide the compatibility surface.

The [paired public-entry example](https://github.com/HUA-Labs/HUA-platform/tree/main/apps/hua-docs/tests/ui-browser/app/showcase/emotion-entries)
uses the same props for both entries, including all three selector variants,
controlled range values, explicit form submission, custom meter max and the
three Analysis layouts. Run `pnpm --filter hua-docs dev:ui-browser` and open `/showcase/emotion-entries`;
the page displays and copies its executed TSX source. Example presence,
representative browser behavior and visual inspection are distinct scopes.

```tsx
import { EmotionSelector, EmotionMeter } from "@hua-labs/ui/advanced/emotion";

export function MoodExample({
  value,
  onChange,
}: {
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <>
      <EmotionSelector
        aria-label="Mood"
        emotions={[
          { key: "calm", label: "Calm" },
          { key: "focused", label: "Focused" },
        ]}
        variant="card"
        selectedEmotion={value}
        onEmotionSelect={onChange}
      />
      <EmotionMeter value={50} max={200} aria-label="Energy" />
    </>
  );
}
```

#### Emotion class names

Both Emotion entries accept `className` on these web hosts:

| Component         | Element receiving `className`                                                       |
| ----------------- | ----------------------------------------------------------------------------------- |
| `EmotionButton`   | The native button                                                                   |
| `EmotionSelector` | The outer group div                                                                 |
| `EmotionMeter`    | The outer meter div                                                                 |
| `EmotionAnalysis` | The outer div in compact and detailed layouts, or the outer Card in the card layout |

Load the stylesheet that defines your class. Pass `dot` and explicit
`style` on the same component. The class stays on the host, and Dot and
inline style keep their existing precedence. With `WebStylesProvider`,
`dot="p-4 md:p-8 hover:opacity-50"` on either entry applies to the host
listed above. Analysis card layout uses the existing Card layer order.
Without the provider, each host retains its inline Dot behavior.
Use the selector class to style the group or to scope CSS for its options.

#### EmotionMeter numeric values

`EmotionMeter` from either entry above is a non-interactive numeric
display. It exposes the `meter` role, a zero minimum, the existing `max`
(default100), and the current value clamped to the visible range. A value50
with max200 stays numeric50, with a25% fill. `value` updates change both the
fill and the exposed value; no keyboard action or tab stop is added.

The default accessible name is `Emotion intensity`. Give a meaningful local
name through the existing `aria-label` or `aria-labelledby`; use
`aria-valuetext` when a percentage alone is unsuitable. Existing HTML/ARIA
props retain caller override authority. `aria-hidden` remains available for a
decorative duplicate whose data is already conveyed elsewhere. This follows
the [WAI meter pattern](https://www.w3.org/WAI/ARIA/apg/patterns/meter/).

The documented range assumes a finite value and positive finite maximum. This
does not add invalid-range normalization, text localization, a numeric-input
API, live-region announcements, reduced-motion policy, theme/contrast or
physical assistive-technology acceptance. Existing style/dot/ref handling and
fill transitions remain. EmotionAnalysis keeps its existing text and layout.

#### Emotion selection controls

Import `EmotionSelector` and `EmotionButton` from
`@hua-labs/ui/advanced/emotion`. The button, card and chip variants use native
non-submit buttons with `aria-pressed`; Tab/Shift+Tab reaches each option and
Enter/Space activates it. This is a button group, not an arrow-key radio group.
`selectedEmotion` stays caller-controlled: `onEmotionSelect(key)` requests a
change, and a declined update leaves the previous selection. Provide an
`aria-label` or `aria-labelledby` on the selector to name the group.

Option labels come from `emotions[].label`. Standalone `EmotionButton` renders
its children when supplied and otherwise falls back to `emotion`. Its default
`type="button"` prevents accidental form submission; explicit native props,
including `type="submit"` and an accessible-name override, remain caller-owned.
The card/chip elements are now buttons, so old div selectors must be updated.
`EmotionButton` retains its fixed size dimensions; long labels can wrap or
overflow. Use the card/chip selector variants for longer option labels, or own
the standalone button sizing through its existing style/dot props.

When shown, each intensity range is associated with its visible label and a
unique instance ID. `intensity` remains controlled and the callback receives
the native numeric value. Label localization, numeric validation/clamping,
color contrast, full motion policy and device/assistive-technology behavior are
separate boundaries; the decorative meter is not a second interactive control.

#### YearlyHeatmap daily text values

Import `YearlyHeatmap` and `YearlyHeatmapLabels` from `@hua-labs/ui/data`.
The outer div receives `className`, inline Dot, and explicit `style`.
Explicit style overrides overlapping Dot values with or without
WebStylesProvider. The default Web SDUI registry has no YearlyHeatmap entry.
The native `details` control starts collapsed and opens with Enter/Space,
including without JavaScript. Its scrollable list contains the same chronological
dates as the heatmap, with zero for missing data; future empty grid slots are
excluded. This avoids requiring pointer hover or one tab stop per day.

`labels.details` sets the disclosure label (default `Daily data`). Existing
`labels.tooltip` and `locale` format each list item as well as cell titles, so
custom strings should communicate date and value on their own. Data/locale
updates preserve the native open state. Dates remain local and use the existing
rolling-year window; this is not an idle-midnight timer or a timezone policy.
The text alternative does not certify physical screen readers or color contrast.

```tsx
import { YearlyHeatmap, type YearlyHeatmapLabels } from "@hua-labs/ui/data";

const labels: YearlyHeatmapLabels = {
  details: "Read daily activity",
  tooltip: (date, count) => `${date}: ${count} entries`,
};
const heatmap = (
  <YearlyHeatmap
    data={{ "2026-10-25": 2 }}
    labels={labels}
    className="mt-6"
    dot="p-5"
    style={{ paddingLeft: 24 }}
  />
);
void heatmap;
```

#### BarChart and TrendChart data summaries

BarChart, MiniBarChart, and TrendChart apply `className`, inline Dot, and
explicit `style` to the outer div carrying the chart's image role and name.
Explicit style overrides overlapping Dot values with or without
WebStylesProvider. BarChart and MiniBarChart forward a div ref. TrendChart's
public props omit ref. The default Web SDUI registry has no entry for these
charts.

```tsx
import { BarChart, TrendChart } from "@hua-labs/ui/data";

const chartStyle = { className: "mt-6", dot: "p-5", style: { paddingLeft: 24 } };

<BarChart {...chartStyle} title="Orders" data={[{ label: "Monday", value: 12 }]} />;
<TrendChart {...chartStyle} categories={["Monday"]} series={[{ label: "Orders", data: [12] }]} />;
```

Supply finite numbers and matching category/series lengths. The generated
image names report the actual data maximum (zero for empty values), independently of the
visual scale ceiling. BarChart's `maxValue` and automatic minimum scale of one
still govern bar height, while its visible maximum statistic reports the data.
TrendChart retains its minimum scale of ten; its name counts supplied categories,
not the visual `—` placeholder for an empty category array. Data/series/category
prop updates recalculate these summaries. An explicit caller `aria-label` still
wins and must be updated by the caller when needed.

With `showTooltip`, TrendChart's SVG point titles contain the same single text
string in SSR and hydration. This preserves text on the server; it does not make
hover-only points keyboard controls or prove assistive-technology announcements.
Provide a visible textual alternative when users need individual values without
hover or color. Negative-value geometry, non-finite input validation and physical
screen-reader behavior are separate from these finite-data summaries.

Kanban has its own optional-peer entry, not the root. Use `KanbanColumnType`
and `KanbanCardType` for state arrays so string literals do not widen beyond
the exported color/priority unions. See the repository-only Kanban notes (`src/components/dashboard/kanban/README.md`)
for the controlled example, native keyboard input/drag cancellation, client
mount boundary and semantic neutral surfaces (explicit hue/status palettes remain fixed). `columns` selects controlled
mode for the entire board; provide `cards` and both change handlers together.
CRUD callbacks are proposals, not remote-save receipts; no automatic retry.

The public Kanban components in `@hua-labs/ui/interactive/kanban` and the
`@hua-labs/ui/advanced/dashboard` compatibility entry accept `className`
alongside `dot` and `style`.

| Component | Element receiving these props |
| --- | --- |
| `KanbanBoard` | Outer board div in the SSR placeholder and mounted board |
| `KanbanColumn` | Sortable column div |
| `KanbanColumnHeader` | Header div in expanded and collapsed states |
| `KanbanCard` | Sortable card div |
| `KanbanAddCard`, `KanbanAddColumn` | Button before editing, editor wrapper div while editing |
| `KanbanDropIndicator` | Indicator div while visible |

Header classes target the header, and its `dragHandleProps` target the
nested handle. Inline styles keep the existing merge order. Column merges
caller style before Dot. The other listed components merge Dot before
explicit style. These components have no entries in the default Web SDUI
registry.

```tsx
import { KanbanBoard } from "@hua-labs/ui/interactive/kanban";

<KanbanBoard
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
  defaultColumns={[{ id: "todo", title: "To do" }]}
/>;
```

#### YearlyHeatmap date window

`YearlyHeatmap` from `@hua-labs/ui/data` displays a rolling local-calendar year
using `YYYY-MM-DD` data keys. On each render it samples the current local day;
when that day changes, the calendar window and today's border refresh together,
even if `locale` is unchanged. Incoming data or a parent rerender can trigger
this refresh. Same-day value updates and locale-specific labels remain live.

The component does not install a midnight timer or timezone policy. An idle
page needs an application-owned update to refresh, and SSR/hydration still
require compatible server/client dates and locales. Tooltip strings are not a
complete keyboard or assistive-technology data view; provide a textual data
alternative when individual values matter. Physical AT and cross-timezone/DST
behavior remain consumer-verified.

#### Dashboard notification and quick actions

`ActivityFeed` and `NotificationCard` from `@hua-labs/ui/data` apply
`className`, inline Dot, explicit `style`, and `ref` to the outer div.
Explicit style overrides overlapping Dot values with or without
WebStylesProvider. The same root wraps populated, default-empty, and
custom-empty content. An ActivityFeed item with `onClick` is a focusable
row with button semantics and supports Enter and Space. Item interaction
and styling belong to the row. The default Web SDUI registry has no entry
for either list.

```tsx
import { ActivityFeed, NotificationCard } from "@hua-labs/ui/data";

const listStyle = { className: "mt-6", dot: "p-5", style: { paddingLeft: 24 } };

<ActivityFeed {...listStyle} title="Activity" items={activities} />;
<NotificationCard {...listStyle} title="Notifications" items={notifications} />;
```

`NotificationCard` and `QuickActionCard` come from `@hua-labs/ui/data`.
Callback-only notification items are native non-submit buttons: Tab reaches
an item and Enter/Space or pointer activation invokes its current callback.
Removing the callback returns the item to static content. An item with `href`
remains a native link; when both fields exist, the existing href precedence
applies without also invoking the item callback. Plain notifications add no
interactive role or tab stop.

Notification "view all" and QuickActionCard button variants default to
`type="button"`, so dashboard actions do not implicitly submit an enclosing
form. QuickActionCard uses an anchor when `href` is supplied and a button
otherwise. The anchor follows its destination and the button invokes the supplied
`onClick`. Both roots receive `className`, inline Dot, explicit `style`, and
`ref` with or without WebStylesProvider. Explicit style overrides overlapping
Dot values. QuickActionCard has no default Web SDUI entry.

```tsx
import { QuickActionCard } from "@hua-labs/ui/data";

const actionStyle = { className: "mt-6", dot: "p-5", style: { paddingLeft: 24 } };

<QuickActionCard {...actionStyle} title="Orders" href="/orders" />;
<QuickActionCard {...actionStyle} title="Refresh" onClick={refresh} />;
```

Loading, relative-time formatting, theme/contrast and physical assistive
technology have separate contracts; native activation does not certify them.

#### ProfileCard and MembershipBadge web styles

Import both components from `@hua-labs/ui/data`. ProfileCard applies
`className`, inline Dot, explicit `style`, and `ref` to its outer div.
The settings action uses a link when `settingsHref` is set and a non-submit
button when supplied only with `onSettingsClick`. MembershipBadge applies
the same styling props and ref to its outer span. The tier supplies the
default label and icon. A custom `label` replaces the text and
`showIcon={false}` hides the icon. Explicit style overrides overlapping
Dot values with or without WebStylesProvider. Neither component has a
default Web SDUI entry.

```tsx
import { MembershipBadge, ProfileCard } from "@hua-labs/ui/data";

<ProfileCard
  name="Alex"
  settingsHref="/settings"
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
/>;
<MembershipBadge
  tier="pro"
  label="Team plan"
  showIcon={false}
  className="mt-6"
  dot="p-2"
  style={{ paddingLeft: 12 }}
/>;
```

#### Sidebar state and mobile ownership

Use `Sidebar` from `@hua-labs/ui/navigation`. The compatibility entry
`@hua-labs/ui/advanced/dashboard` exposes the same component as
`DashboardSidebar` and `Sidebar`. The default SDUI registry has no
Sidebar or DashboardSidebar entry.

```tsx
import { Sidebar, type SidebarSection } from "@hua-labs/ui/navigation";

const sections: SidebarSection[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", href: "/overview", active: true },
    ],
  },
];

<Sidebar
  sections={sections}
  className="outline-offset-4"
  dot="p-2"
  style={{ paddingLeft: 20 }}
  aria-label="Project navigation"
  mobileOpenLabel="Open project navigation"
  mobileCloseLabel="Close project navigation"
/>;
```

`isCollapsed`, `isMobileOpen`, and `pinnedItems` are separate controlled owners;
when supplied, callbacks request changes rather than overriding the supplied
value. `defaultCollapsed`, section `defaultCollapsed`, and `defaultPinnedItems`
initialize internal state only. Without an explicit pin default, the first
section's items are pinned. A collapsed sidebar shows pinned and active items;
their native links/buttons keep item-label accessible names even when visible
text is omitted. Expanded pin controls are reachable from item focus as well
as hover. Pin actions name their item and report the next ID list.

At widths **at or below** `mobileBreakpoint` (default1024), the mobile trigger
opens a body-portaled modal dialog, reusing the existing overlay owner for
Escape, contained focus, background isolation/scroll lock and returned trigger
focus. Open/close icon buttons are non-submit buttons with configurable labels.
The dialog uses the navigation's `aria-label`/`aria-labelledby`; the internal
navigation region and forwarded ref still target its aside. A native anchor
navigates its supplied `href`; items without `href` invoke their `onClick`
action. Selecting an item requests mobile close. No router is created.

The initial SSR shell is desktop-shaped; the existing viewport effect selects
mobile after hydration. Resizing to desktop releases modal behavior but does
not reset mobile-open state or emit a synthetic close request. Going back to
mobile can therefore reopen an internally/externally open sidebar. With
`hideMobileToggle`, the caller owns an external opener and focus-return target.
Root `className`, `dot`, explicit `style`, and ref apply to the desktop
aside and the aside inside the open mobile dialog. The dialog wrapper and
its controls have their own styles. The aside applies defaults, caller Dot,
then explicit style. Load a stylesheet for external Tailwind or CSS
classes. For item styling, use `itemDot` and `activeDot`. The deprecated
`itemClassName` and `activeClassName` are compatibility inputs for Dot
utilities. Physical device, assistive technology, and nested overlay
checks are separate from this browser coverage.

Page transitions and their hooks are imported from
`@hua-labs/ui/advanced/motion`, not the root. See the
repository-only advanced transition notes (`src/components/advanced/README.md`) for executable
entrance examples and current hook/manager limitations. The manager records
timers; it does not render or navigate a page. Dashboard primitives such as
`StatCard` and `DashboardGrid` use `@hua-labs/ui/data`; the legacy
`@hua-labs/ui/advanced/dashboard` barrel remains a compatibility entry.

### DashboardGrid and Toolbar web styles

`DashboardGrid` from `@hua-labs/ui/data` and `Toolbar` from
`@hua-labs/ui/interactive` apply `className`, inline Dot, explicit `style`,
and `ref` to their outer divs. Explicit style overrides overlapping Dot
values with or without WebStylesProvider. With `responsive` enabled,
DashboardGrid uses its requested columns in SSR, then uses one below
768px, up to two below 1024px, and the requested count from 1024px.
`responsive={false}` keeps the requested count. Toolbar action buttons and
links keep their native behavior inside the root. Neither component has
a default Web SDUI entry.

```tsx
import { DashboardGrid } from "@hua-labs/ui/data";
import { Toolbar } from "@hua-labs/ui/interactive";

const rootStyle = { className: "mt-6", dot: "p-5", style: { paddingLeft: 24 } };

<Toolbar
  {...rootStyle}
  title="Orders"
  actions={[{ label: "Export", onClick: exportOrders }, { label: "Help", href: "/help" }]}
/>;
<DashboardGrid {...rootStyle} columns={4}>{cards}</DashboardGrid>;
```

### StatCard, MetricCard, and SummaryCard web styles

All three cards receive `className`, `dot`, `style`, and `ref` on the outer
div with or without WebStylesProvider. This includes their loading modes
and both of StatCard's empty states. Explicit style overrides overlapping
inline Dot values. The loading placeholders use the host stylesheet's
`pulse` keyframes. The default Web SDUI registry has no entry for these cards.

```tsx
import { MetricCard, StatCard, SummaryCard } from "@hua-labs/ui/data";

const cardStyle = { className: "mt-6", dot: "p-5", style: { paddingLeft: 24 } };

<StatCard {...cardStyle} title="Orders" value={42} />;
<MetricCard {...cardStyle} title="Deliveries" value={18} />;
<SummaryCard {...cardStyle} title="Revenue" value="$128" />;
```

---

## Core Components

### MiniBarChart data summaries

```tsx
import { MiniBarChart } from "@hua-labs/ui/data";

<MiniBarChart
  data={[10, 20, 30]}
  labels={["Monday"]}
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
/>;
<MiniBarChart data={[]} />;
```

Supply finite numeric data. The default image name counts `data` items, even
when optional labels are shorter or longer. Empty data renders no bars and
zero total, rounded average and maximum. Nonempty negative maxima stay negative;
this does not change the existing minimum bar height or scaling policy.
Updating React props updates both the summary and visible statistics.
`showStats={false}` hides the footer; an explicit `aria-label` replaces the
default name. Existing `dot` then `style`, the div ref, scale and mouse tooltip
behavior remain unchanged. A meaningful textual alternative is still the
caller's responsibility; this is not keyboard tooltip or physical AT acceptance.

### Slider values, labels and native interaction

```tsx
import { Slider } from "@hua-labs/ui/form";

<Slider defaultValue={40} showLabel label="Volume" showValue />;
<Slider defaultValue={[20, 80]} showLabel label="Price range" />;
```

`value` selects controlled scalar/array values; `defaultValue` initializes
uncontrolled scalar/array values (numeric strings remain accepted). Omitted
values start at zero, clamped to the selected bounds. The rendered values, fill,
thumbs and native inputs use the same finite, bounded, step-aligned values.
Invalid bounds/steps fall back to a finite minimum and positive step; equal or
reversed bounds collapse to the minimum. Updates request the existing scalar or
array shape through `onValueChange`; controlled consumers may refuse them.

`className` applies to every native range input, including each thumb's
input in a range. Dot and explicit `style` apply to the outer wrapper.
Explicit style wins over Dot with or without WebStylesProvider. The visible
track, fill and thumbs keep their own styles.

Each thumb remains a native range input. Horizontal pointer hit areas split at
adjacent thumb midpoints, so the last range input does not own the entire track.
Vertical values increase from bottom to top. Arrow/Home/End behavior is native;
Tab follows input order. Endpoint crossing remains allowed and the fill spans
the current extremes, without silently sorting the caller's array. Coincident
or more-than-two-thumb interactions and physical touch/assistive technology
require consumer verification; no universal device claim is made.

`showLabel` with `label` names the inputs and links the visible label to the
first input. Explicit ARIA names/descriptions remain consumer-owned. IDs are
instance-local and each thumb has a unique ID; the forwarded ref targets the
first input. A stable forwarded ref stays attached through ordinary focus,
value and wrapper-style updates of that same input; caller mount setup is not
replayed on those updates. Actual ref replacement/unmount follows React's normal
cleanup lifecycle, while the internal form-reset association remains intact.
Focus/blur callbacks compose with the visible focus indicator.
`readOnly` blocks mutation while preserving keyboard focus; `disabled` uses
native disabled behavior. Uncontrolled form reset restores initial values after
event propagation, respects canceled reset, and does not call onValueChange.
`dot`/`style` still apply to the wrapper, not to native-input internals.

### Checkbox and Radio selection

Import `Checkbox` and `Radio` from `@hua-labs/ui/form`. Both accept native
`checked`/`defaultChecked`, `name`, `form`, `disabled`, `onChange`, and input refs.
For controlled inputs, update `checked` in `onChange`; for uncontrolled inputs,
use `defaultChecked` only as the initial/reset value.

With Checkbox, `dot` and `style` apply to the outer row. `className` applies
to the transparent native checkbox input with or without the Web provider.
The visible box, mark, and label keep their own styles. Use the row's Dot
or inline style for layout.
For conflicting declarations, the input's inline styles retain precedence
over normal class rules.
In the default SDUI registry, Checkbox uses V1 `style.tokens` for the row.
Keep Web classes in the React caller.

Radio also applies `dot` and `style` to the outer row. Its `className` goes
on the visually hidden native radio input, with or without the Web provider.
The linked label and visible selection circle retain their own styles.
Radio has no default SDUI registration.

```tsx
import { Checkbox, Radio } from "@hua-labs/ui/form";

<form>
  <Checkbox name="consent" label="Accept terms" defaultChecked />
  <Radio name="delivery" value="email" label="Email" defaultChecked />
  <Radio name="delivery" value="sms" label="SMS" />
  <button type="reset">Reset</button>
</form>;
```

The native input owns selection and accessibility checked state. Visual marks
follow `:checked`, including Space/arrow keys, same-name/same-form radio peers
(also ordinary native radio inputs), and an uncancelled form reset. No mirrored
`aria-checked` is generated; callers should not supply a conflicting value.
React 19 includes and deduplicates the internal selection stylesheet during SSR
and hydration; no extra CSS import is required. `dot` and `style` still style the
wrapper, not the hidden input or checked-state mark. Native checkbox/radio
`readOnly` is not a browser interaction lock; use `disabled` to prevent changes,
or keep controlled `checked` under application ownership. Browser keyboard and
computed-style verification is separate from physical screen-reader testing.

### Switch selection and form reset

Switch applies `dot` and `style` to the visible track in both provider
modes. Explicit style wins over Dot on that track. `className` goes on the
visually hidden native input. The focusable input, linked labels and thumb
retain their current roles. In default SDUI, V1 `style.tokens` style the
same track. Keep Web classes in the React caller.

`Switch` from `@hua-labs/ui/form` is a native checkbox with `role="switch"`,
not a button with a separate boolean store. Use `checked` plus `onChange` for
controlled ownership, or `defaultChecked` for native uncontrolled/reset state.

```tsx
import { Switch } from "@hua-labs/ui/form";

<form>
  <Switch
    name="notifications"
    value="enabled"
    label="Notifications"
    defaultChecked
  />
  <button type="reset">Reset settings</button>
</form>;
```

Track color and thumb position follow the native `:checked` state, including
Space, linked-label clicks and uncancelled form reset. Reset does not dispatch
an `onChange` callback. An unrelated parent render does not overwrite native
selection; a canceled reset leaves it alone. The native checked state supplies
the accessibility state without a generated duplicate `aria-checked`. Do not
pass a conflicting `aria-checked` yourself. The internal stylesheet is included
in SSR and hydration with the existing Checkbox/Radio stylesheet.

The forwarded ref points to the input. `label` and `description` associate with
instance IDs; caller ARIA references remain explicit overrides. `dot` and
`style` apply to the visual track, after variant/state/focus styles, not its
wrapper or hidden input; explicit track colors/borders win in either state.
`disabled` prevents activation and form submission. Native checkbox `readOnly`
is not an interaction lock; use disabled or controlled ownership. Actual browser
selection/style/AX-tree checks are not physical screen-reader/touch acceptance.

### Button

Multi-variant button with loading states, icons, and advanced styling.

```tsx
import { Button, Icon } from "@hua-labs/ui";

<Button variant="default" size="md">
  Click Me
</Button>;
<Button variant="destructive" loading>
  Deleting...
</Button>;
<Button variant="gradient" gradient="purple">
  Gradient
</Button>;
<Button href="/about" variant="link">
  Learn More
</Button>;
<Button icon={<Icon name="plus" />} iconPosition="left">
  Add
</Button>;
<Button hover="springy" shadow="lg" rounded="full">
  Springy
</Button>;
```

**Props:**

- `variant` - "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "gradient" | "neon" | "glass"
- `size` - "sm" | "md" | "lg" | "xl" | "icon"
- `loading` - Show loading spinner
- `icon` - Icon element
- `iconPosition` - "left" | "right"
- `gradient` - "blue" | "purple" | "green" | "orange" | "pink" | "custom"
- `customGradient` - Custom CSS `background-image` value, such as `linear-gradient(...)`
- `rounded` - "sm" | "md" | "lg" | "full"
- `shadow` - "none" | "sm" | "md" | "lg" | "xl"
- `hover` - "springy" | "scale" | "glow" | "slide" | "none"
- `fullWidth` - Expand to full width
- `asChild` - Render as child element (Slot pattern)

Component variant and interaction styles are calculated before caller `dot`
and `style`, including hover, active and focus presentation. Disabled behavior
still owns its pointer guard and disabled opacity. An explicit caller color is
not replaced by the component's semantic hover color.

### Card

Compound component for content cards.

Card, CardHeader, CardContent, and CardFooter apply the Web class, Dot,
explicit style, and ref to their outer div. CardTitle uses its h3, and
CardDescription uses its p. The caller's class joins any generated
classes on that element. With WebStylesProvider, eligible Dot emits
responsive and state rules. The provider-free path applies base Dot
inline. The existing classDot, animated Card, and explicit layer rollback
paths keep their compatibility styles. These six components are registered
in default SDUI and accept V1 `style.tokens` on the same hosts.

The default is an ordinary content surface: `variant="default"`, rounded `lg`,
padding `none`, border 0 and shadow `none`. Slots keep their own spacing.
Choose elevation for separation, rather than adding it to every generated card:

| Role                    | Existing props / ownership                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| Content in the page     | Default Card, no extra shadow                                                                          |
| Slightly raised content | `variant="elevated" shadow="sm"`                                                                       |
| Floating menu / popover | Actual overlay owner; the `md` Card comparison only illustrates its surface                            |
| Dialog / panel          | Actual dialog/panel owner; `lg`/`xl` comparison separates a high surface from its independent backdrop |

`variant="elevated"` keeps its existing default theme `md` shadow. Explicit
`shadow` values (`none`, `sm`, `md`, `lg`, `xl`, `2xl`) remain selected during
`hoverable`, including `none`. Unspecified shadow with `hoverable` retains its
existing `md` hover elevation. Reduced motion removes the hover translation.
The component applies variant/elevation, hover, then `dot`, then `style`;
consumer-supplied shadow, radius and surface properties keep that precedence.
Explicit `rounded` is independent of elevation. Card does not add button/link
semantics; place an actual action inside it. Focus rings indicate focus state
and are not decorative shadows.

`src/lib/styles/elevation.ts` selects theme variables, while the recommended CSS
and Theme Foundation own light/dark shadow offset, blur, spread, opacity, color
and raised/overlay surfaces. Without that optional sheet, explicit elevation
uses the helper's non-none fallback values; default flat surfaces remain flat.
App-owned `--hua-elevation-shadow-*` variables can still replace those fallbacks.
Dark separation combines surface/border values with
shadow rather than merely increasing black opacity. The legacy
`defaultTokens.shadows`, `createShadowStyles` and private style-system factories
return class strings; they do not define this React Card's defaults. Dot's
`SHADOWS`/shadow resolver remain the primitive token owner and may intentionally
produce different values from UI semantic elevation. No additional elevation
prop or parallel token configuration is needed.

The private BIT `card` recipe reads the actual `CardProps`: only `variant` is
an exact code readback; `shadow`, `rounded`, padding, hover and consumer styles
remain review-only. Its fixed Figma specimen is not a rendered default Card or
a supported shadow planner. Source digests bind the named component/helper
source, not browser appearance. Follow the actual package guide and public
props for code, and inspect the selected theme when comparing pixels.

```tsx
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Button,
} from "@hua-labs/ui";

<Card>
  <CardHeader>
    <CardTitle>Card Title</CardTitle>
    <CardDescription>Card description goes here</CardDescription>
  </CardHeader>
  <CardContent>Main content area</CardContent>
  <CardFooter>
    <Button>Action</Button>
  </CardFooter>
</Card>;
```

**Features:**

- Compound component pattern for flexible composition
- Supports standard div attributes through its typed public contract
- Theme-aware through semantic CSS variables
- Customizable through `dot`, `classDot`, and `style`

### Icon

The public Icon component ships Phosphor and Iconsax registration routes. The
public-core profile defers `@hua-labs/ui/lucide`; the workspace registrar is not
a public-projection installation instruction. The retained root
`registerLucideResolver` API can accept a consumer-owned compatible resolver.
Without an available optional resolver or catalog binding, Icon falls back to
its verified Phosphor binding; unknown names show a diagnostic placeholder.

```tsx
import { Icon, IconProvider } from "@hua-labs/ui";

// Global configuration
<IconProvider set="phosphor" size={24} weight="regular">
  <App />
</IconProvider>;

// Usage
<Icon name="heart" />;
<Icon name="user" size={32} variant="primary" />;
<Icon name="loader" spin />;
<Icon name="check" variant="success" />;
<Icon name="star" pulse animated />;
<Icon
  name="heart"
  aria-label="Favorite"
  className="app-icon outline-offset-4"
  classDot="md:mt-8"
  dot="opacity-75"
  style={{ opacity: 0.9 }}
/>;
```

**Props:**

- `name` - Icon name (auto-normalized across providers)
- `size` - Icon size (number or string)
- `variant` - "default" | "primary" | "secondary" | "success" | "warning" | "error" | "muted" | "inherit"
- `provider` - Override icon provider ("phosphor" | "lucide" | "iconsax"); optional providers require a registered compatible resolver, not merely this prop
- `weight` - Phosphor weight ("thin" | "light" | "regular" | "bold" | "fill" | "duotone")
- `animated` - Smooth animation effect
- `pulse` - Pulse animation
- `spin` - Rotation animation
- `bounce` - Bounce animation

`className` applies to the outer span alongside any generated `classDot`
class. Load your stylesheet for app, CSS Module, or Tailwind classes. Icon
also resolves supported Dot utilities in `className` for compatibility.
The inline layers apply in order from the default and variant utilities
through legacy `className` utilities, wrapper size, `dot`, and explicit
`style`. The span's stylesheet classes follow the CSS cascade. For server
rendering with `classDot`, use the existing Dot CSS collection.

**Rendering and accessible names:**

- Icon and all status/emotion shortcuts forward an `HTMLSpanElement` ref. The
  wrapper exists before the parent mount effect. SSR and first hydration render
  a sized inline-flex placeholder; the SVG appears after the client effect.
- A nonempty `aria-label` gives the wrapper `role="img"`; the nested SVG stays
  hidden so there is one accessible image. Resolved icons without a label are
  decorative by default. Explicit `aria-hidden={true}` wins even with a label.
- A missing-name placeholder has an image role and diagnostic label unless
  explicitly hidden; provide a localized label when it conveys user meaning.
  It is a lookup failure, not proof that a requested provider loaded.
- Loading/Success/Error shortcuts have overridable Korean labels. They are
  images, not automatic live regions; the consumer owns status announcements.
- Text buttons should keep their icon decorative and name the action with text
  or the button's own accessible label. Icon is not a focusable control.
- `size` controls the SVG and wrapper; `dot` then `style` override the wrapper.
  Changing only wrapper width does not resize its SVG. `currentColor` follows
  the containing theme; a configured explicit provider color remains explicit.
- Optional registrar imports update existing mounted icons. Iconsax essential
  registration is not its full catalog; use the extended entry when required.
  Unsupported catalog bindings still fall back, even after registration.

```tsx
import { Icon } from "@hua-labs/ui";
import { getIconsaxIcon } from "@hua-labs/ui/icons";

export function IconActions() {
  const Add = getIconsaxIcon("Add");
  return (
    <>
      <button type="button">
        <Icon name="check" />
        Confirm
      </button>
      <Icon name="heart" aria-label="Favorite" />
      {Add && <Add role="img" aria-label="Add" width={24} height={24} />}
    </>
  );
}
```

The raw `icons`/`icons-bold` lookups return SVG components or null. They bypass
IconProvider and semantic aliases; the caller supplies SVG names, dimensions
and accessibility. These SVG components can render during SSR. This differs
from the client-filled semantic Icon wrapper. Physical screen-reader speech,
every glyph/variant and motion preference combination need separate evidence.

**Icon catalog:**

Exact provider bindings are published in the
[HUA Docs Icon guide](https://docs.hua-labs.com/docs/components/icon). Counts
and provider support are generated from source instead of duplicated here.

**Icon Aliases:**

```tsx
import { Icon } from "@hua-labs/ui";

// Normalized across providers
<Icon name="trash" />; // → phosphor: Trash, lucide: Trash2, iconsax: trash
<Icon name="settings" />; // → phosphor: Gear, lucide: Settings, iconsax: setting
<Icon name="user" />; // → phosphor: User, lucide: User, iconsax: profile
```

### Tabs (interactive entry)

The interactive entry exposes `className`, `dot`, `style`, and refs
on the Tabs root div, the TabsList div, the TabsTrigger button, and the
TabsContent panel div. TabsPills, TabsUnderline, and TabsCards use the same
root. Caller classes stay on each host alongside the generated Web classes.
With WebStylesProvider, eligible Dot includes responsive rules. Without it,
base Dot resolves inline. Explicit style keeps its existing precedence.

The default SDUI registry provides data-driven Tabs with tab labels,
values, content, and the selected variant. Use V1 `style.source` or
`style.tokens` on the Tabs node to style its outer div. For example,
`p-4 md:p-8` changes root padding with WebStylesProvider and the Web
stylesheet. The inline fallback keeps the base padding. The adapter creates
the list, triggers, and panels from the tab data.

Use matching trigger/panel values within each instance. Reusing those values in
another Tabs is supported: generated IDs are hydration-stable and instance-local.
Generated ID strings are not a selector API; use roles, refs or your own coherent
`id`/ARIA overrides when integrating with external elements.

```tsx
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@hua-labs/ui/interactive";

<Tabs defaultValue="overview">
  <TabsList aria-label="Project sections">
    <TabsTrigger value="overview">Overview</TabsTrigger>
    <TabsTrigger value="restricted" disabled>
      Restricted
    </TabsTrigger>
    <TabsTrigger value="activity">Activity</TabsTrigger>
  </TabsList>
  <TabsContent value="overview">Project overview</TabsContent>
  <TabsContent value="activity">Recent activity</TabsContent>
</Tabs>;
```

Horizontal Left/Right or vertical Up/Down and Home/End move focus and request
selection among enabled triggers only. `value` is controlled: `onValueChange`
requests an update but cannot override a parent that retains its selected value.
Without an initial value, the first enabled trigger is keyboard-reachable, but no
panel is implicitly selected. Inactive panels are unmounted.

External trigger click/focus/blur/hover callbacks and list key callbacks compose
with the internal behavior. Call `preventDefault()` in `onClick` or list
`onKeyDown` to cancel that activation/navigation. Explicit dot/style, ARIA and
tabIndex overrides remain caller-owned. Use the exported compound parts as direct
children as shown; arbitrary DOM wrappers are not an automatic value propagation
contract. Tabs are not links and do not navigate routes.

`TabsList` forwards its ref to the native tablist div. A stable callback ref stays
attached across ordinary selection/style rerenders of that same element; those
updates do not repeat caller mount setup such as initial focus or an observer.
Changing the ref or unmounting follows React's normal ref cleanup/attachment
lifecycle. This does not add an automatic initial-focus policy to Tabs.

### Modal

Modal dialog with initial focus, focus containment and return, Escape handling,
body scroll ownership, and inert/`aria-hidden` background isolation. The
consumer still owns the accessible name through `title`, `aria-label`, or
`aria-labelledby`.

```tsx
import { useState } from "react";
import { Button, Modal } from "@hua-labs/ui";

const [open, setOpen] = useState(false);

<Modal
  isOpen={open}
  onClose={() => setOpen(false)}
  title="Modal Title"
  description="Modal description"
>
  <p>Modal content</p>
  <Button onClick={() => setOpen(false)}>Close</Button>
</Modal>;
```

**Props:**

- `isOpen` - Controlled open state
- `onClose` - Close handler
- `title` - Modal title
- `description` - Modal description (optional)
- `children` - Modal content
- `size` - "sm" | "md" | "lg" | "xl" | "2xl" | "3xl"
- `closeOnOverlayClick` - Close on overlay click (default: true)
- `closable` - Show the close button (default: true)
- `showBackdrop` - Show the backdrop (default: true)

**Accessibility:**

- Closes on Escape key
- Applies `role="dialog"`, `aria-modal`, and title/description linkage
- Moves focus into the panel, contains Tab within the topmost modal, and returns focus to the prior element on close
- Isolates existing and late-added body siblings with `inert` and `aria-hidden` while the modal is open
- Locks body scrolling while open
- Physical assistive-technology conformance remains consumer-verified

Modal and Drawer share the same focus-candidate selection. Initial focus and
Tab wrapping skip negative-tabindex controls, native disabled controls
(including a disabled fieldset), `display:none` ancestors, hidden/collapsed
visibility, inert content and content inside a closed `details`. Candidates
are checked again on each Tab/focus-in event, so hiding a control changes
the next wrap target. Positive tabindex values precede ordinary controls;
equal priorities retain document order. Prefer the normal zero-tabindex order.

A visible `initialFocusRef` target can still have `tabIndex={-1}` for deliberate
programmatic focus. Tab from a target outside the sequential list moves to the
adjacent available control in that DOM direction, wrapping at the scope edge.
A programmatic container enters the first/last ordered candidate instead.
An explicitly focusable closed `details` element itself and its first summary remain
available; descendants in the closed content stay excluded. A hidden or
disabled requested target falls back to the first available candidate; a panel
without sequential candidates receives focus itself.

Named native radio inputs with the same form owner and DOM root contribute one
sequential stop: the available checked member, or the first available member
when none is checked. Separate forms and unnamed radios remain independent.
The trap recomputes that member after native arrow-key selection without
changing checked state itself. An explicit unchecked initial target remains
available; Tab can reach the adjacent checked member before leaving the group.
The actual focused node retains its DOM position even when a different member
represents the group's sequential stop. From an excluded unchecked member,
Tab/Shift+Tab use adjacent controls in that actual direction, skipping its own
unchecked representative as a neighbour and wrapping when none remains. This
also contains explicit focus on a member after an interleaved ordinary control.
The first direct `summary` of a `details` is included without an explicit
tabindex, including while closed. A second implicit summary and closed body
remain excluded; an explicit nonnegative tabindex retains native focusability.

This query-based light-DOM scope is not a complete native-widget tab-order
model. Unselected groups use the first available member for trapped boundary
entry rather than reproducing every browser's remembered entry member.
Mixed positive-tabindex radio groups, custom ARIA widgets, iframe/shadow focus
scopes and physical AT remain outside this evidence.

### Drawer

`Drawer`, `DrawerHeader`, and `DrawerContent` are exported from the root and
`@hua-labs/ui/overlay`. `DrawerFooter` is exported from the overlay entry.
Drawer is modal by default and uses the shared overlay contract for focus,
Escape, scroll, and background isolation. Set `modal={false}` for a non-modal
drawer; that mode omits `aria-modal`, focus containment, background isolation,
and scroll locking, and the consumer must provide an accessible name through
`aria-label` or `aria-labelledby`.

The public `className`, `dot`, and `style` props style the dialog panel.
Caller Dot resolves breakpoint utilities inline with or without
`WebStylesProvider`. It takes precedence over ordinary app classes, and
explicit `style` takes precedence over caller Dot.

```tsx
import { useRef, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
} from "@hua-labs/ui/overlay";

const [open, setOpen] = useState(false);
const triggerRef = useRef<HTMLButtonElement>(null);

<button
  ref={triggerRef}
  type="button"
  onClick={() => setOpen(true)}
>
  Open navigation
</button>
<Drawer
  isOpen={open}
  onClose={() => setOpen(false)}
  side="left"
  triggerRef={triggerRef}
  aria-labelledby="docs-drawer-title"
  aria-describedby="docs-drawer-description"
>
  <DrawerHeader className="outline-offset-4" dot="p-2" style={{ paddingLeft: 20 }}>
    <h2 id="docs-drawer-title">Navigation</h2>
    <p id="docs-drawer-description">Choose a documentation section.</p>
  </DrawerHeader>
  <DrawerContent dot="p-4">Drawer content</DrawerContent>
  <DrawerFooter dot="gap-2">Choose a section to continue.</DrawerFooter>
</Drawer>;
```

**Props:**

- `isOpen` - Controlled open state
- `onClose` - Close handler
- `side` - `left` | `right` | `top` | `bottom`
- `modal` - Use modal behavior (default: `true`) or preserve non-modal semantics
- `aria-label` / `aria-labelledby` - Consumer-owned accessible naming
- `aria-describedby` - Consumer-owned accessible description when rendered content exists

The Drawer does not accept `title` or `description` props. Render visible
headings and descriptions in `DrawerHeader` or `DrawerContent`, then point
`aria-labelledby` and `aria-describedby` at those elements (or use
`aria-label` when no visible heading is available).

The Drawer root styles the dialog panel. Each part's `className`, `dot`,
explicit `style`, and ref apply to its own div inside the dialog. Dot
resolves inline over the part defaults, and explicit style overrides
overlapping Dot values. Load your stylesheet for external classes.
Header styling applies to the row around the heading and close button.
The default header close button uses the Drawer close handler when no
header-specific handler is supplied, subject to the existing `closable`
and `showCloseButton` controls.

The default SDUI registry includes Drawer. Use the existing Drawer node and
V1 `style.tokens`. Header, Content, and Footer are React parts with no
default SDUI entries.

### DetailDrawer and TransactionDetailDrawer

In UI 4, use `DetailDrawer` from `@hua-labs/ui/data` for arbitrary records. Supply
`open`, `onClose`, a visible `title` and the body as children. Use
`headerContent` for context and `actions` for footer controls.

When upgrading from 3.x, rename the old `DetailDrawer` and `DetailDrawerProps`
to `TransactionDetailDrawer` and `TransactionDetailDrawerProps` on either
entry point to retain all preset props, including `summary` and `metadata`
even when you omit `transaction`. Prefer `@hua-labs/ui/data` for both.

The preset uses a localized transaction title when a transaction exists
and a neutral title otherwise. It respects a custom `title`
and associates that title with the dialog using an instance-local React ID. The
name remains present in empty, loading and populated states. `open`/`onClose`
remain controlled; no new lifecycle, fetching or focus owner is introduced.
The preset's default panel is a bounded flex column: the body scrolls between
non-shrinking header and action footer. Caller `className` and `dot` target
the Drawer panel div that carries the dialog role. Dot follows the panel defaults.
If you override the layout, keep the header, body and footer reachable.
Wrap large custom `actions` groups explicitly; the preset does not rewrite their
contents or guarantee arbitrary header/footer sizes fit a physical viewport.

```tsx
import { TransactionDetailDrawer } from "@hua-labs/ui/data";

<TransactionDetailDrawer
  open={open}
  onClose={() => setOpen(false)}
  title="Transaction details"
  transaction={transaction}
  className="outline-offset-4"
  dot="p-3"
  aria-describedby="transaction-description"
  summary={<p id="transaction-description">Read-only transaction record.</p>}
/>;
```

Explicit `aria-label` replaces the generated title association; explicit
`aria-labelledby` is forwarded and takes normal ARIA precedence over aria-label.
`aria-describedby` references caller-rendered content. Empty names, nonexistent
IDs and duplicate caller IDs remain caller errors, not a request to synthesize
another name. `title` is a string for visible/localized text; it is not the base
Drawer's prop and does not change other transaction-specific labels. Physical
screen-reader, complete table semantics and all dark-theme contrast remain
consumer verification requirements.

### Textarea and ColorPicker

```tsx
import { useState } from "react";
import { Textarea, ColorPicker } from "@hua-labs/ui/form";

function AppearanceFields() {
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#3b82f6");
  return (
    <>
      <label htmlFor="description">Description</label>
      <Textarea
        id="description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        rows={4}
        resize="vertical"
      />
      <fieldset>
        <legend>Accent color</legend>
        <ColorPicker value={color} onChange={setColor} />
      </fieldset>
    </>
  );
}
```

Textarea forwards native textarea attributes and its textarea ref, including
`value`/`defaultValue`, `rows`, `name`, `readOnly`, `disabled` and events.
Default/outline borders use semantic `--color-input` with 1px width.
Focus/blur callbacks compose with visual state. `error` forces
`aria-invalid=true`; otherwise false/"false" remain valid and
true/"true"/"grammar"/"spelling" keep their invalid meaning and original token.
State styling precedes `dot`, then explicit `style`; consumers own labels and
error descriptions. Native textarea behavior is not a validation engine.

ColorPicker requires a controlled `value` and `onChange`. Supported selected
values are six-digit `#RRGGBB` or `transparent`; unsupported parent values display
the existing `#3b82f6` fallback without emitting a change. The exact selected HEX
is displayed without an HSL round trip. Palette, valid HEX and HSL actions
propose a value; rejecting that proposal does not change the selected preview.
HSL editing precision is retained only for the matching selected color, including
achromatic hue edits. Incomplete HEX is a local invalid draft, emits no change,
and is cleared by a different external selection or a valid proposal.

Tailwind/Custom are native mode buttons with pressed state, not an ARIA tablist.
Swatches expose pressed selection and their shade names (50, 100…900). Hue is a
named native slider; HEX is a named text field with `aria-invalid`. Transparent
is selected through its palette button, not an alpha slider. All controls honor
`disabled`. The root div ref and `dot`/`style` are outer-layout controls, not
per-swatch slots. Use an enclosing fieldset/legend for application context.
The saturation/lightness square uses a matching HSL gradient and primary pointer
capture; native Saturation/Lightness ranges provide keyboard equivalents (see
the HSL plane section above). Packed pixel/pointer and Chromium touch-emulation
evidence does not certify physical touch/pen or assistive-technology devices.
No readOnly, alpha, arbitrary CSS color or automatic form-value submission API
is implied.

### Input

Text input with validation states and custom styling.

```tsx
import { Input, Label } from "@hua-labs/ui";

<div>
  <Label htmlFor="email">Email</Label>
  <Input
    id="email"
    type="email"
    placeholder="Enter your email"
    aria-invalid="true"
    aria-describedby="email-error"
    error
  />
  <p id="email-error">Invalid email</p>
</div>;
```

**Props:**

- All standard input attributes
- `error` - Error state (shows a red border)
- `success` - Success state (shows green border)
- `leftIcon` - Left icon element

### Alert

Alert component with semantic variants.

```tsx
import {
  Alert,
  AlertSuccess,
  AlertWarning,
  AlertError,
  AlertInfo,
} from "@hua-labs/ui";

<AlertSuccess>Operation successful</AlertSuccess>;
<AlertWarning>Warning message</AlertWarning>;
<AlertError>Error occurred</AlertError>;
<AlertInfo>Information message</AlertInfo>;

// Generic
<Alert variant="success">Custom alert</Alert>;
```

**Props:**

- `variant` - "success" | "warning" | "error" | "info"
- `title` - Alert title (optional)
- `children` - Alert content
- `icon` - Custom icon (optional)

Alert and its Success, Warning, Error and Info variants apply `className`,
`dot`, `style`, and the ref to the outer div. With `WebStylesProvider`,
`dot="p-4 md:p-8 hover:opacity-50"` applies the responsive padding and
hover opacity alongside app classes such as `className="outline-offset-4"`.
Base Dot and variant styles keep their inline priority. Without the provider,
Alert keeps its inline Dot behavior. Supply a role such as `status` or
`alert` when appropriate. The default SDUI registry provides Alert, and
V1 `style.tokens` style the same div.

The container supplies a solid one-pixel border without a host border reset.
Explicit `style` overrides inline Dot. A caller `style.border` owns the
physical border while present, including across variant changes. Withdrawing that shorthand
restores the current variant's semantic border rather than the glass fallback.
The existing radius, action and caller-owned close behavior stay independent.

### NumberInput event and mutation ownership

Import `NumberInput` from `@hua-labs/ui/form`. `value` is controlled;
`defaultValue` initializes local state. The forwarded ref is the text input,
not a wrapper. Focus/blur callbacks run once alongside internal focus styles.
ArrowUp/ArrowDown call the supplied key handler first; `preventDefault()` cancels
the built-in step. A non-canceling handler does not replace keyboard behavior.

`readOnly` preserves focus/read access but disables both step buttons and blocks
keyboard, typing and blur-clamp mutations. `disabled` retains native disabled
behavior. `showButtons={false}` applies to horizontal and vertical layouts.
Consumer-controlled values are not forced to accept a requested update.
This remains a text-backed stepper with numeric callbacks, not a native spinbutton
or a locale/partial-number editor; those broader semantics are not certified here.

In both NumberInput layouts, `dot` and `style` apply to the wrapper.
`className` applies to the text input with or without the Web provider.
Use it for ordinary Web CSS on that input. The step buttons retain their
existing styles. The input's inline defaults retain precedence over
normal class rules on the same property.

### Toast

Toast notification system with context provider.

`maxToasts` defaults to 5 and limits the queue when `addToast` updates it;
`<ToastProvider maxToasts={0}>` retains no entries from that update. The existing
positive-count behavior keeps the most recent entries. Changing the prop alone
does not clear the current queue; use `clearToasts()` for explicit removal.

`useToast()` returns `{ toasts, addToast, removeToast, clearToasts }`, not
`toast.success()`/`toast.error()`. `addToast({ type, message, ... })` returns
`void`; IDs are available from `toasts`. `duration: 0` keeps an item until
removal. Built-in action and close controls are non-submit buttons even when
the provider is nested in a form. An action invokes its callback without
automatically dismissing the item; a close starts its existing exit delay.
Consumer-supplied `Alert.action` elements keep their own button semantics.
`Alert` variants are visual: supply an appropriate `role`/`aria-live` for the
use case rather than assuming that every inline message is an announcement.

```tsx
import { Button, ToastProvider, useToast } from "@hua-labs/ui";
import "@hua-labs/ui/styles/toast.css";

// Wrap your app
<ToastProvider>
  <App />
</ToastProvider>;

// In component
function Component() {
  const { addToast } = useToast();

  const showToast = () => {
    addToast({
      type: "success",
      title: "Success",
      message: "Operation completed",
      duration: 3000,
    });
  };

  return <Button onClick={showToast}>Show Toast</Button>;
}
```

**Toast Options:**

- `type` - "success" | "warning" | "error" | "info"
- `title` - Optional toast title
- `message` - Toast message
- `duration` - Duration in ms (default: 5000; use 0 to disable automatic dismissal)
- `action` - Action button config

**Safe Hook:**

```tsx
// Use in components that might not have ToastProvider
const { addToast } = useToastSafe();
addToast({ type: "info", message: "Saved locally" });
```

**Visual slots and unstyled mode:**

`ToastProvider` exposes exactly eight visual slots: `container`, `item`,
`icon`, `content`, `title`, `message`, `action`, and `close`. Each accepts a
bounded `{ dot, className, style }` object through `slotProps`.

```tsx
<ToastProvider
  unstyled
  slotProps={{
    container: { className: "app-toast-stack" },
    item: {
      className: "app-toast",
      dot: "p-4 rounded-lg",
      style: {
        border: "1px solid var(--app-border)",
        backgroundColor: "var(--app-surface)",
      },
    },
    message: { className: "app-toast-message" },
    close: { className: "app-toast-close" },
  }}
>
  <App />
</ToastProvider>
```

Visual values merge in this order: library default, library visual state,
slot `dot`, then slot `style`. `unstyled` removes the library-owned visual
recipe and visual hover defaults, but it does not remove fixed container
placement, item/content structure, entrance and exit motion, queue limits,
timers, action and close behavior, or live-region semantics.

All rendered slots expose `data-slot`. Toast items additionally expose
`data-type="success|error|warning|info"` and truthful
`data-state="entering|open|closing"` hooks. These hooks identify state; they do
not change CSS cascade precedence. In styled mode, inline library declarations
still outrank ordinary class CSS, so use slot `dot`/`style`, or combine
`className` with `unstyled`, to replace those visuals. Responsive and
pseudo-state Dot strings are not introduced by this API.

### Badge

Status indicator badge.

```tsx
import { Badge } from "@hua-labs/ui";

<Badge>Default</Badge>;
<Badge variant="secondary">Active</Badge>;
<Badge variant="destructive">Blocked</Badge>;
<Badge variant="error">Failed</Badge>;
<Badge variant="outline">Outline</Badge>;
<Badge variant="glass">Glass</Badge>;
```

**Props:**

- `variant` - "default" | "secondary" | "destructive" | "error" | "outline" | "glass"
- `rounded` - "none" | "sm" | "md" | "lg" | "xl" | "full"
- `children` - Badge content

Badge applies `className`, `dot`, `style`, and the ref to its single div.
With `WebStylesProvider`, conditional Dot uses the Web compiler. For example,
`dot="p-4 md:p-8 border-white dark:border-gray-900 hover:opacity-50"` works
alongside an app-compiled `className="outline-offset-4"`. For supported
padding lengths, colors, opacity and box shadow, the conditional value can
update the existing inline style. Normal app rules for the same property
retain their place below inline declarations. Without the provider, Badge
uses its existing inline base Dot and the caller class.

CSS-wide conditional colors such as `inherit` have limited support
when a Badge already has an inline color. To supply a color from the
app, give an inherited custom property a color value and use a token
such as `dark:text-[var(--badge-tone)]`.

Mouse enter/leave and focus/blur callbacks run once alongside internal
visual state. State styles precede `dot`, then explicit `style`. Badge
uses a non-interactive div by default. Supply any role or focus behavior
needed by the consumer. The `--badge-*` variant variables require consumer
CSS. The default SDUI registry provides Badge on the same div for V1
`style.tokens`.

### Toggle and FeatureCard visual callbacks

```tsx
import { Toggle } from "@hua-labs/ui";
import { FeatureCard } from "@hua-labs/ui/data";

<Toggle label="Favorite" onPressedChange={(pressed) => console.log(pressed)} />;
<FeatureCard
  title="Fast setup"
  description="Ordinary content, not an implicit button."
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
  animated={false}
  onMouseEnter={() => console.log("feature entered")}
/>;
```

Toggle applies `className`, Dot and explicit `style` to its native
button in both WebStylesProvider modes. Explicit style wins over Dot.
The wrapper and description keep their own styles.

Toggle is a native toggle button with `aria-pressed`. Omit `pressed` for internal
state, or supply `pressed` and `onPressedChange` for controlled state. A controlled
owner may reject a change by keeping its value. Its existing click order is
pressed-state request, then `onClick`; focus/blur and mouse enter/leave callbacks
do not replace visual state updates. Disabled buttons retain native disabled
behavior.

FeatureCard is exported from `@hua-labs/ui/data` and `@hua-labs/ui/advanced`.
Its outer div receives `className`, `dot`, `style`, and the caller ref in both
WebStylesProvider modes. The caller class stays on that div during entrance.
Mouse enter and leave callbacks compose with the chosen hover effect.
Explicit `style` follows Dot and visual state.

The default Web SDUI registry supports V1 `style.tokens` on the outer div of
both `InfoCard` and `FeatureCard`.

### Progress

Progress bar with compound variants.

```tsx
import {
  Progress,
  ProgressSuccess,
  ProgressWarning,
  ProgressError,
  ProgressInfo,
  ProgressGroup,
} from "@hua-labs/ui";

<Progress value={60} max={100} label="Upload" description="Sending files" />;
<ProgressSuccess value={100} aria-label="Import" />;
<ProgressWarning value={50} aria-label="Storage migration" />;

// Group multiple progress bars
<ProgressGroup>
  <ProgressSuccess value={30} label="Images" />
  <ProgressWarning value={40} label="Documents" />
  <ProgressError value={20} label="Videos" />
</ProgressGroup>;
```

**Props:**

- `value` - Current value
- `max` - Maximum value (default: 100)
- `size` - "sm" | "md" | "lg"
- `variant` - "default" | "success" | "warning" | "error" | "info" | "glass"
- `showValue` - Show the current value

The outer element defaults to `role="progressbar"` with `aria-valuemin=0`,
`aria-valuemax=max` and the clamped `aria-valuenow`. The visible fill and percentage
use that same range. Non-finite values become zero; non-positive or non-finite
maxima fall back to 100. Omitting `value` means zero, **not indeterminate**.

Provide a meaningful `label`, `aria-label` or `aria-labelledby`; a percentage alone
does not name a task. `label` supplies the default accessible name and `description`
is linked with a hydration-stable ID. Explicit ARIA attributes/role remain caller
overrides; callers are responsible for keeping overridden range semantics coherent.
`className`, `dot`, and `style` apply to the outer progressbar on Progress
and its Success, Warning, Error and Info variants. The forwarded ref targets
the inner track. On ProgressGroup all three props and the ref target the group's
outer div. A Web class follows the normal cascade, and explicit style overrides
inline Dot in either WebStylesProvider mode. The default SDUI registry provides
Progress, whose V1 `style.tokens` apply to the same outer element.

Progress is read-only, not a focusable slider or an
automatic live-region announcer.

The track and semantic variants preserve optional `--progress-track`,
`--progress-success`, `--progress-warning`, `--progress-error`, and `--progress-info`
overrides. When absent, they fall back to the documented `--color-muted`,
`--color-success`, `--color-warning`, `--color-destructive`, and `--color-info`
theme tokens, then light-palette values. The default fill uses `--color-foreground`.
No private component-vars stylesheet is required. Define semantic theme tokens
for dark mode, as shown in [CSS Variables](#css-variables).

### Skeleton

Loading placeholders. Base variants share width/height, animation and visual
override props; composite layouts have fixed internal placeholder counts.

```tsx
import {
  Skeleton,
  SkeletonText,
  SkeletonCircle,
  SkeletonRectangle,
  SkeletonRounded,
  SkeletonCard,
  SkeletonAvatar,
  SkeletonImage,
  SkeletonUserProfile,
  SkeletonList,
  SkeletonTable,
} from "@hua-labs/ui";

<Skeleton width="100%" height={16} animation="pulse" />;
<SkeletonText width="75%" />;
<SkeletonCircle width={64} height={64} />;
<SkeletonRectangle width="100%" height={120} animation="wave" />;
<SkeletonRounded width="100%" height={120} animation="shimmer" />;
<SkeletonCard />;
<SkeletonAvatar />;
<SkeletonImage />;
<SkeletonUserProfile />;
<SkeletonList />;
<SkeletonTable />;
```

**Variants:**

- `Skeleton` - Base skeleton
- `SkeletonText` - One text-shaped placeholder; map multiple elements for lines
- `SkeletonCircle` - Circle skeleton
- `SkeletonRectangle` - Rectangle skeleton
- `SkeletonRounded` - Rounded rectangle skeleton
- `SkeletonCard` - Card skeleton
- `SkeletonAvatar` - Avatar skeleton
- `SkeletonImage` - Image skeleton
- `SkeletonUserProfile` - User profile skeleton
- `SkeletonList` - Fixed three-row placeholder layout
- `SkeletonTable` - Fixed four-column header and five placeholder rows (div layout)

`lines`, `size`, `items`, `rows` and `columns` are not Skeleton component props.
`className`, `dot`, `style`, and the ref target the placeholder div for
Skeleton and its single-shape variants. On composite layouts they target the
outer div. A Web class follows the normal cascade in either WebStylesProvider
mode. The default SDUI registry provides Skeleton, whose V1 `style.tokens`
apply to its placeholder div. Base dimensions accept numbers (pixels) or CSS
strings. Precedence remains variant/animation → dimensions → `dot` → explicit `style`.

Pulse and wave/shimmer include component-owned keyframes, without relying on
Tailwind to emit an animation utility. Wave and shimmer currently share one
gradient motion. Defaults stop under `prefers-reduced-motion: reduce`, including
server-rendered markup before hydration and changes to that preference. They
resume when the preference returns to normal. Explicit `style.animation`
remains consumer-owned; use `style={{ animation: "none" }}` for a static placeholder.
The component emits inline style/keyframe declarations; applications with a
restrictive style CSP must account for that existing styling model.

Skeletons do not fetch data or infer loading completion, accessible names or
live announcements. Put `aria-busy` on the actual content region, label any
consumer-owned status, hide decorative placeholders as appropriate, and replace
them with the real content when it is ready. A SkeletonTable is not a semantic
data table. Semantic colors still come from the application's theme variables.

### ThemeProvider

Theme context provider for dark/light mode.

```tsx
import { ThemeProvider, ThemeToggle, useTheme } from "@hua-labs/ui";

<ThemeProvider
  defaultTheme="system"
  storageKey="ui-theme"
  enableTransition={false}
>
  <ThemeToggle />
  <CustomThemeControl />
  <App />
</ThemeProvider>;

// Custom theme control
function CustomThemeControl() {
  const { theme, setTheme } = useTheme();

  return (
    <select
      value={theme}
      onChange={(event) =>
        setTheme(event.target.value as "light" | "dark" | "system")
      }
    >
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="system">System</option>
    </select>
  );
}
```

**Props:**

- `defaultTheme` - "light" | "dark" | "system" (default: "light")
- `storageKey` - localStorage key (default: "hua-ui-theme")
- `enableSystem` - Listen for system theme changes (default: true)
- `enableTransition` - Add `transition-colors duration-300` class names to the root (default: true; matching CSS is consumer-owned)
- `children` - App content

Use `ThemeProvider` and `useTheme` from `@hua-labs/ui/theme` when only theme
state is needed. `ThemeToggle` is a separate root export; render it **inside**
the provider. `useTheme` returns `theme`, `resolvedTheme`, `setTheme`, and
`toggleTheme`; outside a provider its compatibility fallback is system/light
with no-op controls, not an exception.

The first server/client render uses `defaultTheme` (dark resolves to dark;
system initially resolves to light). Saved preferences and media queries are
read after mount, preserving hydration consistency but not guaranteeing a
flash-free first paint. Only stored light/dark/system values are accepted;
invalid values are ignored without rewriting storage. If storage is denied or
full, explicit selection and toggle still work in memory; persistence across
reload is then unavailable. There is no cross-tab storage-event subscription.

With `enableSystem`, system selection follows the media query; otherwise it
resolves to light and never adds a `system` CSS class. Explicit light/dark
selection ignores later system changes. Media listeners are removed on
selection change/unmount. Disabling transitions or unmounting removes only
the transition classes added by this provider; pre-existing classes remain.
Theme root light/dark classes retain the last applied state after unmount.
Use a single document-root theme owner: nested providers are not isolated
theme scopes. `defaultTheme` is an initial preference, not a controlled value;
changing storageKey reads a valid saved value but does not reset selection if
none exists. Define the matching CSS/tokens in the consumer; this provider
does not install a palette or CSS transition implementation.

#### ThemeToggle interaction

`ThemeToggle` is exported from `@hua-labs/ui` and belongs inside a
`ThemeProvider`. Its `button`, `icon`, and `switch` variants use native buttons:
Enter/Space activate them, `disabled` blocks activation, and default
`type="button"` does not submit an enclosing form. Explicit `type="submit"`
is still supported. `onClick` runs once before the theme change;
`event.preventDefault()` cancels it. External focus/blur and mouse enter/leave
callbacks compose with internal focus/hover styling rather than replacing it.
The native button receives `className`, `dot`, and explicit `style` in all
three variants. This includes the switch track. Its thumb and icons keep
their own styles. Load your stylesheet for external Tailwind or CSS
classes. Visual state, caller Dot, then explicit style determine the
button's inline styles. With `WebStylesProvider`, conditional Dot such as
`w-12 md:w-16 hover:bg-red-500` applies to that same button. Explicit style
still wins. Without the provider, the button retains its inline Dot behavior.

Icon-only controls default to the accessible name `Toggle color theme`; the
switch variant has `role="switch"`, checked state from resolved dark mode,
and default name `Dark theme`. Supply `aria-label` or `aria-labelledby` for
localization. A button with `showLabel` uses its visible current-theme text.
The `label` object controls that visible text, not the icon/switch name.

This is a light/dark toggle, not a three-state selector: system preference
selects light on activation, light selects dark, and dark selects light.
Use the provider's `setTheme("system")` to return to system selection. The
resolved-dark switch state reflects appearance even when the preference is
system. Consumer CSS supplies color variables; adding an accessible name does
not certify contrast or physical assistive-technology behavior.

---

## Web Styles Migration

For the exact elements that receive web classes, Dot, and inline style, see
[Modal fullscreen root and dialog panel](#modal-surface-and-root-ownership)
and [AdvancedPageTransition and DotNav styling](#advanced-motion-and-navigation-style-hosts).
The latter also documents DotNav's default Web SDUI support.

### Historical published baseline: UI 2.4.1 and Dot 0.3.0

Keep the existing inline route for a published installation. Import the UI root,
then apply a stable `dot` string and keep runtime measurements in `style`.
For an independently installed CSS rule, use `className` only on components
that declare it. Dot's existing `/class` route supports CSS generation with a
host-owned stylesheet; the published Dot has no `./authoring` subpath.

```tsx
import { Box } from "@hua-labs/ui";

export function Preview({ width }: { width: number }) {
  return (
    <Box dot="p-4" style={{ width }}>
      Preview
    </Box>
  );
}
```

### Upgrading a published UI 2.4.1 / Dot 0.3.0 consumer

Keep the existing UI and Dot versions and
its lockfile until a compatible pair has been selected for your project.

1. **Set the runtime first.** For the selected migration, use Node
   `^24.22.3 || ^26.13.1` for dependency installation, CI, build and Web SSR.
   Check the installed package manifests before resolving the pair. Use React
   and React DOM 19 or later for the Web host. In strict installation on
   Node 22, the old pair installed and the upgrade failed with
   `EBADENGINE`.
2. **Make the compatible Dot version available before upgrading UI.** Choose
   the reviewed versions for your registry. An app using default Dot settings
   can upgrade UI alone when its manifest requires the compatible Dot version.
   npm can keep the old root Dot and install the required version under UI.
   If your app calls `createDotConfig` and expects UI to use that configuration,
   upgrade UI and Dot in the same lockfile update and verify that both resolve
   the same Dot copy. In the paired candidate test, a root `rounded-lg` setting
   of 31px produced 31px in Box SSR.

   Run one command for your app. For default Dot settings, upgrade UI:

   ```sh
   npm install --save-exact "@hua-labs/ui@${UI_VERSION:?Set the selected UI version}" --engine-strict
   ```

   For shared project Dot configuration, upgrade UI and Dot together:

   ```sh
   npm install --save-exact "@hua-labs/ui@${UI_VERSION:?Set the selected UI version}" "@hua-labs/dot@${DOT_VERSION:?Set the selected Dot version}" --engine-strict
   ```

   Inspect the resolved tree with `npm ls @hua-labs/ui @hua-labs/dot --all`
   and smoke-check `node --input-type=module -e 'await import("@hua-labs/ui")'`
   from the installed project before enabling the provider.

3. **Check unchanged JSX before opting in to Web CSS.** In the installed
   Chromium comparison on Node 24.22.3 and React 19.2.0, Box and Button with
   `dot="p-4"` and `style={{ width: 123 }}`
   still produced 16px padding and 123px width without the provider. Keep
   runtime dimensions in `style` and keep existing CSS classes on components
   that declare `className`. The previous default Button shadow became
   `none`. To retain an exact old shadow, set `style={{ boxShadow: previousShadow }}`
   using the shadow value for that Button in your theme. Leave it unset to use
   the new default. Verify the result in the browser.

If you opt in after those checks, use the stylesheet and provider setup below.

### Web CSS in UI 3.1 and 4

On a Web host with React 19, verify the installed tarball exports
`@hua-labs/ui/styles/web.css` and that the root exports `WebStylesProvider`.
Import the stylesheet once and mount the provider around the same tree on the
server and client. Configure project Dot tokens before rendering in both.
For a Tailwind v4 consumer, declare `@layer theme, base, hua-ui, components,
utilities;` before imports when that order is desired.

```tsx
import "@hua-labs/ui/styles/web.css";
import { Box, WebStylesProvider } from "@hua-labs/ui";

export function Preview({ width }: { width: number }) {
  return (
    <WebStylesProvider>
      <Box dot="p-4 md:p-8" style={{ width }}>
        Preview
      </Box>
    </WebStylesProvider>
  );
}
```

| Surface                                               | Web CSS contract                                                                                                                                                                                         |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button                                                | Packaged defaults with Browser states. The workspace-only isolated setup uses `styles/button.css` with root `ButtonStylesProvider`. Existing `classDot`, `unstyled`, and explicit styles keep their individual contracts. |
| Stack, Container, Grid                                | Packaged layout rules. The workspace-only isolated setup uses `styles/layout.css` with root `LayoutStylesProvider`. Custom Grid viewport policies emit scoped rules. Order-sensitive shorthands use the inline merge.     |
| Box, Text, Pressable                                  | Browser CSS resources compile `classDot` and `dot`; `dot` follows the component defaults and `classDot` layer. Retain Text's element and Pressable's native control behavior and mobile target size.       |
| Input, Textarea, and Card parts                       | Shared recipes move supported defaults and states into CSS. Pass the existing host props and explicit values; shared fields retain `data-hua-web-field`. Check each Card part's own props.                 |
| Select                                                | The native select keeps its form and picker. The provider emits its web recipe and responsive `dot` rules. Keep explicit values in `style`.                                                                |
| Tabs and Pagination                                   | Shared defaults and responsive Dot rules apply to their existing parts. Keep controlled values, keyboard handling, and original trigger/panel identity.                                                    |
| [Popover](#popover-trigger-and-focus-ownership)       | Wrapper `dot` and panel `contentDot` support responsive CSS. Keep measured placement and explicit overrides in `style` or `contentStyle`.                                                                  |
| Tooltip                                               | Wrapper `dot` supports responsive CSS, and ordinary `className` stays on the wrapper. Keep explicit wrapper overrides in `style`. The tooltip measures its position on the existing trigger.               |
| Modal, Drawer, BottomSheet, ConfirmModal and Checkbox | Keep the declared state, event, focus and appearance contracts. Shared control/recipe changes do not make every overlay prop or Checkbox part a CSS-class extension.                                       |

Preserve caller `style`, including CSS variables, dynamic dimensions, and explicit
property clears. Important utilities, order-sensitive shorthands and unsupported
inline cases retain their component compatibility paths. Earlier inline behavior
remains available outside the provider. Do not remove a caller style broadly
when moving stable utilities to a class. This is Web adoption; React Native and
Flutter keep their target APIs. Check the packed stylesheet imports (including
relative CSS dependencies), responsive behavior and inline precedence in a real
consumer. Streaming, CSP and unfamiliar targets need their own host checks.

Start agent discovery with the [installed agent guide](./AI_GUIDE.md).
Check Dot MCP's `tools/list`. Published `dot-mcp@0.2.0` offers completion
and resolution; the platform CSS and transform tools require a selected adapter
that lists them. Their output never installs CSS.
The separate private UI MCP can describe its own reviewed artifact and import
surfaces. Neither tool checks your rendered styles or proves npm release readiness.

### Choose the style owner before editing

Do not mechanically rename `className` or delete all `style` objects.

| Existing input                                                   | Candidate migration                                                                         | Retain / verify                                                                                              |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Supported static `style={dot("p-4")}` on a UI component          | Its declared `dot="p-4"`; add supported responsive/state tokens only when intended          | Provider + CSS route below; computed styles, focus and controlled state                                      |
| Ordinary DOM `<div>`                                             | Existing CSS/CSS Module, or `className={dotClass("p-4 md:p-8")}` from `@hua-labs/dot/class` | DOM has no UI `dot` prop; class CSS must reach the response/browser                                          |
| UI `className`                                                   | Keep opaque CSS only where the component's selected declarations expose it                  | Box, Button, Input, Textarea, Label and Select support it. Check other components individually.              |
| Existing UI `classDot`                                           | Preserve it where declared; move only supported static utilities to `dot`                   | Not a universal prop or an external CSS class; `dot` follows its compatibility layer                         |
| Measurement, user state, CSS variable or explicit property clear | Keep explicit `style`, for example `style={{ width }}`                                      | Normal inline precedence; important/order-sensitive/null/empty compatibility paths remain component-specific |

```tsx
// Before: retain this route for the selected historical published installation.
import { dot } from "@hua-labs/dot";
import { Box } from "@hua-labs/ui";

<Box style={{ ...dot("p-4"), width: measuredWidth }}>Preview</Box>;

// After: only inside the verified WebStylesProvider + CSS setup.
<Box classDot="p-2" dot="p-4 md:p-8 w-64" style={{ width: measuredWidth }}>
  Preview
</Box>;
```

The after-example deliberately keeps a compatibility layer and a dynamic override.
At default tokens its padding is 16px/32px at 390px/1024px; its explicit width wins
normal `w-64`. A different configured token map changes these expected values.
Keep existing CSS modules and external classes; a successful Dot parse is not
proof of browser cascade or component extension support.

`Input` and `Textarea` attach `className` to the native field. An `Input` with
`leftIcon` keeps its separate wrapper. With the provider and the layer order
shown below, normal Tailwind utilities override conflicting layered UI
defaults and Dot rules. A normal explicit inline `style` still wins. Outside
the provider, the field still receives its class and existing inline defaults
and Dot styles. A normal class rule does not override those inline declarations.
Use `dot` or SDUI V1 `style.tokens` for portable style intent.

Import `Label` from `@hua-labs/ui` or `@hua-labs/ui/form`. Its native
`<label>` receives `dot`, `className`, `style`, `htmlFor`, and the ref.

```tsx
<Label htmlFor="email" dot="md:text-xl hover:text-blue-500" className="underline">
  Email
</Label>
<Input id="email" type="email" />
```

With `WebStylesProvider` and the package stylesheet, this label grows from
14px to 20px at the default `md` breakpoint and changes color on hover.
The app supplies the underline. Current-major inline defaults, display
states and base Dot keep priority over ordinary conflicting app rules.
Eligible conditional Dot updates those values and explicit inline `style`
still wins. Without the provider, Label keeps the existing inline base
and state styles and the caller's class. The default SDUI V1 registry uses
this Label and resolves `style.tokens` through the same Dot path.

For responsive padding that mixes a shorthand with side declarations, use
an expandable numeric shorthand such as `p-4 md:p-8`. An inline side
declaration keeps priority over a conditional shorthand such as
`md:p-[var(--field-pad)]`. An inline shorthand such as
`p-[var(--field-pad)]` also keeps priority over conditional side declarations.
If `--field-pad` is a single length, use axis tokens so each side can
participate in the responsive cascade:

- `p-4 md:px-[var(--field-pad)] md:py-[var(--field-pad)]` applies the
  variable at `md` to all sides.
- `px-[var(--field-pad)] py-[var(--field-pad)] md:pl-8` sets a variable
  base and overrides only the left side at `md`.

An explicit `style={{ paddingLeft: 11 }}` still wins on the left.

`Select` puts the caller class on the native `<select>`. In the current
major, mixed `dot="p-4 md:mt-8"` and app `className="pl-[7px]"` keep 16px
left padding. With the provider, the independent top margin reaches 32px
at `md`. Without the provider it stays unset. Explicit inline padding
keeps priority, and `revert-layer` retains the existing rollback path.
With no caller class, eligible Dot uses the provider's CSS layers. See
[Mixing Dot and app classes on Select](#mixing-dot-and-app-classes-on-select)
for the next-major difference. The wrapper, indicator, and picker keep
their own styling.

### Web host and SSR setup

Import `@hua-labs/ui/styles/web.css` once per host. It imports `button.css`,
`layout.css` and `primitives.css` relatively; all must be in the selected archive.
It is not the application theme/reset, nor every optional feature stylesheet.
Keep semantic `--color-*` variables, the existing reset and needed feature CSS.
For Tailwind v4, put the chosen layer order **before** imports, for example
`@layer theme, base, hua-ui, components, utilities;`. Do not add Tailwind solely
for this migration.

A Next App Router host can keep its client boundary small:

```tsx
// app/providers.tsx
"use client";
import { WebStylesProvider } from "@hua-labs/ui";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <WebStylesProvider>{children}</WebStylesProvider>;
}
```

```tsx
// app/layout.tsx (server entry)
import "@hua-labs/ui/styles/web.css";
import "./globals.css";
import { Providers } from "./providers";
import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

Use React 19 on both server/client with the same initial props and Dot configuration.
UI's supported compiled rules are React stylesheet resources (`href`/`precedence`)
emitted by the provider's component path. Include the server output; do not strip
those styles or substitute a client-only provider tree. This does not configure a
framework's CSP nonce or certify every streaming host.

Bare DOM `dotClass` has a different SSR owner. The UI provider does **not** collect
its CSS. In Node SSR, wrap the actual render in the existing request scope and
include both returned HTML and CSS in that response:

<!-- m1082-dom-ssr -->

```tsx
import { renderToString } from "react-dom/server";
import { dotClass, dotRunInScopeAsync } from "@hua-labs/dot/class";

export async function renderDomExample() {
  return dotRunInScopeAsync(() =>
    renderToString(
      <div data-example="dom-class" className={dotClass("p-4 md:p-8")}>
        DOM class
      </div>,
    ),
  );
}
// const { result: html, css } = await renderDomExample();
// Include css in this response's stylesheet and html in its root.
```

Do not use global `dotReset`/`dotFlush` across overlapping requests. Configure
`createDotConfig`/`syncClassConfig` once before requests; configuration is not
request-local. `dotRunInScopeAsync` uses Node AsyncLocalStorage; environments
without `process.getBuiltinModule` lack that concurrent isolation guarantee.
See Dot's installed Detailed Guide, “Request scopes and configuration”. The
snippet is plain React Node SSR, not a universal Next streaming integration;
keep ordinary CSS for DOM when the host has no scoped collector integration.

### Copyable workspace consumer

This standalone component is also the source rendered and copied at
`apps/hua-docs/tests/ui-browser/app/showcase/web-styles-migration` (`/showcase/web-styles-migration`
when running `pnpm --filter hua-docs dev:ui-browser`). It uses DOM CSS rather than hiding
a missing DOM SSR collector. Keep the CSS module beside it. The source files are
platform examples, not extra files promised inside the UI tarball.

<!-- m1082-copy-tsx -->

```tsx
"use client";

import { useState } from "react";
import { Box, Button, WebStylesProvider } from "@hua-labs/ui";
import "@hua-labs/ui/styles/web.css";
import styles from "./migration-example.module.css";

export function StylesMigrationExample() {
  const [width, setWidth] = useState(120);
  return (
    <WebStylesProvider>
      <Box as="section" aria-label="Web styles migration" dot="p-4 md:p-8">
        <h2 className={styles.heading}>One Web tree, two style owners</h2>
        <p className={styles.note}>Ordinary CSS stays ordinary CSS.</p>
        <Box
          data-example="measured"
          classDot="p-2"
          dot="p-4 md:p-8 w-64 bg-[#2563eb] text-white"
          style={{ width }}
        >
          {width}px
        </Box>
        <Button
          type="button"
          dot="mt-4"
          onClick={() => setWidth((current) => (current === 120 ? 180 : 120))}
        >
          Change measured width
        </Button>
      </Box>
    </WebStylesProvider>
  );
}
```

<!-- m1082-copy-css -->

```css
.heading {
  font-size: 18px;
  font-weight: 700;
}

.note {
  border-left: 3px solid #0e7490;
  padding-left: 8px;
  letter-spacing: 0.5px;
}
```

### Manifest and MCP selection ledger

The original migration snapshot was platform `011cc19f905cc72646affb8bdc9330653d1beb3f`;
the patched internal Node policy below is based on `0514ced7bc82db24047540ce4e17e6432dc0d292`.
M1156 aligns the private Motion MCP row to the same policy from source `d9ff883f2f6619e36bfa89dfdfe2b1c0dc1b5c36`.
Package versions below are **manifest facts, not selected next npm versions**.
Each row comes from `packages/<directory>/package.json` (`hua-ui`, `hua-dot`,
`hua-dot-aot`, `hua-dot-mcp`, `hua-dot-lsp`, `hua-ui-mcp`, `hua-motion-mcp`,
`hua-i18n-mcp`). UI's provider is exported by `packages/hua-ui/src/index.ts`;
its packaged CSS dependencies are in `packages/hua-ui/src/styles/web.css`.
M1152/#3124 recorded historical registry consumption of UI 2.4.1, Dot 0.3.0 and
Dot MCP 0.2.0. Those pins are separate artifacts, not proof that the numerically
older workspace manifests below have been published or can overwrite them.
Re-read the selected archive's manifest/DTS rather than assuming `latest`.

| Source package                                | Source version                        | Declared host / relevant exports                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@hua-labs/ui`                                | `2.3.1`                               | Node `^24.22.3 \|\| ^26.13.1`; React `>=19.0.0`; React DOM peer `>=19.0.0` is manifest-optional but needed for the Web DOM/SSR host. Root Web export plus `react-native` condition; explicit `/native`; focused Web `/form`, `/overlay`, `/feedback`, `/interactive`, `/navigation`, `/data`. `/styles/web.css` points to `src/styles/web.css`; root exports `WebStylesProvider`. |
| `@hua-labs/dot`                               | `0.2.0`                               | Node `^24.22.3 \|\| ^26.13.1`, no React peer. Root plus `/native`, `/flutter`, `/class`, `/authoring`, `/codegen`; `dot-codegen` bin. Published 0.3.0 in the M1152 baseline did not expose `/authoring`.                                                                                                                                                                          |
| `@hua-labs/dot-aot`                           | `0.1.1`                               | Node `^24.22.3 \|\| ^26.13.1`; Vite peer `>=5.0.0`. Optional build integration, not required for UI `dot`.                                                                                                                                                                                                                                                                        |
| `@hua-labs/dot-mcp` / `@hua-labs/dot-lsp`     | `0.1.1` / `0.1.1`                     | Both declare Node `^24.22.3 \|\| ^26.13.1`; bins `dot-mcp` / `dot-lsp`. Separate CLIs, not UI exports.                                                                                                                                                                                                                                                                            |
| `@hua-labs/ui-mcp`                            | `0.0.0-private.0`                     | `private:true`, bin `hua-ui-mcp`, Node `^24.22.3 \|\| ^26.13.1`, matching its UI/Dot dependency closure.                                                                                                                                                                                                                                                                          |
| `@hua-labs/motion-mcp` / `@hua-labs/i18n-mcp` | `0.0.0-private.0` / `0.0.0-private.0` | Both private. Declared Node ranges `^24.22.3 \|\| ^26.13.1` / `^22.13.0 \|\| >=24`; check dependency closure as well, not just CLI syntax.                                                                                                                                                                                                                                        |

For the combined UI/Dot candidate, use a runtime satisfying the **whole dependency
closure**. The six UI/Dot packages above now select `^24.22.3 || ^26.13.1`
for the internal candidate, following the [November 11 security releases](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases/).
This excludes earlier patches, other major lines and prereleases; `>=24` is not
equivalent. Package-manager refusal requires engine enforcement (for example
`engine-strict=true`); no independent runtime startup gate is claimed. The
representative source consumer uses React 19.2.4/Node 24.22.3; the packed Node
24.22.3 and 26.13.1 checks do not establish every allowed peer/patch combination.
Native/Flutter export presence does not establish Web CSS support on those hosts.

| Selected adapter                  | Useful discovery / task boundary                                                                                                                                                        | Not established by a successful tool call                                                        |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Historical pinned `dot-mcp@0.2.0` | Follow its installed `tools/list` and schema, e.g. completion's `partial`/`limit` and token resolution                                                                                  | Candidate authoring/project configuration, CSS/AOT tools or current UI props                     |
| Candidate Dot MCP                 | After `tools/list`, use advertised `dot_discover`, `dot_css`, `dot_aot_transform`, completion or resolution for that artifact; read its installed guide                                 | Installing emitted CSS, component rendering, a universal response wrapper, or a fixed tool count |
| Private UI MCP                    | Trusted reviewed installed-authority digest → installed catalog resource → discovery/import surfaces/icon facts/usage validation; keep expected version/catalog/design digests together | Full prop/state/provider/SSR/browser validation or public release authority                      |
| Private motion MCP                | Discover selected motion APIs, timelines and easing; follow its installed schema                                                                                                        | UI CSS cascade/layout, DOM execution or deployment                                               |
| Private i18n MCP                  | Discover selected translation/formatting/loading/lint operations                                                                                                                        | Executing application loaders, rendering UI, safe markup or deployment                           |

MCP server packages and their release corrections have a separate owner. This
migration guide does not edit their manifests/handlers or prescribe a tool count.
Use the installed adapter's own README/Detailed Guide and actual registration;
MCP is optional for a human consumer. A digest mismatch is a stop condition, not
permission to recompute a trusted seal from unreviewed local bytes.

### Installed MCP replies and internal BIT example

The agent entry begins with the installed catalog and the returned Box example.
MCP notation here describes tool inputs/results, not UI JavaScript imports.
Read actual installed schemas and stop on errors; these are selected internal
candidate observations, not a universal wrapper or public release promise.

For the UI tool result, parse `JSON.parse(result.content[0].text)` and check `ok`.
The returned `webStyles` identifies `provider.import` (`@hua-labs/ui`),
`provider.export` (`WebStylesProvider`), `stylesheet`
(`@hua-labs/ui/styles/web.css`), and `guide`
(`DETAILED_GUIDE.md#web-styles-migration`), plus `component`, `dom` and `preserve`.
The installed Box-example candidate additionally supplies `webStyles.boxExample`;
follow its imports/JSX/`cssPreview` rather than inventing an example identifier.
An earlier installed candidate returned the Box example as `component` text, with
no separate example ID or `boxExample`. Its measured discovery input was:

```js
// Use this installation's catalog values, not captured version/hash constants.
ui_discover({
  expectedUiVersion,
  expectedCatalogDigest,
  expectedDesignAuthorityDigest,
  target: "web",
  surface: "@hua-labs/ui/styles/web.css",
  includeLimitations: true,
});
```

That earlier shape leads through its returned `guide` and provider/stylesheet
fields; the newer Box route in the agent entry uses `surface: "@hua-labs/ui"`
and `limit: 1`. Do not mix fields from two installed cohorts. Installed SSR
evidence retained responsive static padding and numeric inline `width:123px`
together; it did not establish browser cascade or a reusable class-name constant.

For the candidate Dot adapter, `dot_discover({})` exposes
`result.structuredContent.data.webAuthoring`. The ordinary DOM example is
`dot_css({ input: "p-4 md:p-8 hover:bg-gray-100" })`; check
`result.structuredContent.ok`, then use `data.className` on the element and load
`data.css` into the host stylesheet. This example includes hover; the Box
`cssPreview` uses its own returned input. Pass matching `projectConfig` when used.
Do not replace the UI Box's provider-owned class with the DOM preview class.

The pinned public `dot-mcp@0.2.0` instead supports
`dot_complete({ partial: "p-" })` and `dot_resolve({ input: "p-4" })` here.
Their `result.content[0].text` contains JSON: completion returns suggestions;
resolution returns a style object (for example padding), not a CSS class/sheet.
Do not read a candidate `data` envelope or infer `dot_css` from those replies.

**Internal BIT, separate from public UI/Dot.** With the installed read-only BIT
adapter, the source-catalog query is:

```js
bit_components({
  schema: "hua-bit-component-usage.v1",
  method: "get",
  component: "CodeBlock",
});
```

The checked reply has `writes: "none"`, `evidence: "declared-source-catalog"`,
`status: "found"`, and `result.canonicalId: "hua.ui.component.code-block"`.
It declares `CodeBlock` from `@hua-labs/ui/data`, Default/Compact × Light/Dark
specimens, and exact `variant`/`theme` recipe mappings. Runtime features such as
syntax highlighting, clipboard feedback and inherited compact typography remain
review/runtime-only, not Figma readback. The optional `method: "describe"` or
`resources/read` URI `bit://component-usage` describes the shared usage contract.
The checked Pan describe change only updated its CodeBlock registration wording;
Pan's compact-code-block remains an application composition of the public UI
component, not a different npm component.

These prior BIT source/stdio observations are not live Figma inspection, current
combined-cohort acceptance or release authority. No Figma write is exposed by
this lookup; keep unknown native/pixel state unknown and use the separate owner
for any authorized host observation.

### Migration release checklist

These are ordered **gates**, not a publish command or a release policy decision.
No public projection, version bump, npm publication or production switch is
performed by following this documentation task.

1. **Source:** select the reviewed platform commit/tree, public-surface profile
   and dependency closure. Regenerate only the affected documentation owners:
   `pnpm generate:docs --package hua-ui` and `--package hua-dot`. Run
   `pnpm generate:docs:validate --package hua-ui` and `--package hua-dot`; preserve
   existing historical public-profile classifications, rather than replacing
   them with candidate totals. Generated README, AI YAML and UI `AI_GUIDE.md`
   come from `doc.yaml`; Detailed Guides and the consumer example remain authored.
2. **Tarball:** an authorized package owner builds/packs the selected source.
   Record archive SHA/integrity and inspect actual `package.json`, emitted DTS,
   `files` and `exports`. Check `web.css` and **all three relative imports**,
   provider export, declared feature CSS, Dot `/class` and candidate `/authoring`.
   `workspace:` resolution and local source aliases are not clean-install proof.
3. **Installed consumer:** install those exact archives into a disposable project,
   not an app still resolving workspace source. Check Node/React peers and resolved
   import paths, then SSR + hydration and computed narrow/wide styles, dynamic
   width/inline precedence and required interactions. Keep missing CSS/CSP/host
   failures as failures. The source showcase below is only the earlier source gate.
4. **Installed MCP:** only for the selected adapters, inspect `tools/list` from
   the installed entry and make a representative call under its actual schema.
   Obtain UI's expected installed-authority digest from the reviewed pack result.
   Source registration, discovery and valid generated CSS do not replace the
   consumer test in step 3. No need to start unrelated adapters for a CSS migration.
5. **Public selection (still a decision):** name projection source/target, next
   package versions (including compatibility/deprecation), dependency closure,
   supported React matrix, selected adapters/private distribution and
   rollback artifacts. The internal patched Node range above is already selected;
   public versioning/projection and adoption remain separate decisions. A proposal
   is to keep provider adoption opt-in and retain
   `classDot`, opaque CSS and explicit `style` until a separately reviewed breaking
   decision. This is a proposal, not an approved release schedule/default flip.

Preserve the previous lockfile/archive/CSS/provider selection for a consumer
rollback. Do not delete source evidence or reset unrelated work to try a release.

## Style System

### dot() Function and dot Prop

```tsx
import { dot } from "@hua-labs/dot";
import { Button, Card } from "@hua-labs/ui";

// Convert tokens to CSSProperties
dot("p-4 rounded-lg bg-primary-500");
// → { padding: '1rem', borderRadius: '0.5rem', backgroundColor: '#2b6cd6' }

// Component dot prop (use only on components whose public contract documents it)
<Button dot="px-4 py-2 text-lg">Submit</Button>;
<Card dot="p-6 rounded-xl shadow-lg">Content</Card>;
```

The public package boundary and runtime matrix above define where the Web and
React Native style contracts apply.

### dotVariants and dotMap

```tsx
import { dotVariants, dotMap } from "@hua-labs/dot";

// Variant-based styles (replaces CVA)
const buttonStyles = dotVariants({
  base: "inline-flex items-center justify-center rounded-md",
  variants: {
    variant: {
      primary: "bg-primary-500 text-white",
      outline: "border border-gray-300",
    },
    size: {
      sm: "text-sm px-3 py-1.5",
      md: "text-base px-4 py-2",
    },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

// State-based styles (hover, focus, active)
const interactiveStyles = dotMap(
  "bg-gray-100 hover:bg-gray-200 focus:ring-2 focus:ring-primary-500 active:bg-gray-300",
);
// → { base, hover, focus, active }
```

### CSS Variables

HUA UI and bare semantic dot tokens use `--color-*` CSS variables. Define them
in plain CSS; no Tailwind processing is required:

```css
:root {
  --color-primary: #2b6cd6;
  --color-primary-foreground: #ffffff;
  --color-secondary: #dae2e5;
  --color-secondary-foreground: #0a161a;
  --color-destructive: #ca2c22;
  --color-destructive-foreground: #ffffff;
  --color-muted: #dae2e5;
  --color-muted-foreground: #62757b;
  --color-accent: #e7f0ff;
  --color-accent-foreground: #1e54a8;
  --color-card: #ffffff;
  --color-card-foreground: #0a161a;
  --color-popover: #ffffff;
  --color-popover-foreground: #0a161a;
  --color-background: #eaf1f3;
  --color-foreground: #0a161a;
  --color-border: #bac6ca;
  --color-input: #bac6ca;
  --color-ring: #2b6cd6;
  --color-success: #00874c;
  --color-success-foreground: #ffffff;
  --color-warning: #be7b00;
  --color-warning-foreground: #ffffff;
  --color-info: #0079b1;
  --color-info-foreground: #ffffff;
}

.dark {
  --color-primary: #4988f4;
  --color-primary-foreground: #ffffff;
  --color-secondary: #1e2b30;
  --color-secondary-foreground: #eaf1f3;
  --color-destructive: #ea4e3e;
  --color-destructive-foreground: #ffffff;
  --color-muted: #1e2b30;
  --color-muted-foreground: #7c9096;
  --color-accent: #010a1c;
  --color-accent-foreground: #d1e1ff;
  --color-card: #121418;
  --color-card-foreground: #eaf1f3;
  --color-popover: #121418;
  --color-popover-foreground: #eaf1f3;
  --color-background: #080a0e;
  --color-foreground: #eaf1f3;
  --color-border: #334247;
  --color-input: #334247;
  --color-ring: #4988f4;
  --color-success: #0fa65f;
  --color-success-foreground: #ffffff;
  --color-warning: #da9838;
  --color-warning-foreground: #0a161a;
  --color-info: #0095d9;
  --color-info-foreground: #ffffff;
}
```

`ThemeProvider` toggles `light` or `dark` on the document root and persists the
selection. It does not inject these variables. If `enableTransition` remains
enabled without Tailwind, define the matching transition classes yourself or
set `enableTransition={false}`.

### Semantic theme foundation preview (platform-workspace-only)

The server-safe `@hua-labs/ui/theme/foundation` entry is a preview source
contract, not a published-package import. It documents the semantic token
names and produces deterministic projections without importing React,
`ThemeProvider`, or renderer code. The closed layers resolve in this order:
base preset → `brand` overrides → `app` overrides, with the app value winning
when both layers provide a token. Omitted overrides retain the base value and
unknown token names throw before a projection is returned.

`getThemeFoundationCssVars` and `getThemeFoundationProjection` expose resolved
`--color-*` values for light or dark mode. `getThemeFoundationLayerCssVars`
projects sparse `--hua-ui-brand-*` or `--hua-ui-app-*` values, while
`getThemeFoundationResolvedCssVars` emits `--hua-ui-semantic-*` fallback
expressions. `stringifyThemeFoundationCssVars` serializes variables in stable
token order. `UI_THEME_FOUNDATION_MODE_SELECTORS` covers both unforced system
mode and explicit `.light`/`.dark` mode, so CSS and Dot projections share the
same parity boundary. Existing app typography, IA, policy, and presentation
themes remain outside this foundation contract.

The entry is deferred from the published 28-entry projection and is therefore
not copyable published-package guidance. Platform consumers should bind the
exact preview version and revalidate the source contract before adoption.

### Styling with dot

```tsx
import { dot } from "@hua-labs/dot";
import { Box } from "@hua-labs/ui";

// Background and text colors
<Box dot="bg-background text-foreground" />;
<Box dot="bg-primary text-primary-foreground" />;

// Borders
<Box dot="border border-border" />;

// Box observes the root .dark class for dark: tokens
<Box dot="bg-white dark:bg-slate-900" />;
<Box dot="text-gray-900 dark:text-gray-100" />;

// Using style prop directly
<div style={dot("p-4 bg-card rounded-lg")}>Content</div>;
```

When calling `dot()` directly, pass `{ dark: true }` or the resolved application
theme to activate `dark:` tokens. Semantic CSS variables usually avoid that
branch because the `.dark` variable values change automatically.

### Micro Motion

Built-in micro-interactions use the retained public root entry. The separate
`@hua-labs/ui/motion` entry remains platform-workspace-only under the public
profile above.

```tsx
import { useMicroMotion, useReducedMotion } from "@hua-labs/ui";

// Hook-based
function Component() {
  const reducedMotion = useReducedMotion();
  const { handlers, style } = useMicroMotion({
    preset: "springy",
    disabled: reducedMotion,
  });
  return (
    <button type="button" {...handlers} style={style}>
      Click me
    </button>
  );
}

// Available presets:
// 'subtle', 'soft', 'springy', 'bouncy', 'snappy'
```

The hook's inline `style` and event handlers are the dot-first path and require
no utility CSS. The hook also returns an optional `className`, and
`getMicroMotionClasses()` returns Tailwind utility tokens; those class-based
outputs inject no CSS and are only for Tailwind consumers.

`disabled` turns off inline motion and forgets current hover, press and focus
motion state. Turning an individual `enableHover`/`enablePress`/`enableFocus`
option off forgets only that interaction. Re-enabling waits for a new matching
event; it does not infer the current pointer position or move keyboard focus.
Other enabled interactions remain active. Pending animation bookkeeping is
cleared when these options change and on unmount. This hook's `disabled` option
does not disable the DOM control: supply the button's own `disabled` attribute
when interaction must be prevented.

Reduced motion and `MotionConfigProvider` are not implicitly read by
`useMicroMotion`. Compose `useReducedMotion()` into `disabled`, as above, and
compose application/provider policy explicitly. `useReducedMotion` starts with
false for SSR/hydration and reads the media preference after mount; this example
does not certify reduced-motion first paint or physical assistive technology.

---

## Icon System

The canonical catalog is generated from executable source. Its accepted exact
names, provider roles, activation routes, and evidence limits are published in
the [HUA Docs Icon guide](https://docs.hua-labs.com/docs/components/icon). This
broad guide does not duplicate that catalog.

---

## Theme System

### ThemeProvider Setup

```tsx
import { ThemeProvider } from "@hua-labs/ui";

<ThemeProvider
  defaultTheme="system"
  storageKey="app-theme"
  enableTransition={false}
>
  <App />
</ThemeProvider>;
```

The provider owns theme state and the root `light`/`dark` class. The plain CSS
variables in the Style System section own the visual theme. Set
`enableTransition={false}` when no stylesheet defines the provider's optional
transition utility class names.

### useTheme Hook

```tsx
import { useTheme } from "@hua-labs/ui";

function CustomThemeControl() {
  const { theme, setTheme, resolvedTheme } = useTheme();

  return (
    <div>
      <p>Current theme: {theme}</p>
      <p>Resolved theme: {resolvedTheme}</p>

      <button onClick={() => setTheme("light")}>Light</button>
      <button onClick={() => setTheme("dark")}>Dark</button>
      <button onClick={() => setTheme("system")}>System</button>
    </div>
  );
}
```

### Theme Toggle

```tsx
import { ThemeToggle, useTheme } from "@hua-labs/ui";

// Preset toggle button
<ThemeToggle />;

// Custom implementation
function CustomToggle() {
  const { theme, setTheme } = useTheme();
  const nextTheme = theme === "light" ? "dark" : "light";

  return (
    <button onClick={() => setTheme(nextTheme)}>
      {theme === "light" ? "🌙" : "☀️"}
    </button>
  );
}
```

### Theme-aware dot Styles

```tsx
import { Box } from "@hua-labs/ui";

// Preferred: semantic variables change under the root .dark class.
<Box dot="bg-background text-foreground border border-border">
  Theme-aware content
</Box>;

// Box also observes the root theme for explicit dark: branches.
<Box dot="bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100">
  Palette-based content
</Box>;
```

---

## Hooks

### useInView

Observe the mounted element with the browser IntersectionObserver. Initial SSR
state is false/null. `triggerOnce` retains the first intersecting result and
disconnects; remount the hook to reset it. Inline callbacks use their latest
committed value without restarting observation, and equal threshold arrays do
not cause re-subscription. Native threshold notifications still use
`entry.isIntersecting`; this is not a custom intersection-ratio predicate.
Attach the returned ref at mount. Conditionally replacing its DOM target without
remounting the hook is not currently tracked; provide IntersectionObserver in
environments that lack it.

```tsx
import { useInView } from "@hua-labs/ui";

function Component() {
  const { ref, inView } = useInView<HTMLDivElement>({
    threshold: 0.5,
    triggerOnce: true,
  });

  return <div ref={ref}>{inView ? "Visible" : "Hidden"}</div>;
}
```

### useScrollProgress

The earlier PR2634 content-growth observation describes the pre-PR2635 source;
its original RED is retained. The selected successor has the contract below.

Track scroll progress as a clamped value from 0 to 1. Both page and element
targets sample once after mount, then respond to scrolling, viewport resize and
observed content geometry. A fixed-size element observes its direct flow
children as well as its own box; child replacement/text changes refresh the
observed children. No polling is installed.

`throttle` bounds measurements (16ms default) and keeps a trailing sample of
the latest position; zero or non-finite/negative input disables the interval.
`isScrolling` reflects scroll events until 150ms after the latest event, not
initialization or geometry-only updates. `direction` starts null and follows
sampled vertical changes from scroll events; horizontal-only movement and pure
geometry changes retain it.

Use `useScrollProgress<HTMLDivElement>({ target: "element" })` for an element
and attach its returned ref at mount. Replacing that target without remounting
the hook is not tracked. ResizeObserver/MutationObserver are used when available;
without them, updates fall back to scroll/window-resize events. Arbitrary
transforms or overflow-only geometry changes inside fixed descendants may not
resize the observed boxes and are not guaranteed to trigger a refresh. The
rendered consumer owns naming, colors and any progressbar ARIA semantics.

```tsx
import { useScrollProgress } from "@hua-labs/ui";

function ScrollIndicator() {
  const { progress } = useScrollProgress();

  return (
    <div
      style={{
        width: `${progress * 100}%`,
        height: 4,
        background: "blue",
      }}
    />
  );
}
```

### useMouse

Track mouse position.

```tsx
import { useMouse } from "@hua-labs/ui";

function Component() {
  const { ref, x, y, elementX, elementY, isInside } = useMouse<HTMLDivElement>({
    type: "element",
  });

  return (
    <div ref={ref}>
      Viewport: {x}, {y}; element: {elementX}, {elementY}; inside:{" "}
      {String(isInside)}
    </div>
  );
}
```

### useReducedMotion

Detect reduced motion preference. SSR and the first hydration render return
false; the mount effect reads the media query and listens for changes. A true
result does not itself disable animations: consumers must apply it.

```tsx
import { Box, useReducedMotion } from "@hua-labs/ui";

function Component() {
  const reducedMotion = useReducedMotion();

  return (
    <Box
      dot="p-4 rounded-lg bg-card"
      style={{ transition: reducedMotion ? "none" : "transform 200ms ease" }}
    >
      Content
    </Box>
  );
}
```

### useWindowSize

Track window dimensions. SSR and the first hydration render use width/height 0
and desktop=true; the mount effect reads the real viewport. The `throttle`
option currently debounces resize updates (100ms default), rather than sampling
continuously at that interval.

```tsx
import { useWindowSize } from "@hua-labs/ui";

function Component() {
  const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();

  return (
    <div>
      Window: {width}x{height}
      {isMobile && <p>Mobile view</p>}
    </div>
  );
}
```

---

### Landing section styles

`LandingHero`, `LandingCTA`, `LandingLogoCloud`, `LandingShowcase`,
`LandingAbout`, and `LandingContact` from `@hua-labs/ui/landing` apply
`className`, `dot`, and `style` to the outer `<section>`. The matching
`Landing.*` components use the same hosts. Load your Tailwind stylesheet
for Tailwind classes. Dot generates section styles, and explicit inline
`style` takes precedence over ordinary class rules for the same property.

```tsx
import { Landing } from "@hua-labs/ui/landing";

export function LandingIntro() {
  return (
    <Landing.Provider theme="corporate">
      <Landing.Hero
        title="Build your workspace"
        className="outline-offset-4"
        dot="px-4 md:px-8"
        style={{ paddingLeft: 24 }}
        primaryAction={<a href="#features">Explore features</a>}
      />
    </Landing.Provider>
  );
}
```

### Landing grids

Import the landing entry and supply its own theme provider. Grid layout CSS is
emitted with the component, so default breakpoints work in SSR before hydration
and without Tailwind or `styles/landing.css`.

For Features, Stats, Testimonials, Projects, Skills, Experience and Metrics in
this major, move a Dot value such as
`className="mt-4 md:mt-8"` to `dot="mt-4 md:mt-8"`. An omitted `dot` keeps
the legacy `className` input. A supplied `dot`, including `undefined` or an
empty string, replaces it. `sectionProps.className` sends an ordinary class
to the same outer `<section>`. The example uses `underline` from the app's
compiled Tailwind stylesheet. Use the top-level `dot` for Section utilities.

```tsx
import { Landing } from "@hua-labs/ui/landing";

export function LandingGridExample() {
  return (
    <Landing.Provider theme="marketing">
      <Landing.Features
        title="Everything you need"
        subtitle="A complete toolkit for modern landing pages"
        columns={3}
        dot="mt-4 md:mt-8"
        sectionProps={{ className: "underline" }}
        items={[
          { icon: "sparkle", title: "Beautiful UI", description: "Pre-built components with dark mode, motion, and accessibility baked in." },
          { icon: "cpu", title: "AI-Ready", description: "GEO optimization and agent-docs let AI build pages that rank." },
          { icon: "globe", title: "i18n Built-in", description: "Multi-language support with namespace-based translations out of the box." },
          { icon: "palette", title: "Theme System", description: "5 landing presets — or create your own with createLandingTheme." },
        ]}
      />
    </Landing.Provider>
  );
}
```

With the default Dot breakpoints (`sm` 640px, `md` 768px, `lg` 1024px):

| Grid                                    | Small viewport                          | Wider viewport                                                                                                  |
| --------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Features                                | 1 column                                | 2 at `md`; selected 2/3/4 at `lg`. Without `columns`, up to 2 items selects 2, 3 selects 3, otherwise 4.        |
| Projects; Testimonials `variant="grid"` | 1 column                                | 2 at `md`; selected 2/3 at `lg`. Projects defaults to 3; Testimonials chooses 2 for up to 2 items, otherwise 3. |
| Skills `variant="grid"`                 | 2 columns                               | 3 at `md`, 4 at `lg`.                                                                                           |
| Stats                                   | 1 column for up to 3 items, otherwise 2 | At `sm`: up to 2 items selects 2, 3 selects 3, otherwise 4.                                                     |

Features gap changes from 24px to 32px at `lg`; Stats from 32px to 48px.
Projects, Testimonials and Skills keep 24px gaps. Changing items/column props
updates the generated rule without depending on a resize effect. Per-item
stagger styles and section `style` remain separate from grid layout. Consumer
CSP must allow the component's inline stylesheet.

The layout contract does not certify optional `@hua-labs/motion-core` animation,
carousel/marquee behavior, count-up timing, dark-theme policy, physical devices
or assistive technology. The measured public consumer uses the supported
static fallback with that optional motion peer absent. It renders public data
and long wrapping descriptions; arbitrary unbreakable text remains caller-owned.

Testimonials, Projects, Skills, Experience and Metrics expose only `className`
in `sectionProps`. Use this route for an app CSS class on the outer section.
The section's children keep their own layout and interaction styles.

```tsx
import { Landing } from "@hua-labs/ui/landing";

export function LandingTimelineExample() {
  return (
    <Landing.Provider theme="portfolio">
      <Landing.Experience
        title="Experience"
        dot="mt-4 md:mt-8"
        sectionProps={{ className: "underline" }}
        items={[
          { title: "Product engineer", company: "Acme", period: "2024–present" },
        ]}
      />
    </Landing.Provider>
  );
}
```

### LandingStats count-up values

`LandingStats` from `@hua-labs/ui/landing` accepts string values. With count-up
enabled, intermediate frames retain the existing integer/one-decimal display;
completion restores the original numeric text, including decimal precision and
leading/trailing zeros. Parsed surrounding text remains, unless an explicit
`prefix` or `suffix` replaces it. Values without a finite numeric portion stay
literal and do not schedule a counter. Updated values follow the same contract.

```tsx
import { LandingStats, LandingProvider } from "@hua-labs/ui/landing";

export function StatsExample() {
  return (
    <LandingProvider theme="corporate">
      <LandingStats
        countUp
        items={[
          { label: "Availability", value: "99.99%" },
          { label: "Revenue", value: "0012.3400", prefix: "$", suffix: "M" },
          { label: "Status", value: "Available" },
        ]}
      />
    </LandingProvider>
  );
}
```

`countUp={false}` keeps its existing verbatim `value` behavior and ignores the
separate prefix/suffix overrides. The parser animates the first digit sequence
with an optional decimal point; it is not a locale-aware number parser.
Grouped separators, exponents and surrounding text are not numeric conversion
features. Exact completion does not make intermediate arithmetic lossless.
Numeric SSR/initial count-up still starts at zero; count-up/reduced-motion
policy and optional motion-core visibility remain separate, unchanged limits.

### Carousel content and navigation

`autoPlay` is a live input: enabling it after an initially disabled mount starts
rotation, and disabling it cancels the interval. Hover presence is tracked
independently of `pauseOnHover`, so changing that option while the pointer is
inside immediately changes whether hover blocks rotation. Explicit manual pause
remains latched across an `autoPlay` off/on cycle until the play control is used.

Focus on the carousel region, slide content, arrows, or indicators stops automatic
rotation. This stop persists after focus leaves; only activating the existing
play control restarts it. `onFocusCapture` still runs once, and a descendant
stopping focus-event bubbling does not bypass the pause. Pointer activation keeps
the play/pause action selected before focus; keyboard activation uses the current
action after focus. Explicit navigation remains available while paused.

For an automatically rotating carousel, pass `autoPlay showPlayPause` so users
can explicitly restart it. Both defaults remain `false`; `showPlayPause={false}`
intentionally leaves no built-in restart control after focus stops rotation.
The rotation control's existing DOM order and optional visibility, hover policy,
slide announcements, and physical assistive-technology support are not full APG
conformance. This correction does not change those separate boundaries.

Outside (`top` / `bottom`) dots and bars use `--color-foreground` for the current
slide and `--color-muted-foreground` for the other slides. Outside number buttons
use foreground/background for the current slide and muted/foreground for the
others. These variables inherit from the consumer's surface; the built-in
fallbacks are a light palette. Set the matching background on the surrounding
surface when supplying custom variables. Inside indicators retain their white
image-overlay palette, so consumers remain responsible for contrast against slide
content. No new indicator props or automatic background detection are provided.

`Carousel` is exported from `@hua-labs/ui/advanced`. The active slide supplies
intrinsic height for `fade`, `scale` and `slide`; a caller's explicit root height
still bounds the viewport. `LandingTestimonials variant="carousel"` consumes
this behavior without needing a fixed height. Content height may change between
slides; no height animation or image-size reservation is implied.

`className`, `dot`, `style`, and `ref` target the outer `div`. On web, use
`className` for Tailwind utilities. With `WebStylesProvider` and `@hua-labs/ui/styles/web.css`,
`dot="w-full h-full md:w-[240px]"` sets the root to full width below `md`
and 240px from `md` up. Without the provider, the base width stays in effect.
An explicit `style.width` overrides either value until removed. The default SDUI registry has no Carousel entry.

```tsx
import { Carousel } from "@hua-labs/ui/advanced";

export function CarouselExample() {
  return (
    <Carousel
      className="mt-6"
      dot="p-4"
      style={{ paddingLeft: 24 }}
      transition="fade"
      autoPlay={false}
    >
      {[
        <article key="first">First message</article>,
        <article key="second">A longer message that wraps naturally.</article>,
      ]}
    </Carousel>
  );
}
```

Navigation and play/pause controls are native `type="button"` elements, so
Enter/Space activation does not submit an enclosing form. Removing slides clamps
the selected logical index to the last remaining position; empty content has no
selection and both arrows disabled. Re-adding after empty starts at the first
slide. A change between cloned slide-loop and fade/scale/non-loop topology keeps
the valid logical index, not child-key identity. These reconciliations do not
emit `onSlideChange`; navigation still does. Pending loop/transition timers are
canceled when the topology changes or the component unmounts, and manual pause
survives child updates. Zero-duration/reduced-motion navigation does not wait for
a transition timer. With zero or one slide, navigation/autoplay cannot advance.

Inactive slides have `inert` and `aria-hidden`, including in server markup.
Their contents stay mounted for transitions but leave keyboard navigation and
the accessibility tree. Loop clones are visual-only and always inert; during a
normal-duration loop wrap, original content becomes available after clone
normalization. Fade and scale expose only their current original slide.
ArrowLeft/ArrowRight navigate when the carousel region itself has focus;
descendant inputs and widgets keep their native key behavior. If a swipe or
automatic move would hide a focused descendant, focus returns to the region
without scrolling. Navigation buttons keep their own focus.

The `dots`, `bars` and `numbers` pickers are native buttons in a named
slide-selection group, using the component's existing Korean interface language.
Tab/Shift+Tab moves through them; Enter/Space selects a
slide while keeping focus on the button. The current button has
`aria-current="true"` and `aria-disabled="true"`; it remains in the Tab sequence
and selecting it again does not navigate or emit another callback. Arrow keys
on a picker do not navigate. These are grouped slide buttons, not tabs: consumers
querying the former `tab`/`tablist` roles or `aria-selected` should use the button
name/group and `aria-current`. No new keyboard or public prop API is introduced.

This is a content/focus contract, not full carousel accessibility certification.
Optional rotation-control order/visibility, touch gestures, physical assistive
technology and optional landing motion remain separate boundaries. Native
controls keep normal Tab behavior. No inert polyfill for older browsers is
provided. Cloned child IDs and arbitrary topology replacement are unchanged;
this is not a child-identity or focus-restoration API.

### LandingMetrics dynamic groups

`LandingMetrics` from `@hua-labs/ui/landing` selects tab groups by index. A
missing or empty `tabs` array displays the required `items` fallback. If an
update removes the selected index, the first remaining group is displayed and
the selection resets; adding groups later does not resurrect the removed
selection. A selected group's `items: []` is an intentional empty state and
does not fall back to the outer `items`. Reordering groups retains the selected
index, not a label identity.

```tsx
import { LandingMetrics, LandingProvider } from "@hua-labs/ui/landing";

export function MetricsExample() {
  return (
    <LandingProvider theme="portfolio">
      <LandingMetrics
        title="Service metrics"
        items={[{ label: "Availability", value: 99 }]}
        tabs={[]}
      />
    </LandingProvider>
  );
}
```

Group selectors are native `type="button"` controls with `aria-pressed`
selection state. Enter and Space select without submitting an enclosing form;
normal Tab navigation is retained. They are not an ARIA tablist with roving
arrow-key focus. Metric value animation, optional motion-core behavior,
physical assistive technology and other landing components have separate
contracts; the dynamic-group behavior does not certify those paths.

A metric row's delayed value belongs to its position and label. Replacing the
label starts that row at zero, then applies its own index-based delay; a pending
replaced row cannot publish a value into the new label. Updating the value or
description of the same label at the same position keeps the existing transition.
Labels are not globally unique IDs: moving a label to a different position
restarts that row, and tab selection remains index-based.

## Advanced Usage

### Element entrance motion

`useAnimatedEntrance<HTMLDivElement>({ role: "card", enabled: true })` returns
`ref`, inline `style` and an optional will-change `className`. Apply all three.
It requires that role's configuration in `MotionConfigProvider.value.components`
(entrance/duration/delay/hover/click), provider `enableAnimations` and explicit
`enabled: true`. With no role configuration it returns empty styles. Revealed
content stays revealed after leaving view through the shared trigger-once
observer.

`Card` (`@hua-labs/ui`) and `FeatureCard` (`@hua-labs/ui/data`) keep a stable
caller ref attached to the same host through observer, Theme/Motion context and
hover updates. React 19 returned cleanup runs when that caller ref is replaced
or the host unmounts, rather than on those renders. A replacement ref attaches
to the retained host normally. This does not add automatic observation of a
replacement DOM target to `useInView`.

`MotionConfigProvider` emits a React19-deduplicated SSR stylesheet for the
entrance hook's private CSS variables. In a normal document,
`prefers-reduced-motion: reduce` makes the default entrance visible, untransformed
and transition-free before hydration, including JavaScript-disabled rendering.
This also covers the existing `Card animated` and `FeatureCard animated`
consumers. Explicit consumer `style` values still win; no `!important` override
is used. Client media observation subsequently disables the generated inline
style as before. The public `useReducedMotion()` hook still has its existing
SSR/initial-hydration false value; other motion consumers need their own policy.

Normal-preference entrance opacity/transform and configured duration/delay are
unchanged. With JavaScript disabled, those opt-in entrances still wait hidden
for the observer; this is not a general no-JavaScript content fallback.
Provider disable and missing-role configuration retain empty entrance styles.
The stylesheet needs the consumer's inline-style/CSP policy to permit it;
ShadowRoot and physical device/assistive-technology behavior are unverified.
No animation engine or external utility stylesheet is required for this default.

### AnimatedGradient native style and local motion

Import `AnimatedGradient` from `@hua-labs/ui/advanced/motion` (also available
through `/advanced`). Its ref and native props target the outer `div`. Root
defaults precede `dot`, then explicit `style`. A caller `style.border`, including
a CSS variable shorthand, owns prior Dot border declarations without parsing the
caller CSS. Removing it restores the current Dot border.

The component owns its gradient layers and keyframes. `animate={false}` and the
browser's live reduced-motion preference stop its local animations after mount;
restoring those inputs resumes them. This is a local `useReducedMotion` consumer,
not an implicit `MotionConfig` consumer. The public hook retains its existing
SSR/initial-hydration false value, and mesh blobs wait for client mount. The
conic motion/style lifecycle has representative browser evidence; interpolation
across all gradient types, first paint/noJS, strict CSP and physical AT are not
certified by that flow.

### Parallax live motion ownership

`Parallax` is imported from `@hua-labs/ui/advanced/motion`. `disabled`, the
browser's reduced-motion preference and opt-in `disableOnMobile` (below 768px)
control its live subscription. Withdrawing motion restores transform and
opacity to the current dot/style values, or removes the inline field when no
caller value exists. Turning `opacity` off also releases its old generated
opacity. Re-enabling calculates the current pose without requiring another
scroll; crossing the mobile breakpoint follows the same activation path.

Explicit dot/style transform and opacity own those fields during motion as
well: `style` overrides dot, and a supplied transform replaces the complete
Parallax transform rather than composing with it. A supplied opacity prevents
the generated fade. Other caller styles retain their normal precedence. A
stable supplied callback ref stays attached through option/state changes and
its React 19 returned cleanup runs on release; changing the caller ref retains
normal React ref replacement semantics. Root `className`, `dot`, explicit
`style`, and ref attach to the same outer div that owns the motion. Load a
stylesheet for external Tailwind or CSS classes.

```tsx
import { Parallax } from "@hua-labs/ui/advanced/motion";

export function StaticParallaxCard() {
  return (
    <Parallax
      disabled
      className="outline-offset-4"
      dot="p-2"
      style={{ paddingLeft: 20, transform: "rotate(7deg)", opacity: 0.6 }}
    >
      Caller-owned presentation
    </Parallax>
  );
}
```

This boundary concerns settled client updates and existing scroll geometry.
`useReducedMotion` still starts false for SSR/hydration; this does not certify
reduced-motion first paint or implicit MotionConfigProvider policy. Nested
scroll roots, transformed-bound geometry feedback, offscreen layout changes,
StrictMode combinations, physical mobile/touch/AT and every speed/direction
combination remain unverified. Existing shared scroll/resize listener and
intersection observer behavior are retained; no new motion engine is required.

### HorizontalScroll measured progress

`HorizontalScroll` is imported from `@hua-labs/ui/advanced/motion`. Client
measurement reads the current window scroll position, including a position
restored before hydration. Changes to children, heightMultiplier, outer style,
viewport size or observed layout update horizontal distance and progress
together; they do not require an extra scroll event.

The distance is the track's overflow beyond its actual sticky viewport, even
when a caller narrows the outer container. Panels still use `100vw` widths;
this does not introduce container-sized panels. The vertical travel remains
the outer height minus the window height. No horizontal overflow or no positive
vertical travel produces progress0/translation0, including empty content's
numeric state, rather than nonfinite callback values.

`onProgress` receives the initial measured value and subsequent layout value
changes. Native window scroll retains per-scroll notifications, including a
clamped unchanged value. Callback-driven parent renders do not create repeated
layout notifications for the same progress. A stable caller ref remains
attached through internal updates and its React 19 returned cleanup runs when
released; replacing that ref keeps native React replacement semantics.

Apply `className`, `dot`, explicit `style`, and the forwarded ref to the
outer div. Its defaults, caller Dot, and explicit style apply in that
order. Load your stylesheet for external Tailwind or CSS classes. The
sticky viewport, translated track, and panels keep their own styles.

```tsx
import { useState } from "react";
import { HorizontalScroll } from "@hua-labs/ui/advanced/motion";

export function Panels() {
  const [progress, setProgress] = useState(0);
  return (
    <>
      <output>{Math.round(progress * 100)}%</output>
      <HorizontalScroll
        className="outline-offset-4"
        dot="bg-slate-50"
        style={{ width: "100%" }}
        onProgress={setProgress}
      >
        <article>First panel</article>
        <article>Second panel</article>
        <article>Third panel</article>
      </HorizontalScroll>
    </>
  );
}
```

SSR still starts at progress0; this is a settled client layout contract, not
scroll-restored first-paint certification. The scroll owner remains window,
not a nested scroll root. `snap` retains its existing CSS hints; functional
snapping, child keyboard/focus presentation, reduced-motion policy, transformed
ancestors, asynchronous nested overflow without a box resize, physical mobile/
AT and complete empty-container presentation are unverified. Finite ordinary
layout values and the existing viewport-sized panel model are assumed.

### TextReveal and ImageReveal client state

`TextReveal` and `ImageReveal` are imported from
`@hua-labs/ui/advanced/motion`. Their existing center-based reveal window is
retained. At threshold `0.5` the window has zero width: below the viewport
midpoint it is hidden, and at or above the midpoint it is fully revealed.
The boundary is inclusive and independent of previous scroll direction. Gradient
updates keep the background clipped to text glyphs rather than resetting it
to a colored rectangle behind transparent text. The midpoint is a step, not a continuous fade; use an existing nonzero window such as `0.3`
for progressive reveal. TextReveal's default remains `0.5`, ImageReveal's `0.3`.

Changes to the observed root box, including text wrapping or the image height,
recalculate progress without an extra scroll event when ResizeObserver is
available. Window scroll/resize remain the fallback. Frame requests are
coalesced and cancelled with observer/listener cleanup when the effect changes
or unmounts. A stable caller callback ref stays attached through internal
updates and its React 19 returned cleanup is preserved; replacing the caller
ref keeps normal React ref semantics.

Root `className`, `dot`, explicit `style`, and ref apply to each outer div.
The div applies its defaults, caller Dot, and explicit style in that
order. Load your stylesheet for external Tailwind or CSS classes.
`ImageReveal` applies `alt` to the inner image and owns its clip and optional
overlay. `TextReveal` renders the supplied text in its reveal spans.

After the public reduced-motion hook reflects the browser preference, both
components show their full content and use no owned color/background/clip/
overlay transition. Normal preference restores their existing transitions and
current geometry calculation. This is settled client behavior: the hook still
starts false on SSR/hydration, so reduced-motion first paint and implicit
MotionConfigProvider policy are not certified here.

```tsx
import { ImageReveal, TextReveal } from "@hua-labs/ui/advanced/motion";

export function RevealSection({ imageSrc }: { imageSrc: string }) {
  return (
    <>
      <TextReveal
        text="A progressive reveal"
        threshold={0.3}
        byWord
        className="outline-offset-4"
        dot="p-2"
        style={{ paddingLeft: 20 }}
      />
      <ImageReveal
        src={imageSrc}
        alt="Section illustration"
        threshold={0.3}
        height="240px"
        className="outline-offset-4"
        dot="rounded-lg"
        style={{ maxWidth: 480 }}
      />
    </>
  );
}
```

Color, direction and overlay formulas and word and UTF-16 character
splitting retain their existing behavior. Other threshold window policies, out-of-range/nonfinite input validation, every font/grapheme/RTL case,
position-only layout changes without a box resize or window event, nested
scroll roots, full image-loading combinations, contrast and physical device/AT
behavior remain unverified. Without ResizeObserver, root-only size changes
wait for the existing window scroll/resize path.

### Marquee loop geometry

`Marquee` is imported from `@hua-labs/ui/advanced/motion`. Root
`className`, `dot`, explicit `style`, and ref attach to the outer clipping
div. Caller Dot overrides container defaults, and explicit style overrides
overlapping Dot values. The track and its original and duplicate strips
keep their own styles. Load your stylesheet for external Tailwind or CSS
classes.

```tsx
import { Marquee } from "@hua-labs/ui/advanced/motion";

<Marquee className="outline-offset-4" dot="p-2" style={{ paddingLeft: 20 }}>
  <span>News and updates</span>
</Marquee>;
```

After measuring the original strip, one period travels its size plus the
inter-strip gap. `speed` is pixels per second, including that gap. Changing
gap or speed updates the period. Horizontal tracks use their content width,
while vertical tracks keep their automatic height. Before measurement the
duration stays zero.

All four directions use the existing keyframe names with each track's own gap
variable. Multiple instances with different gaps do not borrow the last
instance's keyframe distance. The public LandingSkills marquee caller shares
this loop; LogoCloud and Testimonials retain their existing caller contracts.

This boundary assumes positive finite speed, nonnegative gap, measurable
content and an original strip at least as large as the viewport. Automatic
tiling of short strips, font/image load combinations, all caller sizing,
reduced-motion/provider policy, CSP/ShadowRoot and physical devices are not
certified here. Loop geometry remains independent of the following clone
interaction boundary.

The original strip owns the keyboard/assistive-technology path. The duplicate
stays `aria-hidden` and inert in SSR, before hydration, and without JavaScript.
After the client suppresses its light-DOM native Tab stops, it allows pointer
activation: a visible duplicate link still follows its native href, including
LogoCloud's new-window links. Clone mouse-down does not move focus into hidden
content; explicit clone focus attempts are blurred. Descendant insertion and
Tab-index/href changes are observed, so a nested component update does not add
a second keyboard stop. Original descendant attributes and the outer forwarded
ref are preserved. The duplicate is unavailable for pointer activation until
client initialization completes.

This is intended for repeated display content and simple links. It does not
make duplicated IDs, child refs, uncontrolled/stateful widgets or embedded
ShadowRoot content safe.

Native Tab/ShiftTab focus on an original light-DOM link pauses the track and
reveals the target along the movement axis. A separate temporary translation
preserves the current run's animation phase; moving between original links adjusts that
translation. On focus exit it is removed and movement resumes from the paused
phase unless hover or click intent still requires a pause. Hover and click
pause are independent: leaving hover does not discard a click pause. For an
updated direction or speed, the existing animation definition changes while
the focus pause remains. For an
item larger than the viewport, the leading edge is exposed rather than claiming
the entire item fits. Measurable viewport/content and supported CSS individual
translation are required; this does not add a reduced-motion/provider policy.

Mouse-down holds the current hit target through native click. Original mouse
focus is revealed after that activation, so a partially clipped link is not
moved between down and click. Visible clone links keep their native href and
keyboard exclusion; no substitute click or arrow handler is installed. The
outer callbacks/ref and React19 returned cleanup remain caller-owned. Pending
pointer-release work and observers/listeners are removed on unmount.
Release is observed before caller mouse-up propagation decisions, so a caller
may stop that event without leaving the pointer pause active. Deferred release
survives live direction changes; it still waits until native click has run.

Clone gesture/selection, touch, embedded widgets, iframe/ShadowRoot and physical
AT behavior, reduced-motion policy and a complete interactive-marquee
accessibility pattern remain unverified.

### Page transition run lifecycle

`usePageTransition` is imported from `@hua-labs/ui/advanced/motion`. The hook
owns progress and callbacks, not DOM presentation or router navigation.
`start()` and `reverse()` resolve only when that run completes; configured
`onComplete` runs once before resolution. Reverse also invokes `onReverse` and
ends hidden with progress 0. Starting another run replaces the previous one.

Reset, replacement and unmount reject the cancelled promise with an error whose
`name` is `AbortError`, without calling its completion callback. This replaces
the old indefinitely pending promises: callers must handle rejection, not treat
cancellation as success. Callback exceptions reject the run's promise. Timing
must be finite and non-negative; invalid timing rejects with `RangeError`
without replacing an existing run. Zero duration completes on the next frame.

```tsx
import { usePageTransition } from "@hua-labs/ui/advanced/motion";

function TransitionControl() {
  const [state, controls] = usePageTransition({ duration: 400 });
  async function start() {
    try {
      await controls.start({ direction: "forward" });
      // Only this run's successful completion reaches here.
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        console.error(error);
      }
    }
  }
  return (
    <button onClick={start} disabled={state.isTransitioning}>
      Start
    </button>
  );
}
```

Pause freezes both remaining delay and elapsed animation time; resume schedules
that same run once. Reset clears both timers and frames. Each run captures its
configuration, so obsolete callbacks cannot finish a replacement. Config is
initialized on first render and updated by explicit `start(partialConfig)`;
after reverse, pass `direction: "forward"` for a new forward entrance.
`type`/`stagger` do not apply styles to nodes. This contract does not extend to
the independent `AdvancedPageTransition` component or timer-based manager.

### Compound Components

```tsx
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Button,
} from "@hua-labs/ui";

<Card>
  <CardHeader>
    <CardTitle>Profile</CardTitle>
  </CardHeader>
  <CardContent>
    <p>User information</p>
  </CardContent>
  <CardFooter>
    <Button>Edit</Button>
  </CardFooter>
</Card>;
```

### Slot Pattern (Polymorphic Components)

```tsx
import { Button } from "@hua-labs/ui";
import NextLink from "next/link";

// Render as Next.js Link
<Button asChild>
  <NextLink href="/about">About</NextLink>
</Button>;

// Render as custom element
<Button asChild>
  <a href="/external" target="_blank">
    External Link
  </a>
</Button>;
```

### Custom Styling

```tsx
import { Button } from "@hua-labs/ui";

// Extend supported components through the dot prop.
<Button dot="w-full mt-4">Custom Button</Button>;

// Supply a CSS background-image value for a custom gradient.
<Button
  variant="gradient"
  gradient="custom"
  customGradient="linear-gradient(to right, #8650c5, #c32f5c)"
>
  Custom Gradient
</Button>;
```

### Server Components (Next.js App Router)

```tsx
// Server Component (no 'use client')
import { Card, CardHeader, CardTitle, CardContent } from "@hua-labs/ui";

export default function ServerComponent() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Server-rendered Card</CardTitle>
      </CardHeader>
      <CardContent>This renders on the server</CardContent>
    </Card>
  );
}

// Client Component (interactive)
("use client");

import { Button } from "@hua-labs/ui";

export default function ClientComponent() {
  return <Button onClick={() => console.log("clicked")}>Click me</Button>;
}
```

### Form Validation

`FormControl` and `useFormValidation` are exported from
`@hua-labs/ui/form`. A single direct input/select/textarea (or a custom
field forwarding `id` and ARIA props) gets a stable label binding:
the child's existing ID wins, then `htmlFor`, then a generated ID.
Groups, fragments and nested wrappers keep consumer-owned field identities;
provide explicit labels for them. Error/description IDs are instance-local
unless the caller selects `htmlFor`; keep caller IDs unique.

Wrapper errors take precedence over child `aria-invalid`; otherwise the
child's Booleanish/grammar/spelling token is preserved. Existing
`aria-describedby` references are retained and the visible wrapper message
is appended. Description is replaced by error text while an error is present.
`required` on the wrapper is only an indicator: set native `required` on
the field when needed. The default `suppressBrowserValidation` prevents the
native invalid popup and still calls the child's `onInvalid` once; it does
not make an invalid field valid or disable native submit gating.

`useFormValidation` only manages errors, not form submission or DOM
validation policy. Numeric zero is present and reaches range/custom checks.
Empty/whitespace text, NaN and boolean false retain empty/unchecked-consent
semantics; optional empty fields skip further rules. A custom pattern is
additional to the type preset and starts at index zero for each validation,
including global/sticky expressions, without mutating the caller's RegExp.
Native validation, server validation and physical assistive-technology
acceptance remain separate responsibilities.

```tsx
import { useState, type FormEvent } from "react";
import { Button, Label } from "@hua-labs/ui";
import { Form, FormControl, Input } from "@hua-labs/ui/form";

function LoginForm() {
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Validation logic
  };

  return (
    <Form onSubmit={handleSubmit}>
      <FormControl>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          error={Boolean(errors.email)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
        {errors.email && <p id="email-error">{errors.email}</p>}
      </FormControl>

      <FormControl>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          error={Boolean(errors.password)}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
        />
        {errors.password && <p id="password-error">{errors.password}</p>}
      </FormControl>

      <Button type="submit">Login</Button>
    </Form>
  );
}
```

---

## Troubleshooting

### `bg-primary` has no visible color

**Issue:** `dot("bg-primary")` resolves, but the browser has no visible color.

**Solution:** Bare semantic tokens resolve to CSS variables. Define the
variable in plain CSS and use the `dot` prop or `dot()` output:

```css
:root {
  --color-primary: #2b6cd6;
  --color-primary-foreground: #ffffff;
}
```

```tsx
import { Box } from "@hua-labs/ui";

<Box dot="bg-primary text-primary-foreground">Semantic color</Box>;
<Box dot="bg-primary-500 text-white">Built-in palette color</Box>;
```

The shaded palette token resolves to an inline color and does not require a CSS
variable. A `className="bg-primary"` string is not parsed by dot.

---

### Dark mode not working

**Issue:** Dark mode styles not applied.

**Solution:** Wrap the app with `ThemeProvider` and define matching `.dark`
semantic variables:

```tsx
import { ThemeProvider } from "@hua-labs/ui";

<ThemeProvider enableTransition={false}>
  <App />
</ThemeProvider>;
```

```css
.dark {
  --color-background: #080a0e;
  --color-foreground: #eaf1f3;
}
```

Use semantic tokens for variable-driven themes. `Box` observes the root class
when an explicit dot dark variant is needed:

```tsx
import { Box } from "@hua-labs/ui";

<Box dot="bg-background text-foreground" />;
<Box dot="bg-white dark:bg-gray-900" />;
```

---

### SSR hydration mismatch

**Issue:** Warning about server/client mismatch.

**Solution:** Add `'use client'` directive for interactive components:

```tsx
"use client";

import { Button } from "@hua-labs/ui";

export default function Component() {
  return <Button onClick={() => {}}>Click</Button>;
}
```

Non-interactive components (Card, Badge, etc.) can remain server components.

---

### Icon not found

**Issue:** Icon component shows "?" placeholder.

**Solution:**

1. Check icon provider setup:

```tsx
import { IconProvider } from "@hua-labs/ui";

<IconProvider set="phosphor">
  <App />
</IconProvider>;
```

2. For Iconsax, import the entry point:

```tsx
import "@hua-labs/ui/iconsax";
import { IconProvider } from "@hua-labs/ui";

<IconProvider set="iconsax">
  <App />
</IconProvider>;
```

3. Verify icon name is valid. Check available icons:

```tsx
import { iconNames } from "@hua-labs/ui";
console.log(iconNames);
```

---

### Type errors with refs

**Issue:** TypeScript errors with ref prop.

**Solution:** Components forward refs correctly. Ensure ref type matches element:

```tsx
import { useRef } from "react";
import { Button, Card } from "@hua-labs/ui";

const buttonRef = useRef<HTMLButtonElement>(null);
<Button ref={buttonRef}>Button</Button>;

const divRef = useRef<HTMLDivElement>(null);
<Card ref={divRef}>Card</Card>;
```

---

### Toast not showing

**Issue:** Toast notifications not appearing.

**Solution:**

1. Import toast CSS:

```css
@import "@hua-labs/ui/styles/toast.css";
```

2. Wrap app with ToastProvider:

```tsx
import { ToastProvider } from "@hua-labs/ui";

<ToastProvider>
  <App />
</ToastProvider>;
```

3. Use the hook:

```tsx
import { useToast } from "@hua-labs/ui";

function Component() {
  const { addToast } = useToast();
  addToast({ type: "success", message: "Saved" });
}
```

---

### Bundle size issues

**Issue:** Large bundle size.

**Solution:** Use subpath imports to import only needed components:

```tsx
// Root components and form components use their declared public entries.
import { Button, Card } from "@hua-labs/ui";
import { Form, Select, DatePicker } from "@hua-labs/ui/form";
```

Analyze bundle:

```bash
pnpm run build:analyze
```

---

### Optional Tailwind classes not working

**Issue:** A consumer intentionally uses Tailwind through `className` or the
class-based micro-motion helper, but those classes are not emitted.

**Solution:** HUA UI does not compile Tailwind for the application. In a
Tailwind v4 application, register package output that contains utility strings
with `@source` in the stylesheet that imports Tailwind:

```css
/* globals.css; adjust the relative path from this stylesheet */
@import "tailwindcss";
@source "../node_modules/@hua-labs/ui/dist";
```

This is optional Tailwind interoperability, not part of the dot runtime setup.

---

### Table alignment and row actions

Import Table, TableHeader, TableHead, TableBody, TableRow and TableCell from
`@hua-labs/ui/data`. Map your own records to rows and render formats, status,
loading and empty states inside cells. Use `headerAlign="balanced"` for left,
center and right labels or `headerAlign="center"` to center every label.
Set `cellAlign` independently. The default `auto` keeps the existing layout.
An explicit cell style takes priority.

`<TableRow onRowAction={() => open(item.id)} aria-label={item.name}>` adds a
Tab stop and supports Enter, Space and clicks on ordinary cell content.
Buttons, links and inputs keep their own events. Use `aria-describedby` to
link instructions. See the ledger example in the dashboard source guide
for a controlled detail view.

### ProgressCard progress semantics

`ProgressCard` from `@hua-labs/ui/data` exposes its existing bar as a named
`progressbar`, linked to the visible title and optional description. The value is
its existing clamped percentage (0–100), including when `showPercentage` or
`showLabel` hides the visual labels. Finite current values above/below the range
clamp to 100/0; a non-positive total retains the existing zero-percentage rule.
This does not change numeric formatting, animation or invalid-input policy.

During `loading`, the existing skeleton replaces the bar and the container is
busy. The outer div receives `className`, inline Dot, explicit `style`, `ref`,
and any explicit `aria-busy` override. In either WebStylesProvider mode,
explicit style overrides overlapping Dot values on that div. The inner bar
adds no tab stop or live-announcement policy. CSS/theme, reduced motion and
physical screen-reader behavior require separate consumer validation.
ProgressCard has no default Web SDUI entry.

```tsx
import { ProgressCard } from "@hua-labs/ui/data";

<ProgressCard
  title="Uploads"
  current={3}
  total={4}
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
/>;
```

### SettlementTimeline machine-readable dates

The outer div receives `className`, inline Dot, and explicit `style` in both
WebStylesProvider modes. Explicit style overrides overlapping Dot values.
The inner list keeps its settlement status and date semantics. The default
Web SDUI registry has no SettlementTimeline entry.

`SettlementTimeline` from `@hua-labs/ui/data` uses the same parsed date for its
localized visible/accessibility text and its `<time dateTime>` value. Valid
string inputs now receive the same `toISOString()` normalization as Date objects.
For example, `Tue, 02 Jan 2024 03:04:05 GMT` produces
`dateTime="2024-01-02T03:04:05.000Z"`; its displayed text still uses `locale`.
Consumers that read or select the original string attribute must use the
normalized value. Invalid/missing dates remain omitted; amount/status/highlight
and caller root styles retain their existing behavior.

Parsing still follows the runtime's JavaScript Date rules. This does not add a
timezone prop, a new date parser, SSR timezone policy, or acceptance of every
extended-year/implementation-specific date form. Align server/client timezone
when their rendered localized text must match; device/AT behavior is unverified.

### EntityList list structure and approval percentages

`EntityList` from `@hua-labs/ui/data` accepts items with an ID and name.
The compatibility `@hua-labs/ui/advanced/dashboard` entry exposes both names.
The outer div receives `className`, inline Dot, and explicit `style` in both
WebStylesProvider modes. Explicit style overrides overlapping Dot values.
Use `onItemSelect` to receive the typed item. It takes precedence over the legacy
`onMerchantSelect` callback. Optional `description` and `value` replace category/region
and formatted volume. The public props omit
the DOM `onSelect` event. The default Web SDUI registry has no EntityList entry.

```tsx
import { EntityList, SettlementTimeline } from "@hua-labs/ui/data";

const rootStyle = { className: "mt-6", dot: "p-5", style: { paddingLeft: 24 } };

<EntityList
  {...rootStyle}
  items={[{ id: "shop", name: "Sample shop", approvalRate: 98.5 }]}
  onItemSelect={(item) => console.log(item.id)}
/>;
<SettlementTimeline
  {...rootStyle}
  items={[{ id: "payment", title: "Payment", status: "completed", date: "2026-11-30" }]}
/>;
```

Each item is a `listitem` wrapper containing the existing native non-submit
button, disabled when both callbacks are absent. Loading and empty states
retain their existing behavior. Direct-child button selectors must account for
the new wrapper; Tab, Enter and Space activate standard button behavior.
This is a list of buttons, not a listbox or a roving-focus widget.

Supply `approvalRate` in percentage units (`98.5` → `98.5%`, `0` → `0.0%`).
There is no implicit ratio conversion: `0.985` rounds to `1.0%`. Earlier fractional
examples were incorrect; the existing formatter and application's percentage
values remain compatible. Callers own valid finite input and conversion from
ratios; no new clamping/validation policy is introduced. Physical AT, theme
contrast and interactive custom metadata remain unverified.

### BreakdownCard formatter fallback

`BreakdownCard` from `@hua-labs/ui/data` shares the implementation of
`RoutingBreakdownCard` in `@hua-labs/ui/advanced/dashboard`. Its outer div
receives `className`, inline Dot, and explicit `style`. Explicit style
overrides overlapping Dot values in both WebStylesProvider modes. The
default Web SDUI registry has no BreakdownCard entry.

```tsx
import { BreakdownCard } from "@hua-labs/ui/data";

<BreakdownCard
  segments={[{ id: "card", label: "Card", value: 30 }, { id: "bank", label: "Bank", value: 10 }]}
  className="mt-6"
  dot="p-5"
  style={{ paddingLeft: 24 }}
/>;
```

`BreakdownCard` from `@hua-labs/ui/data` uses its default value/percentage display
when `formatter` returns `null` or `undefined`. Other ReactNode results render
as supplied: `false` hides that display and numeric `0` renders zero. Its numeric
`percentage` argument is based on the segment sum (`50` means `50%`); a zero sum supplies `0`. `totalValue`,
including numeric `0`, overrides only the visible total and does not change the
percentage denominator. These examples use finite nonnegative values and
application-owned custom content. Negative/nonfinite input, theme and physical
AT remain unverified.

### BlogEditor Markdown trust boundary

`parseMarkdown(markdown): string` and the default `BlogEditorPreview` from
`@hua-labs/ui/advanced` synchronously compile **untrusted Markdown** on Node
(including browserless SSR) and browsers. A private, fixed `markdown-it` compiler
has HTML, linkification and highlighting disabled; callers cannot add plugins.
Raw HTML is **literal text**, including event attributes, SVG and iframe tags.
This intentionally changes the old raw-HTML passthrough behavior. Parser errors
propagate; raw input is never used as an HTML fallback.

The supported subset keeps headings, emphasis/strong/deletion, `-`/`*` bullet
lists, inline/fenced code, quotes, rules, line breaks and Markdown links, with the
existing fixed styling classes. Code remains literal. Images/media/embeds,
ordered lists, tables and automatic links are not enabled by this change.

Links must pass the compiler's dangerous-link validation **and** the fixed
package policy after entity/backslash normalization: explicit HTTP(S), `mailto:`,
relative paths and fragments. Protocol-relative links (`//host`) are rejected;
external links require explicit HTTP(S). Controls, backslashes, unsupported
schemes, malformed UTF-8 escapes and ambiguous/nested encoded routing forms are
rejected conservatively. Decoded comparisons are never emitted as URLs; the
compiler escapes the original normalized attribute value. Rejected links remain
readable text without an active unsafe anchor. Rendering does not fetch images
or embedded content; clicking a permitted link is still a user navigation.

`renderMarkdown(raw): React.ReactNode` receives the original selected/fallback
language text. A returned string is React text. The application owns arbitrary
React nodes, `dangerouslySetInnerHTML`, URL handling and any HTML sanitizer it
chooses. A callback's presence is not a trust certificate. Applications that
intentionally supported raw HTML must explicitly supply an appropriately reviewed
custom renderer; the shared default does not offer a trusted-HTML switch.

Preview compilation does not rewrite `onSave` data, drafts, translations or
language fallback. `stripMarkdown`/`getMarkdownPreview` are text convenience
helpers, **not HTML sanitizers**. SumDiary's app-local parser and four custom
renderers have a separate owner and are not covered by this default contract.

### BlogEditor container styling

Import `BlogEditor` from `@hua-labs/ui/advanced` or
`@hua-labs/ui/advanced/motion`. Its styled editor container receives
`className`, `dot`, and explicit `style` in the default and compound
layouts. The forwarded ref points to the outer wrapper around that
container. Explicit style overrides overlapping Dot values. Load your
stylesheet for external Tailwind or CSS classes. `maxWidth` sizes the inner
layout and leaves the outer style host in place.

### BlogEditor part styling

The named parts in `@hua-labs/ui/advanced` and
`@hua-labs/ui/advanced/motion` are the same components as the
`BlogEditor.*` parts. Each part applies `className`, `dot`, and explicit
`style` to its existing element. Its ref points to that element.

| Compound part             | Element receiving the class                                 |
| ------------------------- | ----------------------------------------------------------- |
| `BlogEditor.Header`       | Outer `header`                                              |
| `BlogEditor.Metadata`     | Outer metadata `div`                                        |
| `BlogEditor.LanguageTabs` | Outer `div` around the language controls and preview toggle |
| `BlogEditor.Content`      | Outer fields `div`                                          |
| `BlogEditor.Toolbar`      | Outer formatting group `div` when enabled                   |
| `BlogEditor.Preview`      | Outer preview `div`                                         |
| `BlogEditor.Actions`      | Outer actions `div`                                         |
| `BlogEditor.Translate`    | Outer translation controls `div` when enabled               |

Load the stylesheet that defines your classes. Dot supplies caller layout,
and explicit inline style overrides overlapping Dot values. With
`WebStylesProvider`, the editor container and each part in the table use
responsive and supported state rules on their existing elements. Existing base
declarations keep their inline priority over ordinary app classes.
Conditional-only CSS properties follow the app's layer order. Without the
provider, the container and parts use their static inline Dot path.

`BlogEditor.LanguageTabs` keeps its inline sticky stacking order
(`z-index: 10` by default). A conditional token such as `md:z-50` leaves
that inline value in effect. An explicit `style.zIndex` can set the
stacking order. The `glass` and `minimal` variants of `BlogEditor.Metadata`
keep their inline variant backgrounds when a conditional
`background-color` token such as `md:bg-red-500` is present. Use
`style.background` for an explicit override of the variant background.

### BlogEditor input labels

`BlogEditorContent` and `BlogEditorMetadata` from `@hua-labs/ui/advanced` connect
their visible labels to native title, excerpt, content, slug, tags, cover-image
URL and enabled publish/expiry inputs. Each component instance uses stable React
IDs for SSR/hydration and separate editors. Existing `labels` translations and
active-language suffixes remain the accessible field names; placeholders are
input hints rather than replacement labels. The hidden upload input continues
to be opened by its existing upload button.

Label association preserves native label-click focus and the existing editing,
feature-toggle and textarea-ref behavior. It does not add required-field
validation, error announcements, a tab/toolbar keyboard policy, upload ordering
or physical screen-reader certification. Give independent editors separate
draft keys; input IDs do not isolate shared localStorage keys.

### BlogEditor draft cleanup after save

Import `BlogEditor`, its compound components or `BlogEditorProvider` and
`useBlogEditor` from `@hua-labs/ui/advanced`. Auto-save is enabled by default,
uses a debounced localStorage draft (default 3000ms), and can be disabled with
`features={{ enableAutoSave: false }}`. Give separate editors distinct
`autoSaveKey` values; create mode otherwise shares `blog-editor-draft`, while
edit mode needs an explicit key to auto-save. Restoration runs on mount in
create mode only.

`callbacks.onSave(data, publish)` receives that invocation's data snapshot. A
successful save removes the matching current draft and cancels its pending
debounce; it does not delete edits committed while that callback was pending.
Those later edits retain their own auto-save. A rejected callback preserves the
recoverable draft and reports the configured save error. Later edits after a
successful save can auto-save again. Storage failures are caught; localStorage
is a convenience recovery mechanism, not durable server persistence.

The untouched initial data is not auto-saved merely because an Effect is
replayed in development StrictMode or auto-save options change. A restored
valid draft and later field updates retain the existing debounce behavior.
This initial-data guard is not content equality or a general dirty-state API.

Restoration accepts the complete `BlogEditorData` shape: string slug/cover URL,
string-valued multilingual title/excerpt/content maps, string-array tags, and
string-or-null publishedAt. Optional expiresAt may be absent, null or a string.
Malformed JSON, non-object roots, partial records and wrong field types are
ignored, retaining initial data; the invalid stored value is not deleted on
mount. This is a shape check, not date/URL/content validation or migration.
Extra fields are preserved when the required shape is valid. Normal subsequent
editing can replace the stored draft through auto-save.

This contract does not establish conflict resolution between editors/tabs,
async translation or upload ordering, keyboard toolbar behavior, theme
completeness, or physical assistive-technology support.

### BlogEditor language and format controls

`BlogEditor.LanguageTabs` retains its public name and visual layout, while its
language controls are native buttons in the labelled language selection group. The current
language has `aria-pressed="true"`. Use Tab/Shift+Tab to move among buttons and
Enter/Space to activate them. Preview/Edit is a separate native action outside
that language group. No tabpanel relationship or roving arrow-key navigation is
claimed.

`BlogEditor.Toolbar` similarly groups named native format buttons in its
labelled formatting group. Its existing Enter/Space activation inserts markdown through the
provided textarea ref and returns focus to the textarea. Built-in Ctrl+B/I/K
shortcuts are not registered or advertised. Applications own any custom shortcut
layer; the exported `ToolbarItem.shortcut` metadata type is unchanged.

Selectors using the former tab/tablist/toolbar roles, aria-selected or global
`tab-{language}` IDs must use the named groups/buttons and aria-pressed instead.
These controls switch one editor's content or insert formatting; the general
Tabs component's tabpanel/keyboard contract is a separate surface. Physical AT,
OS shortcuts/IME, RTL and rapid ref/language changes remain unverified.

The [APG tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) describes
associated panels and arrow-key focus. The [APG toolbar pattern](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)
also describes managed arrow-key focus. BlogEditor exposes native button groups
for its existing interaction model; the previous specialized roles are removed.
Existing group-label text is unchanged.

### UI 4: theme and component ownership

Theme variables are ordinary CSS; the optional Tailwind adapter does not own their existence. The existing foundation resolves base → brand → app colors. Dot expresses styles; UI chooses semantic roles. `dot()` still returns a style object, so this change is not a migration of all UI defaults to CSS classes.

Button defaults to no shadow and no transform on hover. Color changes provide hover feedback; `hover="scale"` remains explicit. Card defaults to a flat card surface without border/shadow; outline is transparent with a 1px border and elevated uses the raised surface plus md shadow. Explicit shadow and dot/style overrides remain available. Textarea defaults to resize="none"; opt into vertical/horizontal/both.

Elevation geometry belongs to `--hua-elevation-shadow-sm/md/lg/xl/2xl`; components select levels rather than manufacture offsets. `--hua-ui-brand-shadow-*` and `--hua-ui-app-shadow-*` override these theme values. Raised/overlay surfaces use corresponding theme variables. Large shadows are for floating layers, not routine buttons. These values still require visual acceptance.

### UI 4: customizable native Select

UI 4 progressively enhances single native Select controls with `appearance: base-select` and `::picker(select)` behind a CSS feature query. Native option values, change events, form participation and reset remain browser-owned; selection is not reimplemented as a custom listbox. The component emits its scoped stylesheet for SSR and isolated entries. Unsupported browsers retain the existing native popup. Multiple selects do not opt in.

Supported picker width follows the trigger; long option labels wrap within that width and the list scrolls. The default lower trigger corners become square while open, with rounded lower picker corners. Explicit caller radius/appearance styles remain authoritative and may opt out of that default join. Browser placement above the trigger, other engines and physical assistive technology are not newly accepted by this change.

The enhanced native picker stays below its control, limits its scroll viewport to the remaining screen height, and centers the closed value vertically. Radius changes are immediate; color and focus transitions remain.

With the Web styles provider, use `dot` for responsive trigger styles and
`style` for explicit overrides. The picker anchor, checkmark mask, and
indicator measurements stay instance-local. Provider-free rendering and
existing runtime raw classes retain the inline Select route.

### UI 4: inline links and compact focus

A link-variant Button with omitted `size` follows surrounding text, without a default button box. An explicitly supplied size restores that size's height and padding. Explicit Dot/style and Slot child styling keep their existing precedence; shadow and hover effects remain opt-in. Button focus uses one 1px ring. The reviewed playground exposes the rendered `LinkFocusExample.tsx` source and native activation/cancellation controls.

Autocomplete's popup owns its maximum height. Its inner scroll viewport shrinks inside the popup border instead of repeating the outer maximum height; the existing floating gap and native selection behavior are preserved.

### UI 4 native scrollbar and open Select focus

The recommended theme applies thin native scrollbars through low-specificity
base CSS, without a Tailwind dependency. Set `--hua-scrollbar-width: auto` on a
scope to restore normal width. `--hua-scrollbar-thumb` and
`--hua-scrollbar-track` customize the theme-aware colors. ScrollArea keeps its
own hover/scroll/always visibility policy; caller inline styles still override
these defaults. Forced-colors mode retains system scrollbar colors.

In supporting customizable-select browsers, the open Select trigger and native
picker share a compact perimeter focus treatment. The header keeps the top and
side edges and the picker continues the side and bottom edges. The option's own
keyboard indicator remains separate. An inset picker outline preserves the
rounded border above the native scrollbar track. Native selection, form values,
keyboard behavior and unsupported-browser fallback remain owned by the browser.
This change does not establish identical scrollbar geometry on every OS.

### UI 4 Select text overflow defaults

In the customizable native picker, the closed value uses the browser-owned
`selectedcontent` element and one-line ellipsis. Open options wrap to at most two
lines, then show ellipsis. Native option text, accessible names and submitted
values remain complete; no string slicing or JavaScript selection is used.
The display subtree is browser-owned, including during React hydration. After an
uncanceled form reset, the component reattaches that display to refresh the
browser clone without changing selection; canceled resets and unmounts are preserved.
The selected checkmark has its own column, and the trigger reserves its existing
trailing icon space. Multiple selects and unsupported native pickers retain their
platform presentation. Applications should provide additional detail outside the
control when two lines cannot distinguish choices.

The customizable picker uses the existing `Icon name="check"` and its inherited
IconProvider set/weight for the selected marker. Its layout size stays 16px and
its color follows the selected option foreground. A private SVG mask adapter
bridges the rendered Icon to the browser pseudo-element without inserting icons
into option text. Until hydration/image decoding, or if CSP blocks data images,
the native check remains. Multiple selects keep their native presentation.
