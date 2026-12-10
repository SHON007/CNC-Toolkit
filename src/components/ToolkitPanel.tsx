import React, { useEffect, useMemo, useState } from "react";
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
  summarizeRepairs,
  type MachineKind,
  type ComponentCategory,
  type ComponentRepairRecord,
  type MaintenanceTask,
  loadFromStorage,
  saveToStorage,
} from "../core";

type ActiveTab = "technician" | "maintenance" | "repairs" | "gcode";

export const ToolkitPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("technician");
  const [machineKind, setMachineKind] = useState<MachineKind>(() => loadFromStorage<MachineKind>("cnc_toolkit_machine_kind", "mill"));
  const [controlFamily, setControlFamily] = useState("Heidenhain TNC / iTNC / PILOT");
  const [symptomInput, setSymptomInput] = useState("280-03E8");
  const [aiReport, setAiReport] = useState(
    "Въведете код на аларма или симптом (напр. 280-03E8, 231-4003, вибрации в шпиндела) и натиснете 'Анализирай'."
  );

  // Превантивна поддръжка (списък със задачи по машина)
  const [machineHours, setMachineHours] = useState<number>(() => loadFromStorage<number>("cnc_toolkit_machine_hours", 1420));
  const [tasks, setTasks] = useState<MaintenanceTask[]>(() =>
    loadFromStorage<MaintenanceTask[]>("cnc_toolkit_maint_tasks", [
      {
        id: "t-1",
        machineId: "M-01",
        title: "Проверка на шпиндел, лагери и охлаждане",
        intervalHours: 250,
        lastRunHours: 1200,
        notes: "Архивирай параметрите на управлението",
      },
      {
        id: "t-2",
        machineId: "M-01",
        title: "Филтри, хидравлика/диелектрик и направляващи",
        intervalHours: 500,
        lastRunHours: 1100,
      },
    ])
  );
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskInterval, setNewTaskInterval] = useState(250);

  // Ремонт на компоненти
  const [repairs, setRepairs] = useState<ComponentRepairRecord[]>(() =>
    loadFromStorage<ComponentRepairRecord[]>("cnc_toolkit_repairs", [
      {
        id: "r-1",
        machineName: "Фреза / Център #1",
        controlModel: "Heidenhain",
        category: "spindle-drive",
        symptom: "Прегряване на шпинделен модул при натоварване",
        status: "inspection",
        estimatedCost: 450,
        updatedAt: new Date().toISOString().slice(0, 10),
      },
    ])
  );
  const [repairMachine, setRepairMachine] = useState("CNC Машина #1");
  const [repairCategory, setRepairCategory] = useState<ComponentCategory>("servo-amplifier");
  const [repairSymptom, setRepairSymptom] = useState("");
  const [repairCost, setRepairCost] = useState(0);

  // Режими на рязане и G-code / файл / снимка
  const [diameterMm, setDiameterMm] = useState(10);
  const [flutes, setFlutes] = useState(4);
  const [cuttingSpeedMMin, setCuttingSpeedMMin] = useState(120);
  const [feedPerToothMm, setFeedPerToothMm] = useState(0.05);
  const [gcodeText, setGcodeText] = useState<string>(() => loadFromStorage<string>("cnc_toolkit_gcode", "G21 G90\nG0 Z50\nM30"));
  const [statusMsg, setStatusMsg] = useState("");


  useEffect(() => { saveToStorage("cnc_toolkit_machine_kind", machineKind); }, [machineKind]);
  useEffect(() => { saveToStorage("cnc_toolkit_machine_hours", machineHours); }, [machineHours]);
  useEffect(() => { saveToStorage("cnc_toolkit_maint_tasks", tasks); }, [tasks]);
  useEffect(() => { saveToStorage("cnc_toolkit_repairs", repairs); }, [repairs]);
  useEffect(() => { saveToStorage("cnc_toolkit_gcode", gcodeText); }, [gcodeText]);

  const activeProfile = useMemo(() => getMachineProfile(machineKind), [machineKind]);
  const diagnostics = useMemo(() => buildDiagnosticChecklist(symptomInput), [symptomInput]);
  const repairSummary = useMemo(() => summarizeRepairs(repairs), [repairs]);
  const gcodeAudit = useMemo(() => auditGcode(gcodeText), [gcodeText]);
  const programReport = useMemo(
    () => analyzeAndRepairProgram(gcodeText, machineKind),
    [gcodeText, machineKind]
  );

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
        error: e instanceof Error ? e.message : "Невалидни стойности",
      };
    }
  }, [diameterMm, flutes, cuttingSpeedMMin, feedPerToothMm]);

  function handleRunAiTechnician() {
    const topMatch = diagnostics[0];
    const header = [
      `Машина: ${activeProfile.labelBg} (${controlFamily})`,
      `Вход: ${symptomInput || "(празно)"}`,
      topMatch
        ? `Намерена аларма: ${topMatch.alarm.code} — ${topMatch.alarm.description}`
        : "Няма директно съвпадение в базата — приложен общ сервизен протокол.",
      "",
      "Стъпки за проверка:",
      ...(topMatch
        ? topMatch.checklist
        : [
            "Проверете точния код на алармата и състоянието на аварийния стоп / врати.",
            "Проверете захранващите напрежения, светодиодите на серво/шпинделните модули и реферирането на осите.",
            ...activeProfile.safetyChecks.map((s) => `Профил ${activeProfile.labelBg}: ${s}`),
          ]),
    ];
    setAiReport(header.join("\n"));
  }

  function handleAddMaintenanceTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        machineId: activeProfile.labelBg,
        title: newTaskTitle.trim(),
        intervalHours: Math.max(1, Number(newTaskInterval) || 100),
        lastRunHours: machineHours,
      },
    ]);
    setNewTaskTitle("");
  }

  function handleAddRepair(e: React.FormEvent) {
    e.preventDefault();
    if (!repairSymptom.trim()) return;
    setRepairs((prev) => [
      {
        id: `r-${Date.now()}`,
        machineName: repairMachine.trim() || activeProfile.labelBg,
        controlModel: controlFamily,
        category: repairCategory,
        symptom: repairSymptom.trim(),
        status: "in-repair",
        estimatedCost: Math.max(0, Number(repairCost) || 0),
        updatedAt: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setRepairSymptom("");
    setRepairCost(0);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await readProgramFromFile(file);
    setGcodeText(text);
    setStatusMsg(`Заредена програма от файл/флашка: ${file.name}`);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg("Разпознаване на текст от снимка...");
    try {
      const text = await extractProgramTextFromImage(file);
      if (text.trim()) {
        setGcodeText(text.trim());
        setSymptomInput((prev) => prev || text.trim().slice(0, 40));
        setStatusMsg(`Разпознат текст от снимка: ${file.name}`);
      } else {
        setStatusMsg("Не е открит текст в снимката.");
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Грешка при OCR");
    }
  }

  return (
    <section className="toolkit-panel" style={{ fontVariantNumeric: "tabular-nums" }}>
      <h2>CNC-Toolkit — Диагностика, Профилактика и Ремонти</h2>

      <div>
        <strong>Вид машина:</strong>{" "}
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
        <p>
          Активен профил: <strong>{activeProfile.labelBg}</strong> — {activeProfile.spindleOrPowerHint}
        </p>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <button type="button" onClick={() => setActiveTab("technician")}>
          AI Technician &amp; Аларми
        </button>
        <button type="button" onClick={() => setActiveTab("maintenance")}>
          Превантивна поддръжка
        </button>
        <button type="button" onClick={() => setActiveTab("repairs")}>
          Ремонт на компоненти ({repairSummary.activeIssues} активни)
        </button>
        <button type="button" onClick={() => setActiveTab("gcode")}>
          Програми, Флашка / Снимка &amp; Режими
        </button>
      </div>

      {activeTab === "technician" && (
        <div>
          <h3>AI Technician &amp; База аларми</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <input
              type="text"
              value={controlFamily}
              onChange={(e) => setControlFamily(e.target.value)}
              placeholder="Управление (Heidenhain, Fanuc, Haas...)"
            />
            <input
              type="text"
              value={symptomInput}
              onChange={(e) => setSymptomInput(e.target.value)}
              placeholder="Код на аларма или симптом..."
            />
            <button type="button" onClick={handleRunAiTechnician}>
              Анализирай
            </button>
            <label>
              Снимка за анализ:
              <input type="file" accept="image/*" capture="environment" onChange={handleImageUpload} />
            </label>
          </div>
          <pre style={{ whiteSpace: "pre-wrap" }}>{aiReport}</pre>
          <p>Съответствия в базата с аларми: {diagnostics.length}</p>
        </div>
      )}

      {activeTab === "maintenance" && (
        <div>
          <h3>Превантивна поддръжка</h3>
          <label>
            Текущи моточасове на машината:{" "}
            <input
              type="number"
              value={machineHours}
              onChange={(e) => setMachineHours(Number(e.target.value))}
            />
          </label>
          <ul>
            {tasks.map((t) => {
              const st = evaluateMaintenance(t, machineHours);
              return (
                <li key={t.id}>
                  <strong>{t.title}</strong> ({t.machineId}) —{" "}
                  {st.isDue
                    ? `ПРОСРОЧЕНА (${Math.abs(st.hoursRemaining)} ч.)`
                    : `остават ${st.hoursRemaining} ч.`}
                </li>
              );
            })}
          </ul>
          <form onSubmit={handleAddMaintenanceTask} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Нова задача за профилактика..."
            />
            <input
              type="number"
              value={newTaskInterval}
              onChange={(e) => setNewTaskInterval(Number(e.target.value))}
              placeholder="Интервал (ч.)"
            />
            <button type="submit">Добави задача</button>
          </form>
        </div>
      )}

      {activeTab === "repairs" && (
        <div>
          <h3>Ремонт на компоненти и сервизен дневник</h3>
          <p>
            Записи: {repairSummary.total} | Активни ремонти/проверки: {repairSummary.activeIssues} |
            Очаквани разходи: {repairSummary.totalEstimatedCost}
          </p>
          <form onSubmit={handleAddRepair} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <input
              type="text"
              value={repairMachine}
              onChange={(e) => setRepairMachine(e.target.value)}
              placeholder="Машина"
            />
            <select
              value={repairCategory}
              onChange={(e) => setRepairCategory(e.target.value as ComponentCategory)}
            >
              <option value="servo-amplifier">Сервоусилвател</option>
              <option value="spindle-drive">Шпинделен модул</option>
              <option value="power-supply">Захранващ блок</option>
              <option value="display-backlight">Дисплей / подсветка</option>
              <option value="encoder-feedback">Енкодер / обратна връзка</option>
              <option value="other">Друг компонент</option>
            </select>
            <input
              type="text"
              value={repairSymptom}
              onChange={(e) => setRepairSymptom(e.target.value)}
              placeholder="Описание на повредата..."
            />
            <input
              type="number"
              value={repairCost}
              onChange={(e) => setRepairCost(Number(e.target.value))}
              placeholder="Сума"
            />
            <button type="submit">Запиши ремонт</button>
          </form>
          <ul>
            {repairs.map((r) => (
              <li key={r.id}>
                <strong>{r.machineName}</strong> [{r.category}] — {r.symptom} ({r.status})
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTab === "gcode" && (
        <div>
          <h3>Програми (флашка / файл / снимка), анализ, поправка и режими на рязане</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <label>
              Файл / флашка:
              <input
                type="file"
                accept=".nc,.gcode,.cnc,.txt,.h,.i,.tap,.mpf,text/*"
                onChange={handleFileUpload}
              />
            </label>
            <label>
              Снимка / OCR:
              <input type="file" accept="image/*" capture="environment" onChange={handleImageUpload} />
            </label>
            <button
              type="button"
              onClick={() => {
                setGcodeText(programReport.fixedCode);
                setStatusMsg(`Приложени поправки: ${programReport.fixesApplied.length}`);
              }}
            >
              Поправи кода
            </button>
          </div>
          {statusMsg && <p><strong>Статус:</strong> {statusMsg}</p>}
          <textarea
            rows={5}
            style={{ width: "100%" }}
            value={gcodeText}
            onChange={(e) => setGcodeText(e.target.value)}
          />
          <p>
            Забележки: {programReport.issues.length} | Базови предупреждения: {gcodeAudit.warnings.length}
          </p>
          <div>
            <strong>Режими на рязане:</strong>{" "}
            D=<input type="number" value={diameterMm} onChange={(e) => setDiameterMm(Number(e.target.value))} />{" "}
            Z=<input type="number" value={flutes} onChange={(e) => setFlutes(Number(e.target.value))} />{" "}
            Vc=<input type="number" value={cuttingSpeedMMin} onChange={(e) => setCuttingSpeedMMin(Number(e.target.value))} />{" "}
            fz=<input type="number" step="0.01" value={feedPerToothMm} onChange={(e) => setFeedPerToothMm(Number(e.target.value))} />{" "}
            {speeds.ok ? (
              <span>
                → <strong>{speeds.data.rpm} RPM</strong> / <strong>{speeds.data.feedRateMmMin} mm/min</strong>
              </span>
            ) : (
              <span>{speeds.error}</span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
