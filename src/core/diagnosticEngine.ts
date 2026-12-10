import { searchHeidenhainAlarms, type HeidenhainAlarm } from "./heidenhainAlarms";
import { getMachineProfile, type MachineKind } from "./machineProfiles";

export type FaultDomain = "spindle" | "drive-axis" | "power-safety" | "program-io" | "general";

export interface DiagnosticChecklist {
  domain: FaultDomain;
  domainLabelBg: string;
  alarm?: HeidenhainAlarm;
  matchesCount: number;
  likelyCauses: string[];
  checklist: string[];
  stopCondition: string;
}

export function classifyFaultDomain(query: string): FaultDomain {
  const q = query.toLowerCase();
  if (/spindle|шпиндел|rpm|обор|orient|280-03e8|231-4003/i.test(q)) return "spindle";
  if (/servo|серво|axis|ос|encoder|енкодер|following|lag|drive|усилвател|280-|281-/i.test(q)) {
    return "drive-axis";
  }
  if (/power|захран|24v|400v|e-?stop|авари|emergency|fuse|предпазител|battery|батери/i.test(q)) {
    return "power-safety";
  }
  if (/program|gcode|g-code|syntax|синтаксис|tool|инструмент|offset|офсет|feed|подаване/i.test(q)) {
    return "program-io";
  }
  return "general";
}

const DOMAIN_META: Record<
  FaultDomain,
  { labelBg: string; likelyCauses: string[]; checklist: string[]; stopCondition: string }
> = {
  spindle: {
    labelBg: "Шпиндел и шпинделно задвижване",
    likelyCauses: [
      "Претоварване, термична защита или грешка в шпинделния преобразувател/усилвател",
      "Неизправност в шпинделния енкодер/датчик за ориентация или комуникацията по шината",
      "Недостатъчно охлаждане/смазване на лагерите или грешно зададени S/режим",
    ],
    checklist: [
      "Прочетете пълния код и текст на алармата от екрана и диагностичния буфер на управлението.",
      "Проверете светодиодите/кодовете за грешка на шпинделния модул и захранващата шина (DC bus).",
      "Проверете температурата и потока на охлаждането/маслото на шпиндела и състоянието на енкодера.",
      "Направете тест на ниски обороти след изчистване на грешката и проверете за вибрации или шум.",
    ],
    stopCondition: "Спрете веднага и изключете захранването при силен шум/вибрации на лагерите, дим, миризма или повтаряща се силова грешка.",
  },
  "drive-axis": {
    labelBg: "Оси, сервоусилватели и обратна връзка",
    likelyCauses: [
      "Превишена грешка на следене (following error), механично заклинване или претоварване на ос",
      "Замърсен/повреден линеен или ротационен енкодер, прекъснат или разхлабен кабел/конектор",
      "Грешка в сервоусилвателя, спирачката на оста или настройките на контура",
    ],
    checklist: [
      "Определете коя ос (X, Y, Z, A, B, C, U, V) предизвиква алармата и вижте подкода на грешката.",
      "Проверете кабелите, конекторите и екранировката към сервоусилвателя и енкодера.",
      "Проверете механичното състояние (направляващи, сачмено-винтова двойка, спирачка, крайни изключватели).",
      "Проверете стойностите на позицията/енкодера в диагностичния екран преди повторно рефериране.",
    ],
    stopCondition: "Не форсирайте движение на оста при аларма за енкодер, заклинване или спирачка, за да избегнете удар или повреда на механиката.",
  },
  "power-safety": {
    labelBg: "Захранване, вериги за безопасност и PLC/I/O",
    likelyCauses: [
      "Отворен предпазител, изключен автоматичен прекъсвач или спад на захранващо напрежение (24V DC / управляващи вериги)",
      "Задействан авариен стоп, отворена врата, реле за безопасност или изтощена буферна батерия",
      "Хлабава връзка в клеморед, реле или I/O модул",
    ],
    checklist: [
      "Проверете състоянието на аварийните стопове, защитните врати и релетата за безопасност.",
      "Измерете 24V DC и основните захранващи напрежения и проверете предпазителите в таблото.",
      "Проверете буферната батерия (ако управлението я използва) и състоянието на входовете/изходите в PLC диагностиката.",
    ],
    stopCondition: "Работете при спазване на мерките за безопасност; при прегряване на клеми, нагар или нестабилни напрежения спрете машината.",
  },
  "program-io": {
    labelBg: "Програма, координати, инструменти и I/O",
    likelyCauses: [
      "Грешен синтаксис, невалиден G/M код, липсващ параметър или несъвместима команда за управлението",
      "Грешна нулева точка (G54–G59), корекция на инструмент/дължина/радиус или излизане извън софтуерни лимити",
      "Неизпълнено условие от PLC (липсващ сигнал от датчици, затягане, охлаждане или смяна на инструмент)",
    ],
    checklist: [
      "Проверете активния ред на програмата, корекциите на инструмента и активната координатна система.",
      "Прегледайте програмата с G-code анализатора за синтактични/OCR грешки и липсващи команди.",
      "Проверете съответните PLC входове/изходи и границите на работната зона.",
    ],
    stopCondition: "Спрете автоматичния цикъл, ако траекторията води към детайла, приспособлението или лимитите при нисък override.",
  },
  general: {
    labelBg: "Обща сервизна диагностика",
    likelyCauses: [
      "Непълен код на аларма или комбинация от няколко събития в управлението",
      "Временна комуникационна/силова аномалия или нужда от рефериране/резет след намеса",
    ],
    checklist: [
      "Запишете точния код на алармата, номера на грешката и момента, в който възниква (старт, смяна на инструмент, движение).",
      "Проверете историята на алармите и диагностичните страници на CNC управлението.",
      "Преди промяна на параметри направете актуален бекъп на параметрите и PLC данните.",
    ],
    stopCondition: "При неясна критична аларма или неконтролирано поведение спрете машината и потърсете сервизен специалист.",
  },
};

export function buildDiagnosticChecklist(
  query: string,
  machineKind: MachineKind = "mill"
): DiagnosticChecklist[] {
  const profile = getMachineProfile(machineKind);
  const domain = classifyFaultDomain(query);
  const meta = DOMAIN_META[domain];
  const alarmHits = searchHeidenhainAlarms(query, 8);

  const profileSteps = profile.safetyChecks.map(
    (chk) => `[Профил ${profile.labelBg}] ${chk}`
  );

  if (alarmHits.length === 0) {
    return [
      {
        domain,
        domainLabelBg: meta.labelBg,
        matchesCount: 0,
        likelyCauses: meta.likelyCauses,
        checklist: [...meta.checklist, ...profileSteps],
        stopCondition: meta.stopCondition,
      },
    ];
  }

  return alarmHits.map((alarm, idx) => ({
    domain,
    domainLabelBg: meta.labelBg,
    alarm,
    matchesCount: idx === 0 ? alarmHits.length : 1,
    likelyCauses: [
      `Свързано с код ${alarm.code}: ${alarm.description}`,
      ...meta.likelyCauses,
    ],
    checklist: [
      `Потвърдете аларма ${alarm.code} (${alarm.description}) на екрана на управлението.`,
      ...meta.checklist,
      ...profileSteps,
    ],
    stopCondition: meta.stopCondition,
  }));
}
