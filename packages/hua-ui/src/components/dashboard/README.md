# Dashboard components

React dashboard building blocks. These are client components; server-rendering
HTML is not the same as importing them into a React Server Component without a
client boundary. Use React 19 and the package's declared peers; see the
[package README](../../../README.md) for installation and the
[detailed guide](../../../DETAILED_GUIDE.md) for theme and provider setup.

## Public imports

Dashboard components are **not exported from `@hua-labs/ui`**. Prefer the split
entries below. The deprecated `@hua-labs/ui/advanced/dashboard` aggregate retains
the original names and aliases for compatibility; it also includes Kanban, whose
optional DnD peers are needed when that entry is bundled. Do not import internal
`src/components` paths in an application.

| Public entry                      | Exports covered here                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `@hua-labs/ui/data`               | StatCard, QuickActionCard, MetricCard, SummaryCard, ProgressCard, ProfileCard, MembershipBadge, ActivityFeed, NotificationCard |
| `@hua-labs/ui/data`               | DashboardGrid, StatsPanel, SectionHeader, BarChart, PieChart, MiniBarChart, TrendChart, YearlyHeatmap                                    |
| `@hua-labs/ui/data`               | Table, DetailDrawer, TransactionDetailDrawer, BreakdownCard, EntityList, SettlementTimeline                                                         |
| `@hua-labs/ui/interactive`        | Toolbar                                                                                                                        |
| `@hua-labs/ui/navigation`         | Sidebar                                                                                                                        |
| `@hua-labs/ui/feedback`           | EmptyState                                                                                                                     |
| `@hua-labs/ui/interactive/kanban` | Kanban and its compound components; see the [Kanban guide](kanban/README.md)                                                   |

Use Table for shared tabular layouts and EntityList for typed records and selection.
Use DetailDrawer with a title and children for generic content. For the 3.x
DetailDrawer props, use TransactionDetailDrawer from the same data entry.
BreakdownCard, Toolbar, Sidebar and EmptyState retain the compatibility
names RoutingBreakdownCard, DashboardToolbar,
DashboardSidebar and DashboardEmptyState.

## Table, explicit actions and controlled detail

This complete example owns its data and selection. `onRefresh` is a notification,
not an HTTP client; the application owns fetching, authorization, errors and
cancellation. No router or backend is assumed. The table action is available by
click or Enter/Space on the row. TransactionDetailDrawer is controlled by `open` and
`onClose`; it does not fetch transaction data or open itself.

<!-- example:ledger -->

```tsx
"use client";

import { useState } from "react";
import {
  Table, TableCaption, TableHead, TableBody, TableHeader, TableRow, TableCell,
  TransactionDetailDrawer,
  type TransactionDetail,
} from "@hua-labs/ui/data";
import { Toolbar } from "@hua-labs/ui/interactive";
import { EmptyState } from "@hua-labs/ui/feedback";

const initialRows: TransactionDetail[] = [
  {
    id: "TX-1",
    merchant: "Sample shop",
    amount: 1200,
    currency: "KRW",
    status: "approved",
    createdAt: "2026-10-01T00:00:00.000Z",
  },
];

export function DashboardLedger() {
  const [rows, setRows] = useState(initialRows);
  const [selected, setSelected] = useState<TransactionDetail>();
  const [refreshes, setRefreshes] = useState(0);
  return (
    <section aria-label="Sample ledger">
      <Toolbar
        title="Transactions"
        meta={<output aria-label="Refresh count">{refreshes}</output>}
        onRefresh={() => setRefreshes((count) => count + 1)}
        actions={[
          { label: "Clear rows", onClick: () => setRows([]) },
          { label: "Restore rows", onClick: () => setRows(initialRows) },
        ]}
      />
      <Table>
        <TableCaption>Sample transactions</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>Merchant</TableHead>
            <TableHead style={{ textAlign: "right" }}>Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? rows.map((row) => (
            <TableRow key={row.id} aria-label={`Open ${row.id}`} onRowAction={() => setSelected(row)}>
              <TableCell>{row.id}</TableCell>
              <TableCell>{row.merchant}</TableCell>
              <TableCell style={{ textAlign: "right" }}>{row.amount}</TableCell>
            </TableRow>
          )) : <TableRow><TableCell colSpan={3}><EmptyState title="No transactions" size="sm" /></TableCell></TableRow>}
        </TableBody>
      </Table>
      <TransactionDetailDrawer
        open={selected !== undefined}
        onClose={() => setSelected(undefined)}
        transaction={selected}
        summary={<p>Selected: {selected?.id}</p>}
        actions={
          <button type="button" onClick={() => setSelected(undefined)}>
            Done
          </button>
        }
      />
    </section>
  );
}
```

