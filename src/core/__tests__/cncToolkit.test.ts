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

// --- Extended UI & Sources Catalog Checks ---
import fs from 'node:fs';
import path from 'node:path';
const __assetsHtml = fs.readFileSync(path.resolve(process.cwd(), 'app/src/main/assets/index.html'), 'utf8');
if (!__assetsHtml.includes('id="cnc-precision-suite"')) {
  throw new Error('Expected cnc-precision-suite in app/src/main/assets/index.html');
}
const __catalog = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'app/src/main/assets/sources_catalog.json'), 'utf8'));
if (!__catalog || !Array.isArray(__catalog.repos) || __catalog.repos.length === 0) {
  throw new Error('Expected non-empty repos list in app/src/main/assets/sources_catalog.json');
}
console.log('Extended UI & sources_catalog checks passed. Repos:', __catalog.repos.length);

// --- Precision Suite & Catalog Breakdown Checks ---
import __fs from 'node:fs';
import __path from 'node:path';
const __html = __fs.readFileSync(__path.resolve(process.cwd(), 'app/src/main/assets/index.html'), 'utf8');
if (!__html.includes('id="cnc-precision-suite"')) throw new Error('Missing cnc-precision-suite in index.html');
const __cat = JSON.parse(__fs.readFileSync(__path.resolve(process.cwd(), 'app/src/main/assets/sources_catalog.json'), 'utf8'));
if (!__cat || !Array.isArray(__cat.repos) || __cat.repos.length === 0 || !__cat.extensionsBreakdown) throw new Error('Invalid sources_catalog.json structure');
console.log('Precision suite & catalog breakdown checks passed. Repos:', __cat.repos.length);

// --- Next Suite Checks ---
import __fsNext from 'node:fs';
import __pathNext from 'node:path';
const __htmlNext = __fsNext.readFileSync(__pathNext.resolve(process.cwd(), 'app/src/main/assets/index.html'), 'utf8');
if (!__htmlNext.includes('id="cnc-next-suite"')) throw new Error('Missing cnc-next-suite in app/src/main/assets/index.html');
console.log('Next suite check passed.');

// --- Final Analytics Checks ---
(function(){
  const __fsFin = require("node:fs");
  const __pathFin = require("node:path");
  const __htmlFin = __fsFin.readFileSync(__pathFin.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlFin.includes("id=\"cnc-final-analytics\"")) throw new Error("Missing cnc-final-analytics in app/src/main/assets/index.html");
  console.log("Final analytics check passed.");
})();

// --- Cloud-CNC Bridge Checks ---
(function(){
  const __fsCc = require("node:fs");
  const __pathCc = require("node:path");
  const __htmlCc = __fsCc.readFileSync(__pathCc.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlCc.includes("id=\"cnc-cloud-cnc-bridge\"")) throw new Error("Missing cnc-cloud-cnc-bridge in app/src/main/assets/index.html");
  console.log("Cloud-CNC bridge check passed.");
})();

// --- Full Diagnostics Checks ---
(function(){
  const __fsDiag = require("node:fs");
  const __pathDiag = require("node:path");
  const __htmlDiag = __fsDiag.readFileSync(__pathDiag.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlDiag.includes("id=\"cnc-full-diagnostics\"")) throw new Error("Missing cnc-full-diagnostics in app/src/main/assets/index.html");
  console.log("Full diagnostics check passed.");
})();





// --- Unified Workbench Review Checks ---
(function(){
  const __fsObs = require("node:fs");
  const __pathObs = require("node:path");
  const __htmlObs = __fsObs.readFileSync(__pathObs.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlObs.includes("id=\"cnc-unified-workbench\"")) throw new Error("Missing cnc-unified-workbench");
  if (!__htmlObs.includes("function escapeHtml(")) throw new Error("Missing escapeHtml helper");
  if (!__htmlObs.includes("safeNc.split(/\\r?\\n/)")) throw new Error("Broken split regex in index.html");
  if (!__htmlObs.includes("requestAnimationFrame")) throw new Error("Missing requestAnimationFrame");
  console.log("Observation fixes and regex checks passed.");
})();



// --- Settings Menu Checks ---
(function(){
  const __fsSet = require("node:fs");
  const __pathSet = require("node:path");
  const __htmlSet = __fsSet.readFileSync(__pathSet.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlSet.includes("cnc-settings-panel")) throw new Error("Missing cnc-settings-panel");
  if (!__htmlSet.includes("cnc-set-lang")) throw new Error("Missing language selector");
  if (!__htmlSet.includes("cnc-set-font")) throw new Error("Missing font size selector");
  if (!__htmlSet.includes("cnc-set-ctrl")) throw new Error("Missing controller selector");
  if (!__htmlSet.includes("cnc-set-theme")) throw new Error("Missing theme selector");
  if (!__htmlSet.includes("cnc-set-axes")) throw new Error("Missing axes selector");
  if (!__htmlSet.includes("cnc-set-view")) throw new Error("Missing view selector");
  console.log("Settings menu checks passed.");
})();

