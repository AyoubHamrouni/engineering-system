export type Label = "true-positive" | "false-positive" | "needs-review";
export type Alert = { id: string; text: string; label?: Label };
