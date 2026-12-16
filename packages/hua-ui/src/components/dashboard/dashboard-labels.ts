export {
  controlLabels as dashboardLabels,
  isEnglish,
  type LabelOverrides,
} from "../control-labels";

export const transactionLabels = {
  approved: ["승인", "Approved"],
  pending: ["대기", "Pending"],
  failed: ["실패", "Failed"],
  refunded: ["환불", "Refunded"],
  cancelled: ["취소", "Cancelled"],
  review: ["검토중", "In review"],
} as const;
