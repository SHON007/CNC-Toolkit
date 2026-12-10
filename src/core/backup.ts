import type { ComponentRepairRecord } from "./componentRepair";
import type { FleetMachine, MachineKind } from "./machineProfiles";
import type { MaintenanceTask } from "./maintenance";

export interface ToolkitSnapshot {
  version: number;
  exportedAt: string;
  machineKind: MachineKind;
  machineHours: number;
  controlFamily: string;
  gcodeText: string;
  machines: FleetMachine[];
  tasks: MaintenanceTask[];
  repairs: ComponentRepairRecord[];
}

export function createToolkitSnapshot(
  payload: Omit<ToolkitSnapshot, "version" | "exportedAt">
): string {
  const snapshot: ToolkitSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...payload,
  };
  return JSON.stringify(snapshot, null, 2);
}

export function parseToolkitSnapshot(rawJson: string): ToolkitSnapshot {
  const parsed = JSON.parse(rawJson) as Partial<ToolkitSnapshot>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Невалиден JSON файл за бекъп.");
  }
  return {
    version: typeof parsed.version === "number" ? parsed.version : 1,
    exportedAt:
      typeof parsed.exportedAt === "string"
        ? parsed.exportedAt
        : new Date().toISOString(),
    machineKind: (parsed.machineKind as MachineKind) || "mill",
    machineHours: typeof parsed.machineHours === "number" ? parsed.machineHours : 0,
    controlFamily:
      typeof parsed.controlFamily === "string"
        ? parsed.controlFamily
        : "Heidenhain TNC / iTNC / PILOT",
    gcodeText: typeof parsed.gcodeText === "string" ? parsed.gcodeText : "",
    machines: Array.isArray(parsed.machines) ? parsed.machines : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    repairs: Array.isArray(parsed.repairs) ? parsed.repairs : [],
  };
}
