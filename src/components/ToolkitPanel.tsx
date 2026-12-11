import React, { useEffect, useMemo, useState } from "react";
import { GcodeToolsPanel } from "./GcodeToolsPanel";
import { CncWiseShell, type ShellSection } from "./CncWiseShell";
import {
  calculateFeedsAndSpeeds,
  auditGcode,
  buildDiagnosticChecklist,
  evaluateMaintenance,
  completeMaintenanceTask,
  MACHINE_PROFILES,
  getMachineProfile,
  analyzeAndRepairProgram,
  readProgramFromFile,
  extractProgramTextFromImage,
  summarizeRepairs,
  COMPONENT_CATEGORY_LABELS,
  REPAIR_STATUS_LABELS,
  loadFromStorage,
  saveToStorage,
  createToolkitSnapshot,
  parseToolkitSnapshot,
  runWithFallback,
  type MachineKind,
  type FleetMachine,
  type ComponentCategory,
  type ComponentRepairRecord,
  type RepairStatus,
  type MaintenanceTask,
} from "../core";

type ActiveTab = ShellSection;

const DEFAULT_MACHINES: FleetMachine[] = [
  {
    id: "mc-1",
    name: "Фреза / Обработващ център #1",
    kind: "mill",
    controlModel: "Heidenhain iTNC 530",
    hours: 1420,
    lastParameterBackup: "2026-11-15",
  },
  {
    id: "mc-2",
    name: "Струг с ЦПУ #2",
    kind: "lathe",
    controlModel: "Fanuc / ManualGuide",
    hours: 2180,
    lastParameterBackup: "2026-10-20",
  },
  {
    id: "mc-3",
    name: "Нишкова ерозия #3",
    kind: "wire-edm",
    controlModel: "Wire EDM CNC",
    hours: 960,
    lastParameterBackup: "2026-12-01",
  },
];

const DEFAULT_TASKS: MaintenanceTask[] = [
  {
    id: "t-1",
    machineId: "mc-1",
    title: "Проверка на шпиндел, лагери и охлаждане",
    intervalHours: 250,
    lastRunHours: 1200,
    notes: "Провери температурата и потока на охлаждащата течност",
  },
  {
    id: "t-2",
    machineId: "mc-1",
    title: "Филтри, хидравлика/диелектрик и направляващи",
    intervalHours: 500,
    lastRunHours: 1100,
    notes: "Провери ниво, налягане и състояние на уплътненията",
  },
];

const DEFAULT_REPAIRS: ComponentRepairRecord[] = [
  {
    id: "r-1",
    machineName: "Фреза / Обработващ център #1",
    controlModel: "Heidenhain iTNC 530",
    category: "spindle-drive",
    symptom: "Проверка на шпинделен модул и термични датчици",
    status: "inspection",
    estimatedCost: 450,
    updatedAt: new Date().toISOString().slice(0, 10),
  },
];