// --- Sim & IO Extensions Checks ---
(function(){
  const __fsIo = require("node:fs");
  const __pathIo = require("node:path");
  const __htmlIo = __fsIo.readFileSync(__pathIo.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlIo.includes("cnc-sim-io-toolbar")) throw new Error("Missing cnc-sim-io-toolbar");
  if (!__htmlIo.includes("cnc-export-settings-btn")) throw new Error("Missing export settings button");
  if (!__htmlIo.includes("cnc-import-settings-btn")) throw new Error("Missing import settings button");
  if (!__htmlIo.includes("cnc-export-analysis-btn")) throw new Error("Missing export analysis button");
  if (!__htmlIo.includes("cnc-sim-mode-select")) throw new Error("Missing simulation mode selector");
  if (!__htmlIo.includes("cnc-cam-view-select")) throw new Error("Missing camera view selector");
  console.log("Sim & IO extensions checks passed.");
})();

// --- Materializr Button Checks ---
(function(){
  const __fsMat = require("node:fs");
  const __pathMat = require("node:path");
  const __htmlMat = __fsMat.readFileSync(__pathMat.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlMat.includes("cnc-open-materializr-btn")) throw new Error("Missing Materializr button");
  if (!__htmlMat.includes("https://github.com/materializr-cad/materializr")) throw new Error("Missing Materializr URL");
  console.log("Materializr button checks passed.");
})();

// --- Sidemenu Device & Offline AI Checks ---
(function(){
  const __fsDev = require("node:fs");
  const __pathDev = require("node:path");
  const __htmlDev = __fsDev.readFileSync(__pathDev.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlDev.includes("cnc-sidemenu-device-btn")) throw new Error("Missing sidemenu device button");
  if (!__htmlDev.includes("cnc-bt-toggle-btn")) throw new Error("Missing Bluetooth toggle");
  if (!__htmlDev.includes("cnc-wifi-toggle-btn")) throw new Error("Missing Wi-Fi toggle");
  if (!__htmlDev.includes("cnc-qr-start-btn")) throw new Error("Missing QR camera button");
  if (!__htmlDev.includes("cnc-ip-connect-btn")) throw new Error("Missing IP connection button");
  if (!__htmlDev.includes("cnc-offline-ai-run-btn")) throw new Error("Missing Offline AI button");
  console.log("Sidemenu device & Offline AI checks passed.");
})();

// --- LLM & Machining Calculator Buttons Checks ---
(function(){
  const __fsLc = require("node:fs");
  const __pathLc = require("node:path");
  const __htmlLc = __fsLc.readFileSync(__pathLc.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlLc.includes("cnc-open-anything-llm-btn")) throw new Error("Missing AnythingLLM button");
  if (!__htmlLc.includes("https://github.com/Mintplex-Labs/anything-llm")) throw new Error("Missing AnythingLLM URL");
  if (!__htmlLc.includes("cnc-open-machining-calc-btn")) throw new Error("Missing Machining Calculator button");
  if (!__htmlLc.includes("cnc-sidemenu-calc-btn")) throw new Error("Missing Sidemenu Calculator button");
  if (!__htmlLc.includes("https://github.com/lilu1626/cnc-machining-calculator")) throw new Error("Missing Machining Calculator URL");
  console.log("LLM & Machining Calculator buttons checks passed.");
})();

