import React, { useState } from "react";
import { useMemo } from "react";
import type { FleetMachine } from "../core/machineProfiles";
import type { MaintenanceTask } from "../core/maintenance";
import type { ComponentRepairRecord } from "../core/componentRepair";

export type ShellSection =
  | "dashboard"
  | "technician"
  | "machines"
  | "maintenance"
  | "notifications"
  | "task-overview"
  | "task-templates"
  | "task-audit"
  | "howto"
  | "alarm-library"
  | "parameters"
  | "expert"
  | "repairs"
  | "gcode"
  | "backup"
  | "tools";

interface Props {
  section: ShellSection;
  onSelect: (s: ShellSection) => void;
  machines: FleetMachine[];
  selectedMachineId: string;
  onSelectMachine: (id: string) => void;
  tasks: MaintenanceTask[];
  repairs: ComponentRepairRecord[];
  machineHours: number;
  statusMsg: string;
  onCompleteTask: (taskId: string) => void;
  children: React.ReactNode;
}

const NAV: { id: ShellSection; label: string; icon: string; group?: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "▦" },
  { id: "technician", label: "AI Technician", icon: "🤖" },
  { id: "machines", label: "Machines", icon: "🔧" },
  { id: "maintenance", label: "Поддръжка", icon: "🛠" },
  { id: "notifications", label: "Notifications", icon: "🔔", group: "OPERATIONS" },
  { id: "task-overview", label: "Task Overview", icon: "☰" },
  { id: "task-templates", label: "Task Templates", icon: "▤" },
  { id: "task-audit", label: "Task Audit Log", icon: "✎" },
  { id: "help-section", label: "Help Guides", icon: "📖", group: "SUPPORT" } as unknown as { id: ShellSection; label: string; icon: string; group?: string },
  { id: "expert", label: "Expert Help", icon: "?", group: "SUPPORT" },
  { id: "howto", label: "How-To Procedures", icon: "☷" },
  { id: "alarm-library", label: "Alarm Library", icon: "⚠" },
  { id: "parameters", label: "Parameter & Settings Library", icon: "📄" },
  { id: "repairs", label: "Ремонти", icon: "🔩" },
  { id: "gcode", label: "Програми / G-code", icon: "⌘" },
  { id: "backup", label: "Бекъп / Експорт", icon: "💾" },
  { id: "tools", label: "Още инструменти", icon: "🧰" },
];

// "help-section" не е реален ShellSection — мапва се към howto в onClick.
const HELP_ID = "help-section" as unknown as ShellSection;

const HOWTO_STEPS: { title: string; steps: string[] }[] = [
  {
    title: "Проверка на хидравлично налягане",
    steps: [
      "Спрете машината и проверете нивото в резервоара при студено масло.",
      "Пуснете помпата и отчетете налягането на главния манометър (обикновено 45–60 bar).",
      "При ниско налягане: проверете филтър, смукателен филтър и регулатора на помпата.",
      "Проверете за течове по маркучи и връзки след помпата.",
    ],
  },
  {
    title: "Проверка на охлаждане (coolant ratio)",
    steps: [
      "Вземете проба от разтвора в пробна чаша.",
      "Измерете с рефрактометър и сравнете с препоръката на производителя (обикновено 5–8%).",
      "При нужда долейте концентрат или вода и разбъркайте за 2–3 минути.",
      "Проверете струята на дюзите и потока към шпиндела.",
    ],
  },
  {
    title: "Бекъп на машинни параметри",
    steps: [
      "Отворете PARAMETER страницата на управлението и запишете на USB/флашка.",
      "Запишете също PMC/PLC програмата (ако има) и офсетите на инструментите.",
      "Експортирайте JSON бекъп от таб „Бекъп / Експорт“ в това приложение.",
      "Съхранявайте копие извън машината (облак или компютър в офиса).",
    ],
  },
  {
    title: "Проверка за механичен луфт по оси",
    steps: [
      "Загрейте машината 10–15 минути с движение по всички оси.",
      "Индикаторен часовник срещу маса/шпиндел, движение ± по дадената ос.",
      "Запишете отклонението при смяна на посоката (backlash) за всяка ос.",
      "При стойности над норматив — проверете сачмено-винтова двойка и гайки.",
    ],
  },
  {
    title: "Проверка на биене в конуса на шпиндела (runout)",
    steps: [
      "Извадете инструмента, почистете конуса и оправката.",
      "Монтирайте индикатор върху оправка близо до носа на шпиндела.",
      "Завъртете шпиндела бавно ръчно и отчетете пълното биене.",
      "Сравнете с норматива в ръководството на машината (обикновено ≤ 0.01 mm).",
    ],
  },
];