export const ToolkitPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("technician");

  const [machineKind, setMachineKind] = useState<MachineKind>(() =>
    loadFromStorage<MachineKind>("cnc_toolkit_machine_kind", "mill")
  );
  const [controlFamily, setControlFamily] = useState<string>(() =>
    loadFromStorage<string>("cnc_toolkit_control_family", "Heidenhain TNC / iTNC / PILOT")
  );
  const [machineHours, setMachineHours] = useState<number>(() =>
    loadFromStorage<number>("cnc_toolkit_machine_hours", 1420)
  );
  const [machines, setMachines] = useState<FleetMachine[]>(() =>
    loadFromStorage<FleetMachine[]>("cnc_toolkit_machines", DEFAULT_MACHINES)
  );
  const [tasks, setTasks] = useState<MaintenanceTask[]>(() =>
    loadFromStorage<MaintenanceTask[]>("cnc_toolkit_maint_tasks", DEFAULT_TASKS)
  );
  const [repairs, setRepairs] = useState<ComponentRepairRecord[]>(() =>
    loadFromStorage<ComponentRepairRecord[]>("cnc_toolkit_repairs", DEFAULT_REPAIRS)
  );
  const [gcodeText, setGcodeText] = useState<string>(() =>
    loadFromStorage<string>("cnc_toolkit_gcode", "G21 G90\nS1800 M03\nG0 X0 Y0 Z50\nG1 Z-2 F250\nG0 Z50\nM30")
  );
  const [selectedMachineId, setSelectedMachineId] = useState<string>(() =>
    loadFromStorage<string>("cnc_toolkit_selected_machine_id", "")
  );

  // Диагностика / AI Technician
  const [symptomInput, setSymptomInput] = useState("280-03E8");
  const [aiReport, setAiReport] = useState(
    "Въведете код на аларма или симптом (напр. 280-03E8, 231-4003, вибрации, енкодер, захранване) и натиснете 'Анализирай'."
  );
  const [aiBusy, setAiBusy] = useState(false);

  // Нова машина в парка
  const [newMachineName, setNewMachineName] = useState("");
  const [newMachineControl, setNewMachineControl] = useState("Heidenhain");
  const [newMachineHours, setNewMachineHours] = useState(1000);

  // Нова задача за профилактика
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskInterval, setNewTaskInterval] = useState(250);
  const [newTaskNotes, setNewTaskNotes] = useState("");

  // Нов ремонт на компонент
  const [repairMachine, setRepairMachine] = useState("Фреза / Обработващ център #1");
  const [repairCategory, setRepairCategory] = useState<ComponentCategory>("servo-amplifier");
  const [repairPartNumber, setRepairPartNumber] = useState("");
  const [repairSymptom, setRepairSymptom] = useState("");
  const [repairCost, setRepairCost] = useState(0);
  const [repairStatusFilter, setRepairStatusFilter] = useState<"all" | RepairStatus>("all");

  // Режими на рязане и анализ на програми
  const [diameterMm, setDiameterMm] = useState(10);
  const [flutes, setFlutes] = useState(4);
  const [cuttingSpeedMMin, setCuttingSpeedMMin] = useState(120);
  const [feedPerToothMm, setFeedPerToothMm] = useState(0.05);
  const [showDiff, setShowDiff] = useState(false);
  const [snapshotJson, setSnapshotJson] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    saveToStorage("cnc_toolkit_machine_kind", machineKind);
  }, [machineKind]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_control_family", controlFamily);
  }, [controlFamily]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_machine_hours", machineHours);
  }, [machineHours]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_machines", machines);
  }, [machines]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_maint_tasks", tasks);
  }, [tasks]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_repairs", repairs);
  }, [repairs]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_gcode", gcodeText);
  }, [gcodeText]);
  useEffect(() => {
    saveToStorage("cnc_toolkit_selected_machine_id", selectedMachineId);
  }, [selectedMachineId]);

  const activeProfile = useMemo(() => getMachineProfile(machineKind), [machineKind]);
  const diagnostics = useMemo(
    () => buildDiagnosticChecklist(symptomInput, machineKind),
    [symptomInput, machineKind]
  );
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
        error: e instanceof Error ? e.message : "Невалидни параметри за рязане",
      };
    }
  }, [diameterMm, flutes, cuttingSpeedMMin, feedPerToothMm]);

  const filteredRepairs = useMemo(() => {
    if (repairStatusFilter === "all") return repairs;
    return repairs.filter((r) => r.status === repairStatusFilter);
  }, [repairs, repairStatusFilter]);

  function selectMachineKind(kind: MachineKind) {
    setMachineKind(kind);
    const matching = machines.find((m) => m.kind === kind);
    if (matching) {
      setMachineHours(matching.hours);
      setControlFamily(matching.controlModel);
      setRepairMachine(matching.name);
    }
  }

  async function handleRunAiTechnician() {
    setAiBusy(true);
    try {
      const top = diagnostics[0];
      const localLines = [
        `Вид машина: ${activeProfile.labelBg} | Управление: ${controlFamily}`,
        `Категория на проблема: ${top.domainLabelBg}`,
        top.alarm
          ? `Намерена аларма в базата: ${top.alarm.code} — ${top.alarm.description}`
          : "Няма директно съвпадение в базата с аларми — приложен структуриран протокол.",
        "",
        "Вероятни причини:",
        ...top.likelyCauses.map((c) => `• ${c}`),
        "",
        "Стъпки за проверка:",
        ...top.checklist.map((s, i) => `${i + 1}. ${s}`),
        "",
        `Условие за незабавно спиране: ${top.stopCondition}`,
      ].join("\n");

      let aiExtra = "";
      try {
        const result = await runWithFallback({
          models: ["gemini-2.5-flash", "gemini-2.0-flash"],
          prompt: `CNC ${activeProfile.labelBg} (${controlFamily}). Заявка: ${symptomInput}`,
          timeoutMs: 12000,
        });
        aiExtra = result.text;
      } catch {
        // AI е допълнителен слой — локалният диагностичен протокол остава видим и при липса на AI.
        aiExtra = "";
      }

      setAiReport(aiExtra ? `${localLines}\n\n--- Допълнителен AI анализ ---\n${aiExtra}` : localLines);
    } finally {
      setAiBusy(false);
    }
  }

  function handleAddMachine(e: React.FormEvent) {
    e.preventDefault();
    if (!newMachineName.trim()) return;
    const hoursVal = Math.max(0, Number(newMachineHours) || 0);
    const created: FleetMachine = {
      id: `mc-${Date.now()}`,
      name: newMachineName.trim(),
      kind: machineKind,
      controlModel: newMachineControl.trim() || controlFamily,
      hours: hoursVal,
      lastParameterBackup: new Date().toISOString().slice(0, 10),
    };
    setMachines((prev) => [...prev, created]);
    setMachineHours(hoursVal);
    setRepairMachine(created.name);
    setNewMachineName("");
    setStatusMsg(`Добавена машина в парка: ${created.name}`);
  }

  function handleAddMaintenanceTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        machineId: activeProfile.id,
        title: newTaskTitle.trim(),
        intervalHours: Math.max(1, Number(newTaskInterval) || 100),
        lastRunHours: machineHours,
        notes: newTaskNotes.trim() || undefined,
      },
    ]);
    setNewTaskTitle("");
    setNewTaskNotes("");
  }

  function handleCompleteTask(taskId: string) {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? completeMaintenanceTask(t, machineHours) : t
      )
    );
    setStatusMsg(`Задачата е отбелязана като изпълнена при ${machineHours} ч.`);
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
        partNumber: repairPartNumber.trim() || undefined,
        symptom: repairSymptom.trim(),
        status: "in-repair",
        estimatedCost: Math.max(0, Number(repairCost) || 0),
        updatedAt: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setRepairPartNumber("");
    setRepairSymptom("");
    setRepairCost(0);
  }

  function handleUpdateRepairStatus(id: string, nextStatus: RepairStatus) {
    setRepairs((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: nextStatus, updatedAt: new Date().toISOString().slice(0, 10) }
          : r
      )
    );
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
        setStatusMsg("Не е разпознат текст от снимката.");
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Грешка при OCR");
    }
  }

  function handleExportProgramFile() {
    const blob = new Blob([programReport.fixedCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `program_${machineKind}_repaired.nc`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Експортирана програма: program_${machineKind}_repaired.nc`);
  }

  function handleExportSnapshot() {
    const json = createToolkitSnapshot({
      machineKind,
      machineHours,
      controlFamily,
      gcodeText,
      machines,
      tasks,
      repairs,
    });
    setSnapshotJson(json);
    setStatusMsg("Генериран е JSON бекъп на всички данни.");
  }

  function handleImportSnapshot() {
    try {
      const snap = parseToolkitSnapshot(snapshotJson);
      setMachineKind(snap.machineKind);
      setMachineHours(snap.machineHours);
      setControlFamily(snap.controlFamily);
      setGcodeText(snap.gcodeText);
      if (snap.machines.length) setMachines(snap.machines);
      if (snap.tasks.length) setTasks(snap.tasks);
      if (snap.repairs.length) setRepairs(snap.repairs);
      setStatusMsg(`Възстановен бекъп от ${snap.exportedAt}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Грешка при импорт на JSON");
    }
  }

  const shellSection: ShellSection = activeTab;

  function handleShellSelect(next: ShellSection) {
    setActiveTab(next);
  }

  function handleSelectMachineById(id: string) {
    const m = machines.find((x) => x.id === id);
    if (!m) return;
    setSelectedMachineId(id);
    setMachineKind(m.kind);
    setMachineHours(m.hours);
    setControlFamily(m.controlModel);
    setRepairMachine(m.name);
  }

  return (
    <CncWiseShell
      section={shellSection}
      onSelect={handleShellSelect}
      machines={machines}
      selectedMachineId={selectedMachineId}
      onSelectMachine={handleSelectMachineById}
      tasks={tasks}
      repairs={repairs}
      machineHours={machineHours}
      statusMsg={statusMsg}
      onCompleteTask={handleCompleteTask}
    >
    <section
      className="toolkit-panel"
      style={{
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontVariantNumeric: "tabular-nums",
        padding: 16,
      }}
    >
      <header style={{ marginBottom: 12 }}>
        <h2 style={{ margin: "0 0 8px 0" }}>CNC-Toolkit — Професионален сервизен и програмен модул</h2>
        <div role="group" aria-label="Избор на вид машина">
          <strong>Вид машина: </strong>
          {MACHINE_PROFILES.map((prof) => (
            <button
              key={prof.id}
              type="button"
              onClick={() => selectMachineKind(prof.id)}
              aria-pressed={machineKind === prof.id}
              style={{
                fontWeight: machineKind === prof.id ? "700" : "400",
                marginRight: 6,
                marginBottom: 4,
              }}
            >
              {prof.labelBg}
            </button>
          ))}
        </div>
        <p style={{ margin: "6px 0 0 0" }}>
          Активен профил: <strong>{activeProfile.labelBg}</strong> ({activeProfile.labelEn}) —{" "}
          {activeProfile.spindleOrPowerHint}
        </p>
      </header>

      {activeTab === "technician" && (
        <div>
          <h3>AI Technician &amp; База с Heidenhain аларми</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <input
              type="text"
              value={controlFamily}
              onChange={(e) => setControlFamily(e.target.value)}
              placeholder="Управление (Heidenhain, Fanuc, Siemens...)"
            />
            <input
              type="text"
              value={symptomInput}
              onChange={(e) => setSymptomInput(e.target.value)}
              placeholder="Код на аларма или симптом..."
            />
            <button type="button" disabled={aiBusy} onClick={handleRunAiTechnician}>
              {aiBusy ? "Анализиране..." : "Анализирай"}
            </button>
            <label>
              Снимка / OCR:
              <input type="file" accept="image/*" capture="environment" onChange={handleImageUpload} />
            </label>
          </div>
          <p>
            Намерени аларми в базата: <strong>{diagnostics[0]?.alarm ? diagnostics.length : 0}</strong> |
            Категория: <strong>{diagnostics[0]?.domainLabelBg}</strong>
          </p>
          <pre style={{ whiteSpace: "pre-wrap", padding: 10, border: "1px solid #444", borderRadius: 6 }}>
            {aiReport}
          </pre>
        </div>
      )}

      {activeTab === "maintenance" && (
        <div>
          <h3>Превантивна поддръжка и моточасове</h3>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
            <label>
              Текущи моточасове на активната машина:{" "}
              <input
                type="number"
                value={machineHours}
                onChange={(e) => setMachineHours(Number(e.target.value))}
              />
            </label>
            <span>
              Машини в парка: <strong>{machines.length}</strong>
            </span>
          </div>

          <ul>
            {tasks.map((t) => {
              const st = evaluateMaintenance(t, machineHours);
              return (
                <li key={t.id} style={{ marginBottom: 6 }}>
                  <strong>{t.title}</strong> [{t.machineId}] — интервал {t.intervalHours} ч. (последна при {t.lastRunHours} ч.,
                  следваща при {st.nextDueHours} ч.) →{" "}
                  <strong>
                    {st.isDue
                      ? `ПРОСРОЧЕНА с ${Math.abs(st.hoursRemaining)} ч.`
                      : `остават ${st.hoursRemaining} ч.`}
                  </strong>{" "}
                  <button type="button" onClick={() => handleCompleteTask(t.id)}>
                    Маркирай като изпълнена
                  </button>
                </li>
              );
            })}
          </ul>

          <form onSubmit={handleAddMaintenanceTask} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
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
            <input
              type="text"
              value={newTaskNotes}
              onChange={(e) => setNewTaskNotes(e.target.value)}
              placeholder="Бележка..."
            />
            <button type="submit">Добави задача</button>
          </form>

          <h4>Добавяне на машина в машинния парк</h4>
          <form onSubmit={handleAddMachine} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              value={newMachineName}
              onChange={(e) => setNewMachineName(e.target.value)}
              placeholder="Наименование на машината..."
            />
            <input
              type="text"
              value={newMachineControl}
              onChange={(e) => setNewMachineControl(e.target.value)}
              placeholder="Управление..."
            />
            <input
              type="number"
              value={newMachineHours}
              onChange={(e) => setNewMachineHours(Number(e.target.value))}
              placeholder="Моточасове"
            />
            <button type="submit">Добави машина</button>
          </form>
        </div>
      )}

      {activeTab === "repairs" && (
        <div>
          <h3>Ремонт на компоненти и сервизен дневник</h3>
          <p>
            Общо записи: <strong>{repairSummary.total}</strong> | Активни (проверка/ремонт):{" "}
            <strong>{repairSummary.activeIssues}</strong> | Изправни: <strong>{repairSummary.operationalCount}</strong> |
            Подменени: <strong>{repairSummary.replacedCount}</strong> | Очаквани разходи:{" "}
            <strong>{repairSummary.totalEstimatedCost}</strong>
          </p>

          <div style={{ marginBottom: 10 }}>
            <label>
              Филтър по статус:{" "}
              <select
                value={repairStatusFilter}
                onChange={(e) => setRepairStatusFilter(e.target.value as "all" | RepairStatus)}
              >
                <option value="all">Всички</option>
                <option value="inspection">Диагностика / Проверка</option>
                <option value="in-repair">В ремонт</option>
                <option value="operational">Изправен</option>
                <option value="replaced">Подменен</option>
              </select>
            </label>
          </div>

          <form onSubmit={handleAddRepair} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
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
              {Object.entries(COMPONENT_CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={repairPartNumber}
              onChange={(e) => setRepairPartNumber(e.target.value)}
              placeholder="Артикулен / сериен №"
            />
            <input
              type="text"
              value={repairSymptom}
              onChange={(e) => setRepairSymptom(e.target.value)}
              placeholder="Описание на повредата / ремонта..."
            />
            <input
              type="number"
              value={repairCost}
              onChange={(e) => setRepairCost(Number(e.target.value))}
              placeholder="Разход"
            />
            <button type="submit">Запиши компонент</button>
          </form>

          <ul>
            {filteredRepairs.map((r) => (
              <li key={r.id} style={{ marginBottom: 6 }}>
                <strong>{r.machineName}</strong> — {COMPONENT_CATEGORY_LABELS[r.category]}
                {r.partNumber ? ` (${r.partNumber})` : ""}: {r.symptom}{" "}
                {typeof r.estimatedCost === "number" && r.estimatedCost > 0 ? `[${r.estimatedCost}]` : ""}{" "}
                <select
                  value={r.status}
                  onChange={(e) => handleUpdateRepairStatus(r.id, e.target.value as RepairStatus)}
                >
                  {Object.entries(REPAIR_STATUS_LABELS).map(([stKey, stLbl]) => (
                    <option key={stKey} value={stKey}>
                      {stLbl}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTab === "gcode" && (
        <div>
          <h3>Анализ и поправка на програми (флашка/файл или снимка) + режими на рязане</h3>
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
                setStatusMsg(`Приложени автоматични корекции: ${programReport.fixesApplied.length}`);
              }}
            >
              Поправи кода автоматично
            </button>
            <button type="button" onClick={() => setShowDiff((v) => !v)}>
              {showDiff ? "Скрий сравнение Преди/След" : "Покажи сравнение Преди/След"}
            </button>
            <button type="button" onClick={handleExportProgramFile}>
              Експорт (.nc)
            </button>
          </div>

          <textarea
            rows={7}
            style={{ width: "100%" }}
            value={gcodeText}
            onChange={(e) => setGcodeText(e.target.value)}
          />

          <p>
            Редове: <strong>{programReport.nonEmptyLines}</strong> | Забележки:{" "}
            <strong>{programReport.issues.length}</strong> | Автоматични корекции:{" "}
            <strong>{programReport.fixesApplied.length}</strong> | Базови предупреждения:{" "}
            <strong>{gcodeAudit.warnings.length}</strong>
          </p>

          {programReport.issues.length > 0 && (
            <ul>
              {programReport.issues.map((iss, i) => (
                <li key={i}>{iss}</li>
              ))}
            </ul>
          )}

          {programReport.fixesApplied.length > 0 && (
            <div>
              <strong>Приложени корекции:</strong>
              <ul>
                {programReport.fixesApplied.map((fx, i) => (
                  <li key={i}>{fx}</li>
                ))}
              </ul>
            </div>
          )}

          {showDiff && (
            <pre style={{ whiteSpace: "pre-wrap", padding: 10, border: "1px solid #444", borderRadius: 6 }}>
              {programReport.diff
                .map((d) =>
                  d.changed
                    ? `~ [${d.lineNumber}] ПРЕДИ: "${d.before}"  ==>  СЛЕД: "${d.after}"`
                    : `  [${d.lineNumber}] ${d.after}`
                )
                .join("\n")}
            </pre>
          )}

          <div style={{ marginTop: 12 }}>
            <h4>Калкулатор на режими на рязане (Feeds &amp; Speeds)</h4>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <label>
                D (mm):{" "}
                <input
                  type="number"
                  value={diameterMm}
                  onChange={(e) => setDiameterMm(Number(e.target.value))}
                />
              </label>
              <label>
                Зъби (Z):{" "}
                <input
                  type="number"
                  value={flutes}
                  onChange={(e) => setFlutes(Number(e.target.value))}
                />
              </label>
              <label>
                Vc (m/min):{" "}
                <input
                  type="number"
                  value={cuttingSpeedMMin}
                  onChange={(e) => setCuttingSpeedMMin(Number(e.target.value))}
                />
              </label>
              <label>
                fz (mm/зъб):{" "}
                <input
                  type="number"
                  step="0.01"
                  value={feedPerToothMm}
                  onChange={(e) => setFeedPerToothMm(Number(e.target.value))}
                />
              </label>
            </div>
            {speeds.ok ? (
              <p style={{ marginTop: 6 }}>
                Обороти: <strong>{speeds.data.rpm} RPM</strong> | Подаване:{" "}
                <strong>{speeds.data.feedRateMmMin} mm/min</strong>
              </p>
            ) : (
              <p style={{ marginTop: 6 }}>{speeds.error}</p>
            )}
          </div>
        </div>
      )}

      {activeTab === "tools" && (
        <GcodeToolsPanel
          gcodeText={gcodeText}
          onLoadExample={(code) => {
            setGcodeText(code);
            setStatusMsg("Заредена е примерна програма.");
          }}
          onApplyPreset={(p) => {
            setDiameterMm(p.diameterMm);
            setFlutes(p.flutes);
            setCuttingSpeedMMin(p.cuttingSpeedMMin);
            setFeedPerToothMm(p.feedPerToothMm);
            setStatusMsg("Пресетът е приложен към калкулатора за режими (таб 4).");
          }}
        />
      )}

      {activeTab === "backup" && (
        <div>
          <h3>Експорт и импорт на данни (JSON снимка)</h3>
          <p>
            Данните се запазват автоматично в <code>localStorage</code>, а тук можете да генерирате или възстановите пълен JSON бекъп.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <button type="button" onClick={handleExportSnapshot}>
              Генерирай JSON бекъп
            </button>
            <button type="button" onClick={handleImportSnapshot}>
              Възстанови от JSON
            </button>
          </div>
          <textarea
            rows={8}
            style={{ width: "100%" }}
            value={snapshotJson}
            onChange={(e) => setSnapshotJson(e.target.value)}
            placeholder="Натиснете 'Генерирай JSON бекъп' или поставете JSON съдържание за възстановяване..."
          />
        </div>
      )}
    </section>
    </CncWiseShell>
  );
};
