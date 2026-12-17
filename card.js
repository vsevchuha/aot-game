// ================= ПОЛНАЯ КАРТОЧКА =================
// fullCard(card, state) возвращает HTML карточки.
// state (необязательно, только в бою):
//   { hp, mod:{str,dodge,spd}, gas, spears, used:[имена], blocked:[имена] }

// Временные значки-заглушки (потом заменим на картинки из Gemini)
const NORM = s => s.toLowerCase().replace(/ё/g, 'е').trim();
// картинка иконки по названию; если нет — первая буква
function ico(name) {
  const n = NORM(name), src = ICONS[n] || ICONS[n.split(' ')[0]];
  return src ? `<img src="${src}" alt="">` : name[0].toUpperCase();
}
const ICON = { hp: ico('здоровье'), str: ico('сила'), dodge: ico('юркость'), spd: ico('скорость'),
  врач: ico('врач'), стратег: ico('стратег'), кровь: ico('королевская кровь'), копьё: ico('громовое копье'), газ: ico('газ') };

// сколько версий у каждого персонажа — версию показываем, только если их больше одной
const BASE = n => n.replace(/\s*\(.*\)\s*$/, '');
const VERSIONS = {};
CARDS.forEach(c => VERSIONS[BASE(c.name)] = (VERSIONS[BASE(c.name)] || 0) + 1);

function parseBonuses(str) {
  if (!str || str === '-') return [];
  return str.split(/,\s*(?![^()]*\))/).map(b => {
    const m = b.match(/^([^(]+?)\s*(?:\((.+)\))?$/);
    return { name: m[1].trim(), level: m[2] };
  }).filter(b => !b.name.startsWith('шифтер'));   // шифтера не показываем
}

function parseAbilities(str) {
  if (!str || str === '-') return [];
  return str.split(/;\s*/).map(a => {
    const m = a.match(/^(.+?)\s+[–-]\s+(.+)$/);
    const head = m ? m[1] : a, text = m ? m[2] : '';
    const kind = /пассивно/.test(head) ? 'pass' : /раз за игру/.test(head) ? 'once' : /за действие/.test(head) ? 'act' : 'cond';
    const name = head.replace(/\s*\(.*?\)/g, '').trim();
    return { name, kind, text };
  });
}
const KIND_NAME = { once: 'Разовая (раз за игру)', pass: 'Пассивная', cond: 'С условием', act: 'Обычная (за действие, без ограничений)' };

// раскладка иконок: 1–3 в ряд, 4 = 2+2, 5 = 3+2, 6 = 3+3
function rows(items) {
  const n = items.length, top = n <= 3 ? n : Math.ceil(n / 2);
  const r = [items.slice(0, top)];
  if (n > top) r.push(items.slice(top));
  return `<div class="rows">${r.map(x => `<div class="row">${x.join('')}</div>`).join('')}</div>`;
}

function statHtml(icon, base, mod) {
  let extra = '';
  if (mod > 0) extra = `<span class="up">+${mod}</span>`;
  if (mod < 0) extra = `<span class="dn">${mod}</span>`;
  const long = String(base).includes('/') ? ' long' : '';   // «20/20» — мельче, чтобы не налезало на соседнюю цифру
  return `<div><div class="ic">${icon}</div><div class="v${long}">${base}${extra}</div></div>`;
}

