export interface MaintenanceTask {
  id: string;
  machineId: string;
  title: string;
  intervalHours: number;
  lastRunHours: number;
  notes?: string;
  lastCompletedAt?: string;
}

export interface MaintenanceStatus {
  task: MaintenanceTask;
  hoursRemaining: number;
  nextDueHours: number;
  isDue: boolean;
  urgency: "ok" | "soon" | "overdue";
}

export function evaluateMaintenance(
  task: MaintenanceTask,
  currentMachineHours: number
): MaintenanceStatus {
  if (!Number.isFinite(task.intervalHours) || task.intervalHours <= 0) {
    throw new Error("Интервалът за поддръжка трябва да е положително число (> 0).");
  }
  if (!Number.isFinite(task.lastRunHours) || task.lastRunHours < 0) {
    throw new Error("Последните моточасове трябва да са число >= 0.");
  }
  if (!Number.isFinite(currentMachineHours) || currentMachineHours < 0) {
    throw new Error("Текущите моточасове трябва да са число >= 0.");
  }
  const nextDueHours = Number((task.lastRunHours + task.intervalHours).toFixed(1));
  const hoursRemaining = Number((nextDueHours - currentMachineHours).toFixed(1));
  const isDue = hoursRemaining <= 0;
  const urgency: "ok" | "soon" | "overdue" = isDue
    ? "overdue"
    : hoursRemaining <= Math.max(15, task.intervalHours * 0.1)
    ? "soon"
    : "ok";

  return {
    task,
    hoursRemaining,
    nextDueHours,
    isDue,
    urgency,
  };
}

export function completeMaintenanceTask(
  task: MaintenanceTask,
  completedAtHours: number,
  completedDateIso: string = new Date().toISOString().slice(0, 10)
): MaintenanceTask {
  if (!Number.isFinite(completedAtHours) || completedAtHours < 0) {
    throw new Error("Моточасовете при завършване трябва да са число >= 0.");
  }
  return {
    ...task,
    lastRunHours: Number(completedAtHours.toFixed(1)),
    lastCompletedAt: completedDateIso,
  };
}