- The app owns rows, formatting, filters, loading and empty states. Render cell
  values as children of TableCell. Pass `loading` to TransactionDetailDrawer while fetching.
- TransactionDetailDrawer retains transaction-specific labels and optional `metadata`,
  `settlement`, `fees` and `events`. It is not an arbitrary resource inspector.
  The landed PR2604 preset connects its visible title to the dialog's
  instance-local accessible name, including empty/loading states. Explicit
  `aria-label`/`aria-labelledby` remain caller-owned overrides. The earlier
  unnamed-dialog observation is historical; successful open/close and naming
  evidence are not full accessibility acceptance of this preset.
- TableRow accepts `onRowAction`. Use `aria-label` and `aria-describedby` for
  action names and instructions. Nested controls keep their own activation.

## EntityList item and percentage contract

Import `EntityList` from `@hua-labs/ui/data`. Only `id` and `name` are required.
Each list item contains one non-submit button. Without a selection callback it
is disabled. Use non-interactive metadata. Loading and empty states replace the list.

```tsx
import { EntityList } from "@hua-labs/ui/data";

const projects = [
  { id: "docs", name: "Docs", description: "Open issues", value: 0, slug: "docs" },
] as const;

export function Projects() {
  return <EntityList items={projects} onItemSelect={item => console.log(item.slug)} />;
}
```

Explicit `description` and `value` replace the category/region line and formatted
volume respectively. The legacy dashboard entry also exposes `MerchantList`.
`onItemSelect` supersedes `onMerchantSelect` when both are provided.

`approvalRate` is a percentage value: `98.5` renders `98.5%`, and `0` renders
`0.0%`. The formatter rounds to one decimal without ratio conversion, clamping
or finite-input validation. A ratio such as `0.985` must be converted by the
caller when it means 98.5%; passing it unchanged renders `1.0%`. Earlier fractional
examples were incorrect; the existing percentage formatter and application
examples are preserved. Nested interactive metadata and physical AT need separate
validation.

## Data visualization with a textual alternative

In this source candidate, import `BarChart` and `PieChart` from
`@hua-labs/ui/data`. Both accept the same array of labeled values. Use bars
to compare quantities and a pie for nonnegative parts of a whole.

```tsx
import { BarChart, PieChart } from "@hua-labs/ui/data";

export function Traffic() {
  const data = [{ label: "Search", value: 42 }, { label: "Direct", value: 58 }];
  return <>
    <BarChart title="Visits" data={data} locale="en" />
    <PieChart title="Traffic mix" data={data} donut locale="en" />
  </>;
}
```

The bar defaults are now neutral and solid. Tap a column or focus the chart
and use the left and right arrows to inspect values. The selected value appears below the plot so neighboring values stay visible.
Escape clears the selection. Use `maxBarWidth={12}` on BarChart or MiniBarChart
to cap the painted width at 12px without shrinking the interaction area.
Defaults are 48px and 56px respectively. Narrow columns still fit the available width.
Use a pie legend button to select a slice and press again to clear it.
The pie ignores negative and nonfinite values and shows an empty state for
a zero total. In donut mode, innerRadius is a percentage from 0 to 90.
Keep the legend visible for keyboard interaction. These additions require
the updated package. The 3.1.0 entry does not include PieChart.

Supply finite numbers and matching category/series lengths. BarChart takes
`{ label, value }[]`; TrendChart takes `series` and `categories`; MiniBarChart takes
`number[]`. These are different contracts. Data changes are ordinary React props,
not an imperative chart API. A textual alternative keeps values available without
depending on hover, color or SVG interpretation.

MiniBarChart's default accessible name counts `data`, independently of optional
label length. Empty data renders no bars and zero total, rounded average and
maximum; nonempty negative maxima are preserved. React data updates refresh the
summary and statistics. `showStats={false}` hides the footer, and an explicit
`aria-label` overrides the default name. Existing bar scaling and mouse tooltip
behavior are unchanged; see the Detailed Guide for the public import and limits.

BarChart's generated image name and visible maximum use the actual data maximum,
not `maxValue` or the automatic scale floor. TrendChart's generated name likewise
uses the actual maximum and supplied category count; its empty visual `—` is not
a data category. Empty values have maximum zero. Existing scale and negative-bar
geometry are unchanged. TrendChart's optional SVG point titles contain identical
text in SSR and hydration. Caller `aria-label` overrides remain caller-owned;
these summaries do not replace a complete data table or certify physical AT.

<!-- example:charts -->

