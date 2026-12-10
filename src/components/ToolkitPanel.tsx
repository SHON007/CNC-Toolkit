import React, { useMemo, useState } from "react";
import {
  calculateFeedsAndSpeeds,
  auditGcode,
  buildDiagnosticChecklist,
  evaluateMaintenance,
} from "../core";

export const ToolkitPanel: React.FC = () => {
  const [diameterMm, setDiameterMm] = useState(10);
  const [flutes, setFlutes] = useState(4);
  const [cuttingSpeedMMin, setCuttingSpeedMMin] = useState(120);
  const [feedPerToothMm, setFeedPerToothMm] = useState(0.05);
  const [alarmQuery, setAlarmQuery] = useState("");
  const [gcodeText, setGcodeText] = useState("G21 G90\nG0 Z50\nM30");

  const speeds = useMemo(() => {
    try {
      return {
        ok: true as const,
        data: calculateFeedsAndSpeeds({
          diameterMm,
          flutes,
          cuttingSpeedMMin,
          feedPerToothMm,
        }),
      };
    } catch (e) {
      return {
        ok: false as const,
        error: e instanceof Error ? e.message : "Invalid input",
      };
    }
  }, [diameterMm, flutes, cuttingSpeedMMin, feedPerToothMm]);

  const gcodeAudit = useMemo(() => auditGcode(gcodeText), [gcodeText]);
  const diagnostics = useMemo(
    () => buildDiagnosticChecklist(alarmQuery),
    [alarmQuery]
  );

  const sampleMaint = useMemo(
    () =>
      evaluateMaintenance(
        {
          id: "spindle-1",
          machineId: "CNC-1",
          title: "Spindle & Coolant Check",
          intervalHours: 250,
          lastRunHours: 1200,
        },
        1420
      ),
    []
  );

  return (
    <section className="toolkit-panel" style={{ fontVariantNumeric: "tabular-nums" }}>
      <h2>CNC-Toolkit Core Suite</h2>

      <div>
        <h3>Feeds &amp; Speeds</h3>
        <label>
          D (mm):
          <input
            type="number"
            value={diameterMm}
            onChange={(e) => setDiameterMm(Number(e.target.value))}
          />
        </label>
        <label>
          Flutes:
          <input
            type="number"
            value={flutes}
            onChange={(e) => setFlutes(Number(e.target.value))}
          />
        </label>
        <label>
          Vc (m/min):
          <input
            type="number"
            value={cuttingSpeedMMin}
            onChange={(e) => setCuttingSpeedMMin(Number(e.target.value))}
          />
        </label>
        <label>
          fz (mm):
          <input
            type="number"
            step="0.01"
            value={feedPerToothMm}
            onChange={(e) => setFeedPerToothMm(Number(e.target.value))}
          />
        </label>
        {speeds.ok ? (
          <p>
            RPM: <strong>{speeds.data.rpm}</strong> | Feed:{" "}
            <strong>{speeds.data.feedRateMmMin} mm/min</strong>
          </p>
        ) : (
          <p>{speeds.error}</p>
        )}
      </div>

      <div>
        <h3>G-Code Guard</h3>
        <textarea
          rows={4}
          value={gcodeText}
          onChange={(e) => setGcodeText(e.target.value)}
        />
        <p>
          Lines: {gcodeAudit.lineCount} | Warnings: {gcodeAudit.warnings.length}
        </p>
      </div>

      <div>
        <h3>Heidenhain Alarms</h3>
        <input
          type="text"
          placeholder="Search code or text..."
          value={alarmQuery}
          onChange={(e) => setAlarmQuery(e.target.value)}
        />
        <p>Matches: {diagnostics.length}</p>
      </div>

      <div>
        <h3>Preventative Maintenance</h3>
        <p>
          {sampleMaint.task.title}: {sampleMaint.hoursRemaining}h remaining
        </p>
      </div>
    </section>
  );
};
