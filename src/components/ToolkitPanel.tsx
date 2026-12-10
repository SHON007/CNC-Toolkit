import React, { useMemo, useState } from "react";
import {
  calculateFeedsAndSpeeds,
  auditGcode,
  buildDiagnosticChecklist,
  evaluateMaintenance,
  MACHINE_PROFILES,
  getMachineProfile,
  analyzeAndRepairProgram,
  readProgramFromFile,
  extractProgramTextFromImage,
  type MachineKind,
} from "../core";

export const ToolkitPanel: React.FC = () => {
  const [machineKind, setMachineKind] = useState<MachineKind>("mill");
  const [diameterMm, setDiameterMm] = useState(10);
  const [flutes, setFlutes] = useState(4);
  const [cuttingSpeedMMin, setCuttingSpeedMMin] = useState(120);
  const [feedPerToothMm, setFeedPerToothMm] = useState(0.05);
  const [alarmQuery, setAlarmQuery] = useState("");
  const [gcodeText, setGcodeText] = useState("G21 G90\nG0 Z50\nM30");
  const [statusMsg, setStatusMsg] = useState("");

  const activeProfile = useMemo(() => getMachineProfile(machineKind), [machineKind]);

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
  const programReport = useMemo(
    () => analyzeAndRepairProgram(gcodeText, machineKind),
    [gcodeText, machineKind]
  );
  const diagnostics = useMemo(
    () => buildDiagnosticChecklist(alarmQuery),
    [alarmQuery]
  );

  const sampleMaint = useMemo(
    () =>
      evaluateMaintenance(
        {
          id: "spindle-1",
          machineId: `${activeProfile.labelBg}-1`,
          title: `${activeProfile.labelBg} — профилактика`,
          intervalHours: 250,
          lastRunHours: 1200,
        },
        1420
      ),
    [activeProfile]
  );

  async function handleUsbOrFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await readProgramFromFile(file);
      setGcodeText(content);
      setStatusMsg(`Заредена програма от файл/флашка: ${file.name}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Грешка при четене на файл");
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg("Обработка на снимката...");
    try {
      const ocrText = await extractProgramTextFromImage(file);
      if (ocrText.trim()) {
        setGcodeText(ocrText.trim());
        setStatusMsg(`Разпознат текст от снимка: ${file.name}`);
      } else {
        setStatusMsg("Не е разпознат текст от снимката.");
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Грешка при разпознаване на снимка");
    }
  }

  function handleApplyAutoFix() {
    setGcodeText(programReport.fixedCode);
    setStatusMsg(
      programReport.fixesApplied.length
        ? `Приложени корекции (${programReport.fixesApplied.length})`
        : "Нямаше нужда от автоматични корекции"
    );
  }

  return (
    <section className="toolkit-panel" style={{ fontVariantNumeric: "tabular-nums" }}>
      <h2>CNC-Toolkit — Работен панел</h2>

      <div>
        <h3>Избор на вид машина</h3>
        <div role="group" aria-label="Вид машина">
          {MACHINE_PROFILES.map((prof) => (
            <button
              key={prof.id}
              type="button"
              onClick={() => setMachineKind(prof.id)}
              aria-pressed={machineKind === prof.id}
              style={{ fontWeight: machineKind === prof.id ? "bold" : "normal", marginRight: 6 }}
            >
              {prof.labelBg}
            </button>
          ))}
        </div>
        <p>
          Активна машина: <strong>{activeProfile.labelBg}</strong> ({activeProfile.labelEn}) —{" "}
          {activeProfile.spindleOrPowerHint}
        </p>
      </div>

      <div>
        <h3>Програма от флашка/файл или снимка + анализ и поправка</h3>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
          <label>
            Зареди от флашка / файл:
            <input
              type="file"
              accept=".nc,.gcode,.cnc,.txt,.h,.i,.tap,.mpf,text/*"
              onChange={handleUsbOrFileUpload}
            />
          </label>
          <label>
            Зареди от снимка:
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
            />
          </label>
          <button type="button" onClick={handleApplyAutoFix}>
            Поправи кода автоматично
          </button>
        </div>

        {statusMsg && <p><strong>Статус:</strong> {statusMsg}</p>}

        <textarea
          rows={6}
          style={{ width: "100%" }}
          value={gcodeText}
          onChange={(e) => setGcodeText(e.target.value)}
        />

        <p>
          Редове: {programReport.nonEmptyLines} | Забележки: {programReport.issues.length} |
          Базови предупреждения: {gcodeAudit.warnings.length}
        </p>
        {programReport.issues.length > 0 && (
          <ul>
            {programReport.issues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        )}
        {programReport.fixesApplied.length > 0 && (
          <div>
            <strong>Приложени поправки:</strong>
            <ul>
              {programReport.fixesApplied.map((fix, idx) => (
                <li key={idx}>{fix}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div>
        <h3>Режими на рязане (Feeds &amp; Speeds)</h3>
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
        <h3>Heidenhain аларми</h3>
        <input
          type="text"
          placeholder="Търси код или описание..."
          value={alarmQuery}
          onChange={(e) => setAlarmQuery(e.target.value)}
        />
        <p>Съответствия: {diagnostics.length}</p>
      </div>

      <div>
        <h3>Превантивна поддръжка</h3>
        <p>
          {sampleMaint.task.title}: остават {sampleMaint.hoursRemaining} ч.
        </p>
      </div>
    </section>
  );
};