```tsx
"use client";

import { useState } from "react";
import { BarChart, TrendChart } from "@hua-labs/ui/data";

export function DashboardCharts() {
  const [expanded, setExpanded] = useState(false);
  const values = expanded ? [8, 12, 20] : [2, 4, 6];
  const categories = ["Monday", "Tuesday", "Wednesday"];
  return (
    <section aria-label="Request counts">
      <button type="button" onClick={() => setExpanded((value) => !value)}>
        Change values
      </button>
      <p aria-live="polite">Requests: {values.join(", ")}</p>
      <BarChart
        title="Requests by day"
        data={categories.map((label, index) => ({
          label,
          value: values[index],
        }))}
        showValues
        showTooltip={false}
        style={{ maxWidth: "100%" }}
      />
      <TrendChart
        series={[{ label: "Requests", data: values }]}
        categories={categories}
        showTooltip={false}
      />
    </section>
  );
}
```

YearlyHeatmap uses a `Record<string, number>` keyed by `YYYY-MM-DD`, with `locale`,
`color` and `labels` overrides. It displays a rolling year relative to the current
local day, not an arbitrary `year` prop. A render after the day changes refreshes
the window and today's border together, including renders caused by new data
with an unchanged locale. No midnight timer is installed: an idle page needs an
application-owned refresh. Near date/time-zone boundaries, make the
application's server/client time policy explicit. The collapsed native `details`
control provides a chronological text list for the same rendered dates, including
zero counts. Open it with Enter/Space to read values without hovering a cell.
`labels.details` names the control (default `Daily data`); `labels.tooltip` and
`locale` also format the list. Keep custom tooltip text meaningful without color
or surrounding visual context. Live data/locale changes preserve the open state.
Invalid numbers, date boundaries and physical screen readers remain unverified.

## Cards and lists: choose the actual contract

These links are contributor source references. Consumers use the public types in
their installed package, not relative source paths. Optional properties are not
shared automatically across every card.

| Component          | Required inputs and notable options                                                                                         | Definition                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| StatCard           | `title`, `value`; description, trend, icon, variant, color, loading                                                         | [StatCardProps](StatCard.tsx)                         |
| MetricCard         | `title`, `value`; chartData/chartLabels/showChart, trend, loading                                                           | [MetricCardProps](MetricCard.tsx)                     |
| SummaryCard        | `title`, `value`; subtitle, badge, footer, showAction/actionLabel, href/onClick                                             | [SummaryCardProps](SummaryCard.tsx)                   |
| QuickActionCard    | `title`; description, icon, href/onClick, loading                                                                           | [QuickActionCardProps](QuickActionCard.tsx)           |
| ProgressCard       | `title`, `current`, `total`; unit, showLabel, showPercentage, size                                                          | [ProgressCardProps](ProgressCard.tsx)                 |
| ProfileCard        | `name`; avatar/avatarAlt, email, membershipTier, settings action/link and visibility switches                               | [ProfileCardProps](ProfileCard.tsx)                   |
| MembershipBadge    | `tier`; label, size, showIcon                                                                                               | [MembershipBadgeProps](MembershipBadge.tsx)           |
| ActivityFeed       | `items: ActivityItem[]` (id, title, timestamp); optional description/badge/metadata/action; maxItems, onViewAll, emptyState | [ActivityFeedProps](ActivityFeed.tsx)                 |
| NotificationCard   | `items: NotificationItem[]` (id, title, message, timestamp); optional type/action/link; maxItems, showCount, emptyState     | [NotificationCardProps](NotificationCard.tsx)         |
| BreakdownCard      | `segments: BreakdownSegment[]` (id, label, value); highlightId, formatter, totals, emptyState                               | [RoutingBreakdownCardProps](RoutingBreakdownCard.tsx) |
| EntityList         | `items: EntityListItem[]` (id, name); onItemSelect, isLoading, filters, emptyState                                      | [EntityListProps](EntityList.tsx)                 |
| SettlementTimeline | `items: SettlementTimelineItem[]` (id, title, status); highlightedId, optional amount/date/meta, emptyState                 | [SettlementTimelineProps](SettlementTimeline.tsx)     |
| StatsPanel         | `items: StatsPanelItem[]` (label, value); columns, title, loading                                                           | [StatsPanelProps](../StatsPanel.tsx)                  |
| SectionHeader      | `title`; description, action                                                                                                | [SectionHeaderProps](../SectionHeader.tsx)            |
| DashboardGrid      | children; columns 1–6, gap, responsive                                                                                      | [DashboardGridProps](DashboardGrid.tsx)               |

