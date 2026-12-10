import assert from "node:assert/strict";
import {
  calculateFeedsAndSpeeds,
  auditGcode,
  evaluateMaintenance,
  completeMaintenanceTask,
  getMachineProfile,
  analyzeAndRepairProgram,
  summarizeRepairs,
  buildDiagnosticChecklist,
  createToolkitSnapshot,
  parseToolkitSnapshot,
  loadFromStorage,
} from "../index";

const fsResult = calculateFeedsAndSpeeds({
  diameterMm: 10,
  flutes: 4,
  cuttingSpeedMMin: 100,
  feedPerToothMm: 0.05,
});
assert.ok(fsResult.rpm > 3180 && fsResult.rpm < 3185);
assert.ok(fsResult.feedRateMmMin > 636);

const badAudit = auditGcode("G01 X10 Y10");
assert.equal(badAudit.hasUnits, false);
assert.equal(badAudit.hasSafeEnd, false);
assert.ok(badAudit.warnings.length >= 2);

const maint = evaluateMaintenance(
  { id: "m1", machineId: "mc-1", title: "Oil", intervalHours: 100, lastRunHours: 500 },
  580
);
assert.equal(maint.hoursRemaining, 20);
assert.equal(maint.isDue, false);

const doneTask = completeMaintenanceTask(maint.task, 600, "2026-12-10");
assert.equal(doneTask.lastRunHours, 600);
assert.equal(doneTask.lastCompletedAt, "2026-12-10");

const edmProfile = getMachineProfile("wire-edm");
assert.equal(edmProfile.labelBg, "Нишкова ерозия");

const repaired = analyzeAndRepairProgram("GO1 X20 Y15", "lathe");
assert.ok(repaired.fixedCode.includes("G01 X20 Y15"));
assert.ok(repaired.fixedCode.includes("M30"));
assert.ok(repaired.diff.some((d) => d.changed));
assert.ok(repaired.issues.some((i) => i.includes("G50")));

const diag = buildDiagnosticChecklist("spindle overheat", "mill");
assert.equal(diag[0].domain, "spindle");
assert.ok(diag[0].checklist.length >= 4);

const summary = summarizeRepairs([
  {
    id: "r1",
    machineName: "Mill 1",
    category: "servo-amplifier",
    symptom: "Fault",
    status: "in-repair",
    estimatedCost: 300,
    updatedAt: "2026-12-10",
  },
]);
assert.equal(summary.total, 1);
assert.equal(summary.activeIssues, 1);
assert.equal(summary.totalEstimatedCost, 300);

const snapJson = createToolkitSnapshot({
  machineKind: "mill",
  machineHours: 1420,
  controlFamily: "Heidenhain",
  gcodeText: "G21 G90\nM30",
  machines: [],
  tasks: [doneTask],
  repairs: [],
});
const parsedSnap = parseToolkitSnapshot(snapJson);
assert.equal(parsedSnap.machineHours, 1420);
assert.equal(parsedSnap.tasks.length, 1);

assert.deepEqual(loadFromStorage("non_existent_key_test", { ok: true }), { ok: true });

console.log("All CNC-Toolkit core unit tests passed.");
