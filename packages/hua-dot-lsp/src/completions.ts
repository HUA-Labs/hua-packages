import { createDotAuthoring } from "@hua-labs/dot/authoring";

export type { CompletionEntry } from "@hua-labs/dot/authoring";

export const {
  getAllCompletions,
  getCompletionsForPrefix,
  getCompletionByLabel,
} = createDotAuthoring();
