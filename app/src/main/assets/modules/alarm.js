// Анализ аларма 61445 + AI настройки
function analyze61445(angle, schneidenlage){
  if(angle==0) return "ГРЕШКА: Holder angle = 0. Въведи 90 за челен нож, 93/95 за надлъжен. За FIN-M03: положение 3";
  return "OK: Ъгъл "+angle+"°, положение "+schneidenlage;
}
