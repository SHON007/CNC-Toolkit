export type ComponentCategory =
  | "servo-amplifier"
  | "spindle-drive"
  | "power-supply"
  | "display-backlight"
  | "encoder-feedback"
  | "other";

export type RepairStatus = "operational" | "inspection" | "in-repair" | "replaced";

export interface ComponentRepairRecord {
  id: string;
  machineName: string;
  controlModel?: string;
  category: ComponentCategory;
  partNumber?: string;
  symptom: string;
  status: RepairStatus;
  estimatedCost?: number;
  notes?: string;
  updatedAt: string;
}

export function summarizeRepairs(records: ComponentRepairRecord[]): {
  total: number;
  activeIssues: number;
  totalEstimatedCost: number;
} {
  const activeIssues = records.filter(
    (r) => r.status === "inspection" || r.status === "in-repair"
  ).length;
  const totalEstimatedCost = Number(
    records.reduce((acc, r) => acc + (r.estimatedCost ?? 0), 0).toFixed(2)
  );
  return {
    total: records.length,
    activeIssues,
    totalEstimatedCost,
  };
}
