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
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Невалиден JSON файл за бекъп.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Невалиден JSON файл за бекъп.");
  }
  const parsedSnapshot = parsed as Partial<ToolkitSnapshot>;
  return {
    version: typeof parsedSnapshot.version === "number" ? parsedSnapshot.version : 1,
    exportedAt:
      typeof parsedSnapshot.exportedAt === "string"
        ? parsedSnapshot.exportedAt
        : new Date().toISOString(),
    machineKind: (parsedSnapshot.machineKind as MachineKind) || "mill",
    machineHours: typeof parsedSnapshot.machineHours === "number" ? parsedSnapshot.machineHours : 0,
    controlFamily:
      typeof parsedSnapshot.controlFamily === "string"
        ? parsedSnapshot.controlFamily
        : "Heidenhain TNC / iTNC / PILOT",
    gcodeText: typeof parsedSnapshot.gcodeText === "string" ? parsedSnapshot.gcodeText : "",
    machines: Array.isArray(parsedSnapshot.machines) ? parsedSnapshot.machines : [],
    tasks: Array.isArray(parsedSnapshot.tasks) ? parsedSnapshot.tasks : [],
    repairs: Array.isArray(parsedSnapshot.repairs) ? parsedSnapshot.repairs : [],
  };
}
