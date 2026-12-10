export interface MaintenanceTask {
  id: string;
  machineId: string;
  title: string;
  intervalHours: number;
  lastRunHours: number;
  notes?: string;
}

export interface MaintenanceStatus {
  task: MaintenanceTask;
  hoursRemaining: number;
  isDue: boolean;
}

export function evaluateMaintenance(
  task: MaintenanceTask,
  currentMachineHours: number
): MaintenanceStatus {
  if (task.intervalHours <= 0) {
    throw new Error("Interval hours must be greater than 0");
  }
  const nextDueAt = task.lastRunHours + task.intervalHours;
  const hoursRemaining = Number((nextDueAt - currentMachineHours).toFixed(1));
  return {
    task,
    hoursRemaining,
    isDue: hoursRemaining <= 0,
  };
}
