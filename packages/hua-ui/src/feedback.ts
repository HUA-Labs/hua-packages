/**
 * Feedback Components Entrypoint
 *
 * 피드백/알림 관련 컴포넌트들의 엔트리 포인트입니다.
 * Toast, Alert, LoadingSpinner, Tooltip 등을 포함합니다.
 *
 * Entry point for all feedback/notification components.
 * Includes Toast, Alert, LoadingSpinner, Tooltip.
 *
 * @example
 * import { ToastProvider, useToast } from '@hua-labs/ui/feedback';
 * import { Alert, AlertSuccess, AlertError } from '@hua-labs/ui/feedback';
 * import '@hua-labs/ui/styles/toast.css';
 *
 * Note: Alert, LoadingSpinner, Tooltip also remain in core (@hua-labs/ui)
 * as they are atomic, frequently-used components.
 */

// Toast (requires Provider + CSS)
export { ToastProvider, useToast, useToastSafe } from "./components/Toast";
export type {
  Toast,
  ToastProviderProps,
  ToastSlotProps,
  ToastVisualSlotProps,
} from "./components/Toast";

// Alert
export {
  Alert,
  AlertSuccess,
  AlertWarning,
  AlertError,
  AlertInfo,
} from "./components/Alert";

// Loading
export { LoadingSpinner } from "./components/LoadingSpinner";
export type { LoadingSpinnerProps } from "./components/LoadingSpinner";

// Tooltip
export { Tooltip, TooltipLight, TooltipDark } from "./components/Tooltip";

// EmptyState (promoted from dashboard)
export { DashboardEmptyState as EmptyState } from "./components/dashboard/EmptyState";
export type { DashboardEmptyStateProps as EmptyStateProps } from "./components/dashboard/EmptyState";

export { ErrorState } from "./components/ErrorState";
export type { ErrorStateProps } from "./components/ErrorState";
