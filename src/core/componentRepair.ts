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

export const COMPONENT_CATEGORY_LABELS: Record<ComponentCategory, string> = {
  "servo-amplifier": "Сервоусилвател / Axis Drive",
  "spindle-drive": "Шпинделен модул / Spindle Drive",
  "power-supply": "Захранващ блок / PSU",
  "display-backlight": "Дисплей / Подсветка / Inverter",
  "encoder-feedback": "Енкодер / Линийка / Обратна връзка",
  other: "Друг компонент",
};

export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> = {
  operational: "Изправен",
  inspection: "Диагностика / Проверка",
  "in-repair": "В ремонт",
  replaced: "Подменен",
};

export function summarizeRepairs(records: ComponentRepairRecord[]): {
  total: number;
  activeIssues: number;
  operationalCount: number;
  replacedCount: number;
  totalEstimatedCost: number;
} {
  const activeIssues = records.filter(
    (r) => r.status === "inspection" || r.status === "in-repair"
  ).length;
  const operationalCount = records.filter((r) => r.status === "operational").length;
  const replacedCount = records.filter((r) => r.status === "replaced").length;
  const totalEstimatedCost = Number(
    records.reduce((acc, r) => acc + (Number.isFinite(r.estimatedCost) ? Number(r.estimatedCost) : 0), 0).toFixed(2)
  );
  return {
    total: records.length,
    activeIssues,
    operationalCount,
    replacedCount,
    totalEstimatedCost,
  };
}
