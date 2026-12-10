import assert from "node:assert/strict";
import {
  calculateFeedsAndSpeeds,
  auditGcode,
  evaluateMaintenance,
  getMachineProfile,
  analyzeAndRepairProgram,
  summarizeRepairs,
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
  { id: "m1", machineId: "CNC-1", title: "Oil", intervalHours: 100, lastRunHours: 500 },
  580
);
assert.equal(maint.hoursRemaining, 20);
assert.equal(maint.isDue, false);

const edmProfile = getMachineProfile("wire-edm");
assert.equal(edmProfile.labelBg, "Нишкова ерозия");

const repaired = analyzeAndRepairProgram("GO1 X20 Y15", "lathe");
assert.ok(repaired.fixedCode.includes("G01 X20 Y15"));
assert.ok(repaired.fixedCode.includes("M30"));
assert.ok(repaired.issues.some((i) => i.includes("G50")));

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

assert.deepEqual(loadFromStorage("non_existent_key_test", { ok: true }), { ok: true });

console.log("All CNC-Toolkit core unit tests passed.");
