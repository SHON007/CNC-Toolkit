// Анализ аларма 61445 + AI настройки
function analyze61445(angle, schneidenlage) {
  if (angle == 0) {
    return "ГРЕШКА: Holder angle = 0. Въведи 90 за челен нож, 93/95 за надлъжен. За FIN-M03: положение 3";
  }
  return "OK: Ъгъл " + angle + "°, положение " + schneidenlage;
}

// Зареждане на базата с Heidenhain аларми от assets/heidenhain_alarms.json
let heidenhainAlarmsCache = null;

async function loadHeidenhainAlarms() {
  if (heidenhainAlarmsCache) return heidenhainAlarmsCache;
  const response = await fetch("./heidenhain_alarms.json");
  if (!response.ok) {
    throw new Error("Неуспешно зареждане на heidenhain_alarms.json: " + response.status);
  }
  heidenhainAlarmsCache = await response.json();
  return heidenhainAlarmsCache;
}

// Търсене по код, префикс, категория, управление или текст на съобщението
function searchHeidenhainAlarms(alarms, query = "", category = "all") {
  const q = String(query || "").trim().toLowerCase();
  return (alarms || []).filter((item) => {
    const matchCat = !category || category === "all" || item.category === category;
    if (!matchCat) return false;
    if (!q) return true;
    return (
      String(item.code || "").toLowerCase().includes(q) ||
      String(item.prefix || "").toLowerCase().includes(q) ||
      String(item.message || "").toLowerCase().includes(q) ||
      String(item.control_family || "").toLowerCase().includes(q)
    );
  });
}
