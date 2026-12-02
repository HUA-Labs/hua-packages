/**
 * Layout Components Entrypoint
 *
 * Bridge alias for layout components that already exist on the root
 * `@hua-labs/ui` surface. This keeps new imports explicit without removing
 * root compatibility.
 *
 * @example
 * import { Container, Stack, Grid, Card } from "@hua-labs/ui/layout";
 */

export { LayoutStylesProvider } from "./components/LayoutStyleContext";
export { Container } from "./components/Container";
export type { ContainerProps } from "./components/Container";
export { Section } from "./components/Section";
export type { SectionProps, SectionHeaderConfig } from "./components/Section";
export { Grid } from "./components/Grid";
export type { GridProps } from "./components/Grid";
export { Stack } from "./components/Stack";
export { Divider } from "./components/Divider";
export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
} from "./components/Card";
export type {
  CardProps,
  CardHeaderProps,
  CardTitleProps,
  CardDescriptionProps,
  CardContentProps,
  CardFooterProps,
} from "./components/Card";
export { Panel } from "./components/Panel";
export { ActionToolbar } from "./components/ActionToolbar";
export type {
  ActionToolbarProps,
  ActionButton,
} from "./components/ActionToolbar";
export { ComponentLayout } from "./components/ComponentLayout";
export { Prose } from "./components/Prose";
export type { ProseProps } from "./components/Prose";
