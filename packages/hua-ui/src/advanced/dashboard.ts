/**
 * @deprecated Use specific subpath imports instead:
 * - Charts, Cards, Tables, Lists: `@hua-labs/ui/data`
 * - EmptyState: `@hua-labs/ui/feedback`
 * - Sidebar: `@hua-labs/ui/navigation`
 * - Toolbar: `@hua-labs/ui/interactive`
 * - Kanban: `@hua-labs/ui/interactive/kanban`
 */

// ─── All dashboard components (backward compat) ───
export * from "../components/dashboard";
export type * from "../components/dashboard";

// ─── New generic aliases (value + type) ───
export { DashboardEmptyState as EmptyState } from "../components/dashboard/EmptyState";
export type { DashboardEmptyStateProps as EmptyStateProps } from "../components/dashboard/EmptyState";
export { Toolbar } from "../components/Toolbar";
export type { ToolbarProps } from "../components/Toolbar";
export { Sidebar } from "../components/Sidebar";
export type { SidebarProps } from "../components/Sidebar";
export { DetailDrawer } from "../components/dashboard/DetailDrawer";
export type { DetailDrawerProps } from "../components/dashboard/DetailDrawer";
export { RoutingBreakdownCard as BreakdownCard } from "../components/dashboard/RoutingBreakdownCard";
export type { RoutingBreakdownCardProps as BreakdownCardProps } from "../components/dashboard/RoutingBreakdownCard";

// Dashboard-related components
export { StatsPanel } from "../components/StatsPanel";
export type { StatsPanelProps, StatsPanelItem } from "../components/StatsPanel";
export { SectionHeader } from "../components/SectionHeader";
export type { SectionHeaderProps } from "../components/SectionHeader";
