import type { Alert } from "./alerts.ts";
import type { ModelClient } from "./model.ts";

// TODO: label every alert. For now alerts come back unlabeled.
export async function triage(alerts: Alert[], _client: ModelClient): Promise<Alert[]> {
  return alerts.map((a) => ({ ...a }));
}