const PARAM_LIBRARY: { code: string; title: string; note: string }[] = [
  { code: "#SA90", title: "Параметър оси", note: "Примерен запис — попълнете стойности от вашата машина." },
  { code: "#SA91", title: "Параметър оси", note: "Примерен запис — попълнете стойности от вашата машина." },
  { code: "#SA92", title: "Параметър оси", note: "Примерен запис — попълнете стойности от вашата машина." },
  { code: "#SA93", title: "Параметър оси", note: "Примерен запис — попълнете стойности от вашата машина." },
  { code: "#SA94", title: "Параметър оси", note: "Примерен запис — попълнете стойности от вашата машина." },
  { code: "#SA95", title: "Параметър оси", note: "Примерен запис — попълнете стойности от вашата машина." },
];

export const CncWiseShell: React.FC<Props> = (props) => {
  const { section, onSelect, machines, selectedMachineId, onSelectMachine, tasks, repairs, machineHours, statusMsg, onCompleteTask, children } = props;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState<string | null>(null);
  const [auditText, setAuditText] = useState<Record<string, string>>({});
  const [templateName, setTemplateName] = useState("");

  const overdueCount = useMemo(
    () => tasks.filter((t) => machineHours >= t.lastRunHours + t.intervalHours).length,
    [tasks, machineHours]
  );
  const activeRepairs = useMemo(
    () => repairs.filter((r) => r.status === "inspection" || r.status === "in-repair").length,
    [repairs]
  );
  const selectedMachine = machines.find((m) => m.id === selectedMachineId);

  const navItem = (item: (typeof NAV)[number]) => {
    const active = item.id === HELP_ID ? section === "howto" : section === item.id;
    return (
      <button
        key={item.label}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => {
          onSelect(item.id === HELP_ID ? "howto" : item.id);
          setSidebarOpen(false);
        }}
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          width: "100%",
          textAlign: "left",
          padding: "10px 14px",
          border: 0,
          borderLeft: active ? "4px solid #22c55e" : "4px solid transparent",
          background: active ? "rgba(34,197,94,.14)" : "transparent",
          color: active ? "#22c55e" : "#4b5563",
          fontWeight: active ? 700 : 500,
          cursor: "pointer",
          fontSize: 15,
        }}
      >
        <span aria-hidden="true" style={{ width: 22, textAlign: "center" }}>{item.icon}</span>
        <span>{item.label}</span>
        {item.id === "notifications" && overdueCount > 0 && (
          <span style={{ marginLeft: "auto", background: "#dc2626", color: "#fff", borderRadius: 999, padding: "0 7px", fontSize: 12, fontWeight: 700 }}>
            {overdueCount}
          </span>
        )}
      </button>
    );
  };

  let lastGroup: string | undefined;
  const navList = NAV.map((item) => {
    const groupHeader = item.group && item.group !== lastGroup
      ? (
          <div key={`g-${item.group}`} style={{ padding: "16px 14px 4px", fontSize: 12, letterSpacing: 1, color: "#9ca3af", fontWeight: 700 }}>
            {item.group}
          </div>
        )
      : null;
    lastGroup = item.group;
    return [<React.Fragment key={`f-${item.label}`}>{groupHeader}{navItem(item)}</React.Fragment>];
  });

  const sidebarStyle: React.CSSProperties = {
    background: "#111827",
    color: "#e5e7eb",
    width: 252,
    flex: "0 0 252px",
    display: "flex",
    flexDirection: "column",
    minHeight: "100%",
  };
  const mobileSidebarStyle: React.CSSProperties = {
    ...sidebarStyle,
    position: "fixed",
    inset: "0 auto 0 0",
    zIndex: 60,
    boxShadow: "0 0 40px rgba(0,0,0,.5)",
    transform: sidebarOpen ? "none" : "translateX(-102%)",
    transition: "transform .18s ease",
  };

  const isMobileSection = ["dashboard", "notifications", "task-overview", "task-templates", "task-audit", "howto", "alarm-library", "parameters", "expert"].includes(section);

  return (
    <div style={{ display: "flex", alignItems: "stretch", minHeight: "100vh", background: "#f3f4f6", color: "#111827", fontFamily: "system-ui, sans-serif" }}>
      <style>{`@media (max-width: 860px){ .cw-side-desktop{display:none!important} } @media (min-width: 861px){ .cw-side-mobile{display:none!important} }`}</style>

      {/* Desktop sidebar */}
      <aside className="cw-side-desktop" style={sidebarStyle} aria-label="Основна навигация">
        <div style={{ padding: "16px 16px 8px", fontSize: 22, fontWeight: 800 }}>
          <span style={{ color: "#22c55e" }}>CNC</span>
          <span style={{ fontStyle: "italic" }}>Wise</span>
          <span style={{ fontSize: 12, verticalAlign: "super", color: "#9ca3af" }}> Toolkit</span>
        </div>
        <nav style={{ overflowY: "auto", paddingBottom: 12 }}>{navList}</nav>
        <div style={{ marginTop: "auto", padding: 14, borderTop: "1px solid #1f2937", fontSize: 13, color: "#9ca3af" }}>
          {selectedMachine ? `${selectedMachine.name} · ${selectedMachine.controlModel}` : "Няма избрана машина"}
        </div>
      </aside>

      {/* Mobile drawer */}
      <aside className="cw-side-mobile" style={mobileSidebarStyle} aria-label="Основна навигация (мобилна)">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 14 }}>
          <span style={{ fontSize: 20, fontWeight: 800 }}>
            <span style={{ color: "#22c55e" }}>CNC</span><span style={{ fontStyle: "italic" }}>Wise</span>
          </span>
          <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Затвори меню" style={{ background: "none", border: 0, color: "#e5e7eb", fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>
        <nav style={{ overflowY: "auto", paddingBottom: 12 }}>{navList}</nav>
      </aside>
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", zIndex: 50 }} className="cw-side-mobile" />
      )}

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header style={{ position: "sticky", top: 0, zIndex: 40, background: "#111827", color: "#fff", display: "flex", alignItems: "center", gap: 10, padding: "10px 14px" }}>
          <button type="button" className="cw-side-mobile" onClick={() => setSidebarOpen(true)} aria-label="Отвори меню" style={{ background: "none", border: 0, color: "#fff", fontSize: 20, cursor: "pointer" }}>☰</button>
          <strong style={{ fontSize: 17 }}>
            <span style={{ color: "#22c55e" }}>CNC</span><span style={{ fontStyle: "italic" }}>Wise</span>
          </strong>
          <span style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
            <button type="button" onClick={() => onSelect("notifications")} aria-label="Известия" style={{ background: "#1f2937", color: "#fff", border: "1px solid #374151", borderRadius: 8, padding: "6px 10px", cursor: "pointer" }}>
              🔔{overdueCount > 0 ? ` ${overdueCount}` : ""}
            </button>
            <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: "50%", background: "#22c55e", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>👤</span>
          </span>
        </header>

        {statusMsg && (
          <p style={{ margin: "10px 14px 0", padding: "8px 10px", border: "1px solid #9ca3af", borderRadius: 6, background: "#fff" }}>
            <strong>Статус:</strong> {statusMsg}
          </p>
        )}

        <main style={{ padding: 14, maxWidth: 1100, width: "100%", margin: "0 auto" }}>
          {section === "dashboard" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>Dashboard</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
                {[
                  ["Машини", String(machines.length)],
                  ["Задачи за поддръжка", String(tasks.length)],
                  ["Просрочени задачи", String(overdueCount)],
                  ["Активни ремонти", String(activeRepairs)],
                  ["Моточасове (активна)", `${machineHours} ч.`],
                ].map(([k, v]) => (
                  <div key={k} style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, background: "#f9fafb" }}>
                    <div style={{ color: "#6b7280", fontSize: 13 }}>{k}</div>
                    <div style={{ fontSize: 24, fontWeight: 800 }}>{v}</div>
                  </div>
                ))}
              </div>
              <p style={{ marginTop: 12 }}>
                Изберете машина от менюто <strong>Machines</strong>, проверете известията или отворете AI Technician за аларма.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => onSelect("technician")} style={{ background: "#22c55e", color: "#fff", border: 0, borderRadius: 8, padding: "9px 14px", fontWeight: 700, cursor: "pointer" }}>AI Technician</button>
                <button type="button" onClick={() => onSelect("machines")} style={{ border: "1px solid #9ca3af", background: "#fff", borderRadius: 8, padding: "9px 14px", cursor: "pointer" }}>Машини</button>
                <button type="button" onClick={() => onSelect("task-overview")} style={{ border: "1px solid #9ca3af", background: "#fff", borderRadius: 8, padding: "9px 14px", cursor: "pointer" }}>Задачи</button>
              </div>
            </div>
          )}

          {section === "machines" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>Machines</h2>
              <p style={{ color: "#6b7280", marginTop: -6 }}>{machines.length} machines in your workspace</p>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "#6b7280", fontSize: 13 }}>
                      <th style={th}>NAME</th><th style={th}>MAKE / CONTROL</th><th style={th}>MODEL</th><th style={th}>OPTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {machines.map((m) => (
                      <tr key={m.id} style={{ borderTop: "1px solid #e5e7eb", background: m.id === selectedMachineId ? "#f0fdf4" : "transparent" }}>
                        <td style={td}>{m.id === selectedMachineId ? "🟢 " : ""}{m.name}</td>
                        <td style={td}>{m.controlModel}</td>
                        <td style={td}>{m.kind}</td>
                        <td style={td}>
                          <button type="button" onClick={() => onSelectMachine(m.id)} style={{ background: "#22c55e", color: "#fff", border: 0, borderRadius: 6, padding: "6px 12px", fontWeight: 700, cursor: "pointer" }}>View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {machines.length === 0 && <p>Няма машини — добавете в таб „Поддръжка“.</p>}
            </div>
          )}

          {section === "notifications" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>Notifications</h2>
              {tasks.length === 0 && <p>Няма известия.</p>}
              <ul>
                {tasks.map((t) => {
                  const remaining = t.lastRunHours + t.intervalHours - machineHours;
                  const due = remaining <= 0;
                  const soon = !due && remaining <= Math.max(15, t.intervalHours * 0.1);
                  return (
                    <li key={t.id} style={{ marginBottom: 8 }}>
                      <strong>{t.title}</strong> —{" "}
                      <span style={{ color: due ? "#dc2626" : soon ? "#d97706" : "#059669", fontWeight: 700 }}>
                        {due ? `Просрочена с ${Math.abs(Math.round(remaining * 10) / 10)} ч.` : soon ? `Due soon — остават ${Math.round(remaining * 10) / 10} ч.` : `Scheduled — остават ${Math.round(remaining * 10) / 10} ч.`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {(section === "task-overview" || section === "task-templates" || section === "task-audit") && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>
                {section === "task-overview" ? "Task Overview" : section === "task-templates" ? "Task Templates" : "Task Audit Log"}
              </h2>
              {section === "task-templates" && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                  <input value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Име на шаблон за задача…" style={{ flex: "1 1 220px", padding: 8 }} />
                  <button type="button" disabled={!templateName.trim()} onClick={() => setTemplateName("")} style={{ background: "#22c55e", color: "#fff", border: 0, borderRadius: 8, padding: "8px 14px", fontWeight: 700, cursor: "pointer" }}>
                    Запази шаблон
                  </button>
                  <span style={{ alignSelf: "center", color: "#6b7280", fontSize: 13 }}>Шаблоните се пазят само в тази сесия (localStorage на приложението).</span>
                </div>
              )}
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "#6b7280", fontSize: 13 }}>
                      <th style={th}>TASK</th><th style={th}>STATUS</th><th style={th}>NOTIFY</th><th style={th}>OPTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((t) => {
                      const remaining = t.lastRunHours + t.intervalHours - machineHours;
                      const due = remaining <= 0;
                      const soon = !due && remaining <= Math.max(15, t.intervalHours * 0.1);
                      return (
                        <tr key={t.id} style={{ borderTop: "1px solid #e5e7eb" }}>
                          <td style={td}>{t.title}</td>
                          <td style={td}>
                            <span style={{ background: due ? "#fef3c7" : soon ? "#fef3c7" : "#d1fae5", color: due ? "#92400e" : "#065f46", borderRadius: 999, padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>
                              {due ? "Overdue" : soon ? "Due soon" : "Scheduled"}
                            </span>
                          </td>
                          <td style={td}>{remaining <= Math.max(15, t.intervalHours * 0.1) ? "Yes" : "No"}</td>
                          <td style={td}>
                            <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" aria-label="Audit log" onClick={() => setAuditOpen(auditOpen === t.id ? null : t.id)} style={iconBtn}>📋</button>
                              <button type="button" aria-label="Помощ" onClick={() => onSelect("howto")} style={iconBtn}>?</button>
                              <button type="button" onClick={() => onCompleteTask(t.id)} style={{ background: "#22c55e", color: "#fff", border: 0, borderRadius: 6, padding: "6px 12px", fontWeight: 700, cursor: "pointer" }}>✓ Complete</button>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {tasks.length === 0 && <p>Няма задачи — добавете от „Поддръжка“.</p>}
              {auditOpen && (
                <div style={{ marginTop: 12, border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, background: "#f9fafb" }}>
                  <strong>Audit log: </strong>
                  {tasks.find((t) => t.id === auditOpen)?.title}
                  <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                    <input
                      value={auditText[auditOpen] ?? ""}
                      onChange={(e) => setAuditText((p) => ({ ...p, [auditOpen]: e.target.value }))}
                      placeholder="Бележка за изпълнение…"
                      style={{ flex: 1, padding: 8 }}
                    />
                    <button type="button" onClick={() => setAuditOpen(null)} style={greenBtn}>Запиши</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {section === "howto" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>How-To Procedures · Help Guides</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12 }}>
                <div>
                  {HOWTO_STEPS.map((s) => (
                    <button key={s.title} type="button" onClick={() => setAuditOpen(s.title)} style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 6px", border: 0, borderBottom: "1px solid #e5e7eb", background: "none", cursor: "pointer", color: auditOpen === s.title ? "#16a34a" : "#111827", fontWeight: auditOpen === s.title ? 700 : 500 }}>
                      🔖 {s.title}
                    </button>
                  ))}
                </div>
                <div>
                  {auditOpen && HOWTO_STEPS.some((s) => s.title === auditOpen)
                    ? HOWTO_STEPS.filter((s) => s.title === auditOpen).map((s) => (
                        <div key={s.title}>
                          <h3 style={{ color: "#16a34a", marginTop: 0 }}>{s.title}</h3>
                          <ol>
                            {s.steps.map((st) => <li key={st.slice(0, 24)}>{st}</li>)}
                          </ol>
                        </div>
                      ))
                    : <p style={{ color: "#6b7280" }}>Изберете процедура от списъка.</p>}
                </div>
              </div>
            </div>
          )}

          {section === "alarm-library" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>⚠ Alarm Library</h2>
              <p>Отворете AI Technician и въведете код или симптом — ще видите съвпадения от базата и протокол за проверка.</p>
              <button type="button" onClick={() => onSelect("technician")} style={greenBtn}>Към AI Technician</button>
              <p style={{ color: "#6b7280" }}>Активни ремонти в дневника: {activeRepairs}</p>
            </div>
          )}

          {section === "parameters" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>🔖 Settings Library — Parameters</h2>
              <ul style={{ listStyle: "none", padding: 0 }}>
                {PARAM_LIBRARY.map((p) => (
                  <li key={p.code} style={{ borderBottom: "1px solid #e5e7eb", padding: "12px 2px" }}>
                    <strong>Parameter {p.code}</strong> — {p.title}
                    <div style={{ color: "#6b7280" }}>{p.note}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {section === "expert" && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 }}>
              <h2 style={{ marginTop: 0 }}>? Expert Help</h2>
              <p>
                Опишете проблема в AI Technician таба — ще получите вероятни причини и стъпки за проверка.
                За неясна критична аларма, дим, силен шум/вибрации или неконтролирано поведение: спрете машината и извикайте сервизен специалист.
              </p>
              <button type="button" onClick={() => onSelect("technician")} style={greenBtn}>Задай въпрос към Technician</button>
            </div>
          )}

          {!isMobileSection && children}
        </main>
      </div>
    </div>
  );
};

const th: React.CSSProperties = { padding: "8px 10px", fontWeight: 600 };
const td: React.CSSProperties = { padding: "9px 10px", verticalAlign: "middle" };
const greenBtn: React.CSSProperties = { background: "#22c55e", color: "#fff", border: 0, borderRadius: 8, padding: "8px 14px", fontWeight: 700, cursor: "pointer" };
const iconBtn: React.CSSProperties = { background: "#fff", border: "1px solid #9ca3af", borderRadius: 6, padding: "5px 9px", cursor: "pointer" };