NotificationCard callback-only items are native non-submit buttons with Tab,
Enter and Space behavior; items with href remain links, and static items add no
tab stop. Its view-all control and QuickActionCard button variants default to
non-submit actions. If href and onClick are both supplied, href retains its
existing precedence. See the [Detailed Guide](../../../DETAILED_GUIDE.md#dashboard-notification-and-quick-actions).

ProgressCard is not root Progress and does not inherit its range or accessibility
semantics. StatCard supports `emptyState`; QuickActionCard does not. Render
EmptyState conditionally when the component has no such prop. Timestamp
formatting can depend on locale and the clock; use stable dates and an
application-owned SSR policy rather than `new Date()` in two independent renders.

## Navigation and layout

Sidebar consumes `sections: SidebarSection[]`; each section has an id and items,
each item an id and label plus optional href, onClick, active, icon and badge.
Routing/current-route detection is application-owned. Controlled collapse uses
`isCollapsed`/`onToggleCollapsed`; `defaultCollapsed` initializes uncontrolled
collapse. Mobile visibility uses `isMobileOpen`/`onMobileOpenChange`. At
`window.innerWidth <= mobileBreakpoint` (default 1024), it renders its mobile
toggle/overlay path after mounting; this is not just a narrower desktop rail.
Widths default to 72/264px. `pinnedItems`/`onPinnedChange` control pinned entries;
the uncontrolled default pins the first section. Section-collapse state is local.
See [SidebarProps](DashboardSidebar.tsx) for hide controls, slots and deprecated
item/active class-name aliases. This description is not a mobile focus-trap or
physical-device accessibility certification.

DashboardGrid's responsive default is true: one column below 768px, at most two
from 768px, and the requested columns from 1024px. With `responsive={false}`, it
uses the requested count throughout. It does not size the application's outer
navigation, hide overflowing tables or impose an Ops-specific card/divider layout.

## Styling, theme and accessibility boundaries

Use each public type's `dot` and, where supported, `style`. `className` is omitted
from these component props; the previous StatCard className example was invalid.
`<StatCard title="Users" value={100} dot="p-6" style={{ maxWidth: 320 }} />` uses
the actual API. Explicit caller style overrides resolved dot where supported;
a prop on one component does not imply it exists on DetailDrawer or every card.

Load the documented theme/foundation in the application. Components mix semantic
`--color-*` variables, local palettes and component-specific tokens (ActivityFeed
uses `--activity-feed-*`). Adding `.dark` alone does not guarantee that every
card, fixed palette, hover state and chart becomes a complete dark theme. There
is no general automatic Tailwind `dark:` contract for this family. Named icons
use the selected icon provider/catalog; ReactNode is an alternative where the
type allows it, not a font substitution mechanism.

These examples are not proof that every list/card is keyboard-operable. Supply
meaningful text, labels, button types and data alternatives. Verify focus return,
empty/loading/error content, long labels, reduced motion, contrast and keyboard
behavior in the actual composed screen. Browser checks are not physical
assistive-technology tests.

## Example verification

`scripts/check-packed-dashboard-docs.mjs` extracts these two complete TSX examples
and consumes a selected physical UI tarball through public exports. It runs
SSR/hydration and served Chromium interactions without source aliases. Supply
`UI_PACKED_TARBALL` and `UI_PACKED_SHA256`; unchanged product evidence can be
reused without rebuilding. Checks cover table keyboard selection, controlled
detail close/focus, Toolbar actions, empty/restore states, chart prop updates and
narrow light/dark/responsive observations. They do not exercise every entry in
the reference table, fetch data, publish or certify all chart/drawer/sidebar
semantics.

## BreakdownCard formatter values

`formatter(segment, percentage)` receives a numeric percentage of the segment
sum: `50` means `50%`; zero sum gives `0`. A `null`/`undefined` return uses the
default value/percentage display, `false` hides it and numeric `0` remains visible.
`totalValue` is a display override, including `0`, and does not replace the sum
used for percentages. Examples use finite nonnegative values and caller-owned
custom content. Negative/nonfinite input and chart geometry policy are outside
this clarification.

## SettlementTimeline date metadata

Valid `date` strings and Date objects use one parsed instant for localized
visible/accessible text and normalized `<time dateTime>` metadata. A string such
as `Tue, 02 Jan 2024 03:04:05 GMT` now exposes
`2024-01-02T03:04:05.000Z`, matching the Date-object path. Attribute consumers
should use normalized values. Invalid or missing dates remain omitted. Existing
JavaScript Date parsing, locale formatting, statuses and empty-state behavior
remain; timezone policy, extended years and physical AT require separate checks.