function fullCard(c, st) {
  st = st || {};
  const mod = st.mod || {};
  const base = BASE(c.name), ver = c.name.match(/\((.+)\)\s*$/);
  const showVer = ver && VERSIONS[base] > 1;
  const title = showVer ? base : c.name;

  // здоровье: зелёное > 66%, жёлтое 33–66%, красное < 33%
  let hp = c.hp;
  if (st.hp !== undefined) {
    const p = st.hp / c.hp * 100;
    const cls = p > 200 / 3 ? 'hp-g' : p > 100 / 3 ? 'hp-y' : 'hp-r';
    hp = `<span class="${cls}">${st.hp}</span>/${c.hp}`;
  }

  // газ (только бойцы), полные деления снизу
  let gas = '';
  if (c.type === 'боец') {
    const g = st.gas === undefined ? 5 : st.gas;
    gas = `<div class="gas">${[0,1,2,3,4].map(i => `<b class="${i >= 5 - g ? '' : 'off'}">${ICON.газ}</b>`).join('')}</div>`;
  }

  // бонусы
  const bon = parseBonuses(c.bonus).map((b, i) => {
    if (b.name === 'громовое копьё') {
      const s = st.spears === undefined ? 2 : st.spears;
      const cls = s === 0 ? 'empty' : s === 1 ? 'half' : '';
      return `<div class="bi ${cls}" data-tip="b${i}">${ICON.копьё}<span class="dots"><b class="${s>=1?'':'off'}"></b><b class="${s>=2?'':'off'}"></b></span></div>`;
    }
    if (b.name === 'королевская кровь') return `<div class="bi" data-tip="b${i}">${ICON.кровь}</div>`;
    return `<div class="bi lv-${b.level}" data-tip="b${i}">${ICON[b.name] || '?'}</div>`;
  });

  // способности
  const used = st.used || [], blocked = st.blocked || [];
  const ab = parseAbilities(c.abil).map((a, i) => {
    const state = used.includes(a.name) ? 'used' : blocked.includes(a.name) ? 'dim' : '';
    return `<div class="bi k-${a.kind} ${state}" data-tip="a${i}">${ico(a.name)}</div>`;
  });

  // эффекты редкости
  const R = Math.random;
  let fx = '';
  if (c.rar === 'Р') for (let k = 0; k < 6; k++)
    fx += `<i style="left:${10 + R()*80}%;top:${92 + R()*6}%;animation-delay:${-R()*3.2}s"></i>`;
  const ORN = '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 27V9a6 6 0 0 1 6-6h18"/><path d="M7 21v-8a4 4 0 0 1 4-4h8"/><circle cx="12.5" cy="12.5" r="1.8" fill="currentColor" stroke="none"/><path d="M3 15c3 0 5-2 5-5M15 3c0 3-2 5-5 5"/></svg>';
  const extra = (c.rar === 'Э' || c.rar === 'Л')
    ? ['tl','tr','bl','br'].map(p => `<div class="orn ${p}">${ORN}</div>`).join('') : '';
  const gem = c.rar === 'Л' ? '<div class="gem"></div>' : '';

  return `
  <div class="fc r-${c.rar}" data-id="${c.id}">
    ${c.rar === 'Л' ? '<div class="ring"></div>' : ''}
    <div class="fx">${fx}</div>${extra}${gem}
    <div class="head">
      <div class="nm" style="font-size:${Math.min(19, Math.floor(212 / (title.length * 0.78)))}px">${title}</div>
      ${showVer ? `<div class="vr">${ver[1].replace(/(\d+)/g, '<span class="num">$1</span>')}</div>` : ''}
    </div>
    <div class="mid">${gas ? '<div style="width:14px"></div>' : ''}<div class="por"><img src="${c.img}" alt=""></div>${gas}</div>
    <div class="st">
      ${statHtml(ICON.hp, hp, 0)}
      ${statHtml(ICON.str, c.str, mod.str || 0)}
      ${statHtml(ICON.dodge, c.dodge, mod.dodge || 0)}
      ${statHtml(ICON.spd, c.spd, mod.spd || 0)}
    </div>
    <div class="bot">
      <div class="half"><h4>БОНУСЫ</h4>${bon.length ? rows(bon) : '<div class="rows">—</div>'}</div>
      <div class="half"><h4>СПОСОБНОСТИ</h4>${ab.length ? rows(ab) : '<div class="rows">—</div>'}</div>
    </div>
  </div>`;
}

// ---------- окошко с описанием по нажатию на иконку ----------
const BONUS_TEXT = {
  'врач': l => `Лечит одного человека на своей клетке: +${{низкий:1,средний:2,высокий:3}[l]} здоровья за действие. Себя и титанов не лечит. Уровень: ${l}.`,
  'стратег': l => `Бросок d8: ${{низкий:'7+',средний:'5+',высокий:'3+'}[l]} — отменяет способность, направленную на него или задевающую его. От пассивных не защищает. Уровень: ${l}.`,
  'громовое копьё': () => 'Дальность 2 клетки, урон 6, игнорирует броню, от него можно увернуться. Всего 2 копья, без пополнения.',
  'королевская кровь': () => 'Активирует Координату у Прародителей без своей крови на той же клетке (кровь может быть своей или вражеской).'
};
let tipEl;
function attachTips(root, c) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl);
    document.addEventListener('click', e => { if (!e.target.closest('[data-tip]')) tipEl.classList.remove('show'); }, true); }
  const bon = parseBonuses(c.bonus), ab = parseAbilities(c.abil);
  root.querySelectorAll('[data-tip]').forEach(el => el.onclick = e => {
    e.stopPropagation();
    const t = el.dataset.tip, i = +t.slice(1);
    let head, kind, text;
    if (t[0] === 'b') { const b = bon[i]; head = b.name[0].toUpperCase() + b.name.slice(1) + (b.level ? ` (${b.level})` : ''); kind = 'Бонус'; text = BONUS_TEXT[b.name](b.level); }
    else { const a = ab[i]; head = a.name; kind = KIND_NAME[a.kind]; text = a.text; }
    text = text.charAt(0).toUpperCase() + text.slice(1);
    const icon = el.querySelector('img') ? el.querySelector('img').outerHTML : el.textContent.trim()[0];
    tipEl.innerHTML = `<div class="th"><div class="bi ${el.className.replace(/\b(bi|used|dim|half|empty)\b/g,'')}">${icon}</div>
      <div><b>${head}</b><div class="k">${kind}</div></div></div>${text}`;
    const r = el.getBoundingClientRect();
    tipEl.classList.add('show');
    const cr = root.getBoundingClientRect();                 // окошко — сбоку от карточки, не поверх неё
    let x = cr.right + 10; if (x + 260 > innerWidth) x = cr.left - 270;
    tipEl.style.left = Math.max(6, x) + 'px';
    tipEl.style.top = Math.max(6, Math.min(innerHeight - tipEl.offsetHeight - 6, r.top - 20)) + 'px';
  });
}