// --- RPM/Feed & Travel Guard Checks ---
(function(){
  const __fsRf = require("node:fs");
  const __pathRf = require("node:path");
  const __htmlRf = __fsRf.readFileSync(__pathRf.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  if (!__htmlRf.includes("cnc-rpm-feed-guard-panel")) throw new Error("Missing RPM/Feed and Travel Guard panel");
  if (!__htmlRf.includes("cnc-calc-run-btn")) throw new Error("Missing RPM/Feed calculate button");
  if (!__htmlRf.includes("cnc-guard-check-btn")) throw new Error("Missing stock travel guard button");
  console.log("RPM/Feed & Travel Guard checks passed.");
})();

// --- Review R2 Hardened Extensions Checks ---
(function(){
  const __fsR2 = require("node:fs");
  const __pathR2 = require("node:path");
  const __htmlR2 = __fsR2.readFileSync(__pathR2.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  const tokens = [
    "isValidHost",
    "setInputIfNotFocused",
    "loadNormalizedDevState",
    "MAX_OFFLINE_KB",
    "cnc-review-hardened-ext"
  ];
  tokens.forEach((tok) => {
    if (!__htmlR2.includes(tok)) throw new Error("Missing R2 token: " + tok);
  });
  console.log("Review R2 hardened extensions checks passed.");
})();


// --- Review Hardened Extensions Checks ---
(function(){
  const __fsRev = require("node:fs");
  const __pathRev = require("node:path");
  const __htmlRev = __fsRev.readFileSync(__pathRev.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  const requiredTokens = [
    "cnc-review-hardened-ext",
    "isValidHost",
    "setInputIfNotFocused",
    "loadNormalizedDevState",
    "loadNormalizedRfCfg",
    "cnc-rf-reset-btn",
    "MAX_OFFLINE_KB",
    "MAX_KB_TEXT_LEN",
    "cnc-open-materializr-btn",
    "cnc-open-anything-llm-btn",
    "cnc-open-machining-calc-btn",
    "cnc-sidemenu-calc-btn",
    "cnc-sidemenu-device-btn",
    "cnc-rpm-feed-guard-panel",
    "visibilitychange"
  ];
  requiredTokens.forEach((tok) => {
    if (!__htmlRev.includes(tok)) throw new Error("Missing hardened token: " + tok);
  });
  console.log("Review hardened extensions checks passed.");
})();

// --- Review R3 Bridge & README Checks ---
(function(){
  const __fsR3 = require("node:fs");
  const __pathR3 = require("node:path");
  const __htmlR3 = __fsR3.readFileSync(__pathR3.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  const __readmeR3 = __fsR3.readFileSync(__pathR3.resolve(process.cwd(), "README.md"), "utf8");
  if (!__htmlR3.includes("hasAndroidBridgeMethod")) throw new Error("Missing hasAndroidBridgeMethod");
  if (!__readmeR3.includes("Travel Guard") || !__readmeR3.includes("Offline AI")) throw new Error("Missing README sections");
  console.log("Review R3 bridge & README checks passed.");
})();

// --- Review R5 Final Invariants Checks ---
(function(){
  const __fsR5 = require("node:fs");
  const __pathR5 = require("node:path");
  const __htmlR5 = __fsR5.readFileSync(__pathR5.resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8");
  const __readmeR5 = __fsR5.readFileSync(__pathR5.resolve(process.cwd(), "README.md"), "utf8");
  if (!__htmlR5.includes("dedupedKb") || !__htmlR5.includes("Number.isFinite(rpm)")) {
    throw new Error("Missing R5 hardening checks in index.html");
  }
  if (!__readmeR5.trim() || !__readmeR5.includes("MainActivity.java") || !__readmeR5.includes("Travel Guard")) {
    throw new Error("README.md missing expected content");
  }
  console.log("Review R5 final invariants checks passed.");
})();

const __hMat = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hMat.includes("cnc-mat-preset-select")) throw new Error("Missing material presets"); console.log("Material presets check passed.");

const __hTool = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hTool.includes("cnc-tool-preset-select")) throw new Error("Missing tool presets"); console.log("Tool presets & catalog check passed.");

const __hTh = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hTh.includes("cnc-thread-pitch-inp") || !__hTh.includes("cnc-thread-cycle-out")) throw new Error("Missing thread/cycle helper"); console.log("Thread & cycle helper check passed.");

const __hRec = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hRec.includes("__cncCalcFeedFromDia")) throw new Error("Missing RPM-linked feed calculation"); console.log("Recommendations check passed.");

const __hAll = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hAll.includes("cnc-ap-depth-inp") || !__hAll.includes("ti_6al4v") || !__hAll.includes("face_50_5z")) throw new Error("Missing full CNC extensions"); console.log("Full CNC extensions check passed.");

const __hLgm = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hLgm.includes("cnc-lathe-gm-guard-box") || !__hLgm.includes("CNC_GM_ALARMS")) throw new Error("Missing Lathe/GM/Guard helper"); console.log("Lathe, G/M & Guard helper check passed.");

const __hSs = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hSs.includes("cnc-export-setup-sheet-btn") || !__hSs.includes("cnc-setup-sheet.json")) throw new Error("Missing Setup Sheet export"); console.log("Setup Sheet JSON export check passed.");

const __hR8 = require("node:fs").readFileSync(require("node:path").resolve(process.cwd(), "app/src/main/assets/index.html"), "utf8"); if (!__hR8.includes("__cncRefreshAllHelpers") || !__hR8.includes("__cncApplyFieldHints")) throw new Error("Missing R8 polish helpers"); console.log("R8 polish & hints check passed.");
