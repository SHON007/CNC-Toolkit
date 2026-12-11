(function(){
'use strict';
var orig=window.fetch.bind(window);
function cfg(){return{
 provider:localStorage.getItem('cnc_provider')||'combo',
 base:(localStorage.getItem('cnc_fllm_base')||'http://127.0.0.1:31415/v1').replace(/\/$/,''),
 key:localStorage.getItem('cnc_fllm_key')||'',
 mode:localStorage.getItem('cnc_fllm_mode')||'auto'
};}
async function geminiModel(k){
 try{
  var r=await orig('https://generativelanguage.googleapis.com/v1beta/models?key='+encodeURIComponent(k));
  var j=await r.json(),ms=j.models||[];
  var m=ms.find(function(x){return /flash-lite/.test(x.name)&&(x.supportedGenerationMethods||[]).includes('generateContent');})||ms.find(function(x){return /flash/.test(x.name)&&(x.supportedGenerationMethods||[]).includes('generateContent');});
  return m?m.name.split('/').pop():'gemini-3.5-flash-lite';
 }catch(e){return 'gemini-3.5-flash-lite';}
}
async function viaFree(c,text,images){
 var content=images.length?[{type:'text',text:text}].concat(images.map(function(src){return{type:'image_url',image_url:{url:src}};})):text;
 var modes=[...new Set([c.mode,'auto','auto:fast','auto:smart','auto:reliable'])];
 var last;
 for(var i=0;i<modes.length;i++){
  try{
   var r=await orig(c.base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+c.key},body:JSON.stringify({model:modes[i],messages:[{role:'user',content:content}]})});
   if(!r.ok)throw new Error('FLLM '+r.status);
   var j=await r.json(),t=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';
   if(!t)throw new Error('Empty');
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:t}]}}]}),{status:200,headers:{'Content-Type':'application/json'}});
  }catch(e){last=e;}
 }
 throw last||new Error('FreeLLMAPI unavailable');
}
window.fetch=async function(url,opts){
 opts=opts||{};url=String(url);
 if(url.indexOf('generativelanguage.googleapis.com')<0||!/models\//.test(url))return orig(url,opts);
 var c=cfg(),km=url.match(/[?&]key=([^&]+)/),gkey=km?decodeURIComponent(km[1]) : '',body={};
 try{body=JSON.parse(opts.body||'{}');}catch(e){}
 var parts=[];(body.contents||[]).forEach(function(x){parts=parts.concat(x.parts||[]);});
 var text=parts.map(function(p){return p.text||'';}).join('\n');
 var images=parts.filter(function(p){return p.inlineData;}).map(function(p){return 'data:'+p.inlineData.mimeType+';base64,'+p.inlineData.data;});
 if(c.provider==='freellmapi')return viaFree(c,text,images);
 if(c.provider==='combo'){try{return await viaFree(c,text,images);}catch(e){}}
 var model=await geminiModel(gkey);
 return orig(url.replace(/models\/[^:/?]+/,'models/'+model),opts);
};
window.__cncGenerate = async function(model, prompt){
 try{
  var c=cfg();
  var r=await orig(c.base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+c.key},body:JSON.stringify({model:model,messages:[{role:'user',content:prompt}]})});
  if(!r.ok)throw new Error('FreeLLMAPI '+r.status);
  var j=await r.json();
  var t=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';
  return t||'';
 }catch(e){
  throw e;
 }
};
function ui(){
 if(document.getElementById('cncAiBox'))return;
 var c=cfg(),box=document.createElement('div');
 box.id='cncAiBox';
 box.style='background:#eef3f8;padding:10px;margin:10px;border-radius:8px';
 box.innerHTML='<b>AI доставчик (винаги безплатни модели)</b><br><label>Режим <select id="cncProvider"><option value="combo">Комбиниран: FreeLLMAPI → Gemini</option><option value="gemini">Gemini Free (динамичен модел)</option><option value="freellmapi">FreeLLMAPI (auto)</option></select></label><br><label>FreeLLMAPI стратегия <select id="cncMode"><option>auto</option><option>auto:fast</option><option>auto:smart</option><option>auto:reliable</option><option>auto:balanced</option><option>auto:cheap</option></select></label><br><label>Base URL <input id="cncBase" style="width:100%" placeholder="http://127.0.0.1:3001/v1"></label><br><label>Unified Key <input id="cncKey" type="password" style="width:100%" placeholder="freellmapi-..."></label><small>Същият телефон: 127.0.0.1:3001. PC в локалната мрежа: http://IP:3001/v1</small>';
 var sel=null;document.querySelectorAll('select').forEach(function(s){if(s.textContent.indexOf('Google Gemini')>-1)sel=s;});
 if(sel&&sel.after)sel.after(box);else document.body.appendChild(box);
 var p=box.querySelector('#cncProvider'),m=box.querySelector('#cncMode'),b=box.querySelector('#cncBase'),k=box.querySelector('#cncKey');
 p.value=c.provider;m.value=c.mode;b.value=c.base;k.value=c.key==='freellmapi-key' ? '' : c.key;
 function save(){localStorage.setItem('cnc_provider',p.value);localStorage.setItem('cnc_fllm_mode',m.value);localStorage.setItem('cnc_fllm_base',b.value.trim()||c.base);localStorage.setItem('cnc_fllm_key',k.value.trim()||'freellmapi-key');}
 [p,m,b,k].forEach(function(el){el.addEventListener('change',save);el.addEventListener('input',save);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();


window.CNC_API_CONFIG = window.CNC_API_CONFIG || { version: 1, source: 'freellmapi', keys: [] };

window.cncSetLocalKeysJson = function(rawJson) {
  try {
    const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (parsed && Array.isArray(parsed.keys)) {
      window.CNC_API_CONFIG = parsed;
      try { localStorage.setItem('cnc_api_keys_json', JSON.stringify(parsed)); } catch (e) {}
      return true;
    }
  } catch (e) {}
  return false;
};

window.cncGetKeysByPlatform = function(platform) {
  const list = (window.CNC_API_CONFIG && Array.isArray(window.CNC_API_CONFIG.keys)) ? window.CNC_API_CONFIG.keys : [];
  if (!platform) return list;
  const target = String(platform).toLowerCase();
  return list.filter(k => String(k.platform || '').toLowerCase() === target);
};

window.cncOfflineFallback = function(promptText, reason) {
  const txt = String(promptText || '');
  const codes = txt.match(/\b[A-Z]{1,3}[-_]?\d{2,6}\b/g) || [];
  const uniqueCodes = [...new Set(codes)].slice(0, 10);
  let out = '[Офлайн режим на анализатора]';
  if (reason) out += ' (' + reason + ')';
  out += '\n';
  if (uniqueCodes.length) out += 'Открити кодове/аларми: ' + uniqueCodes.join(', ') + '\n';
  if (typeof window.cncOfflineAI === 'function') {
    try {
      const z = window.cncOfflineAI(txt);
      if (z && typeof z === 'object') {
        if (z.title) out += 'Заглавие: ' + z.title + '\n';
        if (z.cause) out += 'Възможна причина: ' + z.cause + '\n';
        if (z.fix) out += 'Препоръчително действие: ' + z.fix + '\n';
      } else if (z) {
        out += String(z) + '\n';
      }
    } catch (e) {
      out += 'Офлайн модулът върна грешка: ' + (e && e.message ? e.message : e) + '\n';
    }
  }
  if (!txt.trim()) {
    out += 'Няма подаден текст или данни за анализ.';
  } else {
    out += 'Провери активните параметри, координати, инструменти (T/D), обороти (S) и подавания (F), както и алармите по управлението.';
  }
  return out.trim();
};

(function initLocalKeys() {
  try {
    const saved = localStorage.getItem('cnc_api_keys_json');
    if (saved && window.cncSetLocalKeysJson(saved)) return;
  } catch (e) {}
  if (typeof fetch === 'function') {
    fetch('local_keys.json').then(r => r.ok ? r.json() : null).then(j => {
      if (j && Array.isArray(j.keys)) window.CNC_API_CONFIG = j;
    }).catch(() => {});
  }
})();


window.CNC_LEARNED_STORAGE_KEY = 'cnc_offline_learned_db_v1';

window.cncGetLearnedCases = function() {
  try {
    const raw = localStorage.getItem(window.CNC_LEARNED_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
};

window.cncLearnCase = function(queryText, causeText, fixText) {
  const q = String(queryText || '').trim();
  const fix = String(fixText || '').trim();
  if (!q && !fix) return null;
  const tokens = [...new Set((q.toLowerCase().match(/[a-zа-я0-9_-]{3,}/gi) || []).slice(0, 12))];
  const codes = [...new Set((q.toUpperCase().match(/\b[A-Z]{1,3}[-_]?\d{2,6}\b/g) || []))];
  const list = window.cncGetLearnedCases();
  const idx = list.findIndex(item => item.query && item.query.toLowerCase() === q.toLowerCase());
  const now = new Date().toISOString();
  if (idx >= 0) {
    list[idx].count = (list[idx].count || 1) + 1;
    if (causeText) list[idx].cause = String(causeText).trim();
    if (fix) list[idx].fix = fix;
    list[idx].tokens = [...new Set([...(list[idx].tokens || []), ...tokens])];
    list[idx].codes = [...new Set([...(list[idx].codes || []), ...codes])];
    list[idx].updatedAt = now;
  } else {
    list.unshift({
      id: 'learn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      query: q,
      cause: String(causeText || 'Локално наблюдаван случай при офлайн работа.').trim(),
      fix: fix || 'Провери параметрите, алармите и връзките на машината.',
      tokens,
      codes,
      count: 1,
      updatedAt: now
    });
  }
  const trimmed = list.slice(0, 200);
  try { localStorage.setItem(window.CNC_LEARNED_STORAGE_KEY, JSON.stringify(trimmed)); } catch (e) {}
  return trimmed[0] || null;
};

window.cncSelfLearningAnalyze = function(promptText) {
  const txt = String(promptText || '').trim();
  const lower = txt.toLowerCase();
  const qTokens = (lower.match(/[a-zа-я0-9_-]{3,}/gi) || []);
  const qCodes = (txt.toUpperCase().match(/\b[A-Z]{1,3}[-_]?\d{2,6}\b/g) || []);
  const learned = window.cncGetLearnedCases();

  let best = null;
  let bestScore = 0;
  for (const item of learned) {
    let score = 0;
    for (const c of (item.codes || [])) {
      if (qCodes.includes(c)) score += 10;
    }
    for (const tk of (item.tokens || [])) {
      if (qTokens.includes(tk)) score += 2;
    }
    score += Math.min(5, (item.count || 1) - 1);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best && bestScore >= 2) {
    best.count = (best.count || 1) + 1;
    best.updatedAt = new Date().toISOString();
    try { localStorage.setItem(window.CNC_LEARNED_STORAGE_KEY, JSON.stringify(learned.slice(0, 200))); } catch (e) {}
    return {
      learnedMatch: true,
      score: bestScore,
      title: 'Самообучен офлайн модел (повторения: ' + best.count + ')',
      cause: best.cause,
      fix: best.fix
    };
  }

  if (txt.length >= 6) {
    window.cncLearnCase(
      txt,
      'Нов офлайн случай — записан в локалната памет за самообучение.',
      'Провери активните аларми, нулите (G54-G59), оборотите/подаванията и добави потвърденото решение.'
    );
  }
  return null;
};

const __prevOfflineFallback = window.cncOfflineFallback;
window.cncOfflineFallback = function(promptText, reason) {
  const learnedHit = typeof window.cncSelfLearningAnalyze === 'function' ? window.cncSelfLearningAnalyze(promptText) : null;
  const base = typeof __prevOfflineFallback === 'function' ? __prevOfflineFallback(promptText, reason) : '';
  if (learnedHit && learnedHit.learnedMatch) {
    return [
      '[Самообучаващ се офлайн AI]' + (reason ? ' (' + reason + ')' : ''),
      learnedHit.title,
      'Причина: ' + learnedHit.cause,
      'Решение: ' + learnedHit.fix,
      '',
      base
    ].filter(Boolean).join('\n').trim();
  }
  return (base + '\n[Самообучение: новият случай е записан в локалната база за бъдещи проверки.]').trim();
};


window.cncNormalizeCode = function(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
};

window.cncExtractCodes = function(text) {
  const matches = String(text || '').toUpperCase().match(/\b[A-Z]{0,4}[-_]?\d{2,6}[A-Z]?\b/g) || [];
  return [...new Set(matches.map(m => m.trim()).filter(Boolean))];
};

window.cncExportLearnedCases = function(triggerDownload = true) {
  const cases = typeof window.cncGetLearnedCases === 'function' ? window.cncGetLearnedCases() : [];
  const payload = JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    count: cases.length,
    cases
  }, null, 2);

  if (triggerDownload && typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    try {
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cnc_learned_cases.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {}
  }
  return payload;
};

window.cncSelfLearningAnalyze = function(promptText) {
  const txt = String(promptText || '').trim();
  const lower = txt.toLowerCase();
  const qTokens = lower.match(/[a-zа-я0-9_-]{3,}/gi) || [];
  const qCodes = window.cncExtractCodes(txt);
  const qNormCodes = new Set(qCodes.map(window.cncNormalizeCode).filter(Boolean));
  const learned = typeof window.cncGetLearnedCases === 'function' ? window.cncGetLearnedCases() : [];

  let best = null;
  let bestScore = 0;
  for (const item of learned) {
    let score = 0;
    const itemCodes = Array.isArray(item.codes) && item.codes.length
      ? item.codes
      : window.cncExtractCodes((item.query || '') + ' ' + (item.fix || ''));
    const itemNormCodes = new Set(itemCodes.map(window.cncNormalizeCode).filter(Boolean));

    for (const c of itemCodes) {
      if (qCodes.includes(c)) score += 25;
      else if (qNormCodes.has(window.cncNormalizeCode(c))) score += 20;
    }

    for (const tk of (item.tokens || [])) {
      if (qTokens.includes(tk)) score += 2;
    }

    score += Math.min(6, (item.count || 1) - 1);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best && bestScore >= 4) {
    best.count = (best.count || 1) + 1;
    best.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(window.CNC_LEARNED_STORAGE_KEY || 'cnc_offline_learned_db_v1', JSON.stringify(learned.slice(0, 200)));
    } catch (e) {}
    return {
      learnedMatch: true,
      score: bestScore,
      title: 'Самообучен офлайн модел (резултат: ' + bestScore + ', повторения: ' + best.count + ')',
      cause: best.cause,
      fix: best.fix
    };
  }

  if (txt.length >= 4 && typeof window.cncLearnCase === 'function') {
    window.cncLearnCase(
      txt,
      'Нов офлайн случай — записан в локалната памет за самообучение.',
      'Провери активните аларми, нулите (G54-G59), оборотите/подаванията и запиши потвърденото решение.'
    );
  }
  return null;
};

(function bindSaveAndExportLearningControls() {
  if (typeof document === 'undefined') return;

  function collectAndSaveSolution(sourceEl) {
    const byId = (id) => {
      const el = document.getElementById(id);
      return el && typeof el.value === 'string' ? el.value.trim() : (el && el.textContent ? el.textContent.trim() : '');
    };
    const aaddVal = byId('aadd');
    if (aaddVal && aaddVal.includes(';')) {
      const parts = aaddVal.split(';').map(s => s.trim());
      const q = [parts[0], parts[1]].filter(Boolean).join(' — ');
      const fix = parts.slice(2).join('; ') || parts[1] || 'Запазено решение.';
      if (typeof window.cncLearnCase === 'function') {
        window.cncLearnCase(q, 'Ръчно добавен случай от потребителя.', fix);
      }
      const ao = document.getElementById('ao');
      if (ao) ao.textContent = 'Решението е запазено в самообучаващата се офлайн база.';
      return;
    }

    const queryText = byId('q2') || byId('an') || (sourceEl && sourceEl.dataset && sourceEl.dataset.query) || 'Ръчно запазен случай';
    const fixText = byId('ao2') || byId('aa') || 'Потвърдено решение от потребителя.';
    if (typeof window.cncLearnCase === 'function') {
      window.cncLearnCase(queryText, 'Запазено решение от потребителя.', fixText);
    }
    const targetBox = document.getElementById('ao2') || document.getElementById('aa') || document.getElementById('ao');
    if (targetBox) {
      targetBox.textContent = (targetBox.textContent ? targetBox.textContent + '\n' : '') +
        '[Запазено в локалната самообучаваща се база]';
    }
  }

  function wireControls() {
    ['asave', 'cnc-offline-ai-save-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn && !btn.dataset.cncSaveWired) {
        btn.dataset.cncSaveWired = '1';
        btn.addEventListener('click', () => collectAndSaveSolution(btn));
      }
    });

    if (!document.getElementById('cnc-export-learned-btn')) {
      const anchor = document.getElementById('cnc-offline-ai-save-btn') || document.getElementById('asave');
      if (anchor && anchor.parentElement) {
        const expBtn = document.createElement('button');
        expBtn.id = 'cnc-export-learned-btn';
        expBtn.type = 'button';
        expBtn.textContent = 'Експорт на научените случаи (JSON)';
        expBtn.style.cssText = 'margin-top:8px;padding:6px 12px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:#1e293b;color:#e0f2fe;font-weight:600;cursor:pointer;';
        expBtn.onclick = () => {
          const jsonStr = window.cncExportLearnedCases(true);
          const box = document.getElementById('ao2') || document.getElementById('aa') || document.getElementById('ao');
          if (box) {
            box.textContent = 'Експортирани случаи: ' + (window.cncGetLearnedCases ? window.cncGetLearnedCases().length : 0) +
              '\n' + jsonStr.slice(0, 600);
          }
        };
        anchor.insertAdjacentElement('afterend', expBtn);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireControls);
  } else {
    wireControls();
  }
})();


window.cncOfflineGeneratePlan = function(promptText) {
  const txt = String(promptText || '').trim();
  const codes = typeof window.cncExtractCodes === 'function'
    ? window.cncExtractCodes(txt)
    : (txt.toUpperCase().match(/\b[A-Z]{0,4}[-_]?\d{2,6}[A-Z]?\b/g) || []);
  const learned = typeof window.cncGetLearnedCases === 'function' ? window.cncGetLearnedCases() : [];
  const matchedLearned = learned.filter(item => {
    const ic = Array.isArray(item.codes) ? item.codes : [];
    return ic.some(c => codes.includes(c));
  }).slice(0, 3);

  const lines = [
    '[Офлайн AI генератор • OpenMindAI локален режим]',
    'Заявка: ' + (txt || 'Обща проверка на CNC система/програма'),
    'Открити кодове/параметри: ' + (codes.length ? codes.join(', ') : 'няма изричен код')
  ];

  if (matchedLearned.length) {
    lines.push('Свързани научени случаи (' + matchedLearned.length + '):');
    matchedLearned.forEach((m, i) => {
      lines.push('  ' + (i + 1) + '. ' + (m.query || m.id) + ' -> ' + (m.fix || 'Провери параметрите'));
    });
  }

  lines.push('Генериран стъпков план:');
  lines.push('  1. Провери активните аларми, нулите (G54-G59) и корекциите на инструмента (T/D/H).');
  lines.push('  2. Свали или прегледай текущия G-код / trace данни при ниска скорост/подаване (Feed override).');
  lines.push('  3. Запиши потвърденото решение в локалната самообучаваща се база за бъдещи случаи.');

  return lines.join('\n');
};

(function bindOfflineGeneratorButton() {
  if (typeof document === 'undefined') return;
  function attach() {
    if (document.getElementById('cnc-offline-gen-btn')) return;
    const anchor = document.getElementById('cnc-export-learned-btn') || document.getElementById('cnc-offline-ai-save-btn') || document.getElementById('asave');
    if (!anchor || !anchor.parentElement) return;
    const btn = document.createElement('button');
    btn.id = 'cnc-offline-gen-btn';
    btn.type = 'button';
    btn.textContent = 'Офлайн генератор: план';
    btn.style.cssText = 'margin-top:8px;margin-left:6px;padding:6px 12px;border-radius:6px;border:1px solid rgba(251,191,36,0.55);background:#292524;color:#fde68a;font-weight:600;cursor:pointer;';
    btn.onclick = () => {
      const qEl = document.getElementById('q2') || document.getElementById('an') || document.getElementById('code');
      const promptVal = qEl && typeof qEl.value === 'string' ? qEl.value.trim() : '';
      const planText = window.cncOfflineGeneratePlan(promptVal);
      const box = document.getElementById('ao2') || document.getElementById('aa') || document.getElementById('ao');
      if (box) box.textContent = planText;
    };
    anchor.insertAdjacentElement('afterend', btn);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
  else attach();
})();


(function bindSaveGeneratedPlanButton() {
  if (typeof document === 'undefined') return;
  function attachSavePlan() {
    if (document.getElementById('cnc-save-plan-btn')) return;
    const anchor = document.getElementById('cnc-offline-gen-btn') || document.getElementById('cnc-export-learned-btn');
    if (!anchor || !anchor.parentElement) return;
    const saveBtn = document.createElement('button');
    saveBtn.id = 'cnc-save-plan-btn';
    saveBtn.type = 'button';
    saveBtn.textContent = 'Запиши плана в паметта';
    saveBtn.style.cssText = 'margin-top:8px;margin-left:6px;padding:6px 12px;border-radius:6px;border:1px solid rgba(52,211,153,0.55);background:#064e3b;color:#d1fae5;font-weight:600;cursor:pointer;';
    saveBtn.onclick = () => {
      const qEl = document.getElementById('q2') || document.getElementById('an') || document.getElementById('code');
      const box = document.getElementById('ao2') || document.getElementById('aa') || document.getElementById('ao');
      const qVal = (qEl && typeof qEl.value === 'string' && qEl.value.trim()) ? qEl.value.trim() : 'Генериран офлайн план';
      const planVal = (box && box.textContent && box.textContent.trim())
        ? box.textContent.trim()
        : (typeof window.cncOfflineGeneratePlan === 'function' ? window.cncOfflineGeneratePlan(qVal) : 'Запазен план.');
      if (typeof window.cncLearnCase === 'function') {
        window.cncLearnCase(qVal, 'Запазен генериран офлайн план.', planVal);
      }
      if (box) {
        box.textContent = planVal + '\n\n[Планът е записан в самообучаващата се офлайн база]';
      }
    };
    anchor.insertAdjacentElement('afterend', saveBtn);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attachSavePlan);
  else attachSavePlan();
})();


(function seedAtomicAndFlashIntoLocalAgentDb() {
  if (!window.cncLocalAgentDb || typeof window.cncLocalAgentDb.getAll !== 'function' || typeof window.cncLocalAgentDb.add !== 'function') {
    return;
  }
  const seeds = [
    {
      id: 'repo_atomic_agent',
      topic: 'local-ai-agent',
      title: 'AtomicBot-ai/atomic-agent',
      content: 'https://github.com/AtomicBot-ai/atomic-agent — локален AI агент с llama.cpp, локална памет, умения (skills) и контрол на стъпките.',
      tags: ['atomic-agent', 'llama.cpp', 'local-ai-agent', 'offline']
    },
    {
      id: 'repo_natuworkguy_flash',
      topic: 'local-ai-agent',
      title: 'Natuworkguy/Flash',
      content: 'https://github.com/Natuworkguy/Flash — локален автономен агент с CLI/Web UI, Ollama и запазване на умения и памет.',
      tags: ['flash', 'ollama', 'local-ai-agent', 'skills']
    }
  ];
  const existingIds = new Set(window.cncLocalAgentDb.getAll().map(x => x && x.id));
  for (const s of seeds) {
    if (!existingIds.has(s.id)) {
      window.cncLocalAgentDb.add(s);
    }
  }
})();


(function seedWakomaOfflineAiIntoLocalAgentDb() {
  if (!window.cncLocalAgentDb || typeof window.cncLocalAgentDb.getAll !== 'function' || typeof window.cncLocalAgentDb.add !== 'function') {
    return;
  }
  const entry = {
    id: 'repo_wakoma_offline_ai',
    topic: 'offline-ai',
    title: 'Wakoma/OfflineAI',
    content: 'https://github.com/Wakoma/OfflineAI — каталог с локални/офлайн AI инструменти, llama.cpp и малки езикови модели за работа без интернет.',
    tags: ['wakoma', 'offlineai', 'llama.cpp', 'offline', 'slm']
  };
  const existingIds = new Set(window.cncLocalAgentDb.getAll().map(x => x && x.id));
  if (!existingIds.has(entry.id)) {
    window.cncLocalAgentDb.add(entry);
  }
})();
