// ================= ТЕСТОВЫЙ БОЙ (песочница против бота) =================
// Вы — левая команда (синяя), бот — правая (красная). Поле целиком «поле», всё видно.

let SB = null;          // { teams:[[ids],[ids]], B, sel, mode, busy }
const SB_KEY = 'aot-sandbox-teams';
const TEAM_COL = ['#4aa3ff', '#e0574f'];

function sbOpen() { show('sandbox'); sbSetup(); }

// ---------- 1. набор команд ----------
function sbSetup() {
  let teams = [[], []];
  try { teams = JSON.parse(localStorage.getItem(SB_KEY)) || teams; } catch (e) {}
  SB = { teams };
  sbSetupRender();
}
function sbSetupRender() {
  const scr = document.getElementById('sandbox'); SB.cw = null;
  const col = (o, title) => `
    <div class="sb-col" style="--tc:${TEAM_COL[o]}">
      <h3>${title} <small>${SB.teams[o].length}</small></h3>
      <div class="sb-chips">${SB.teams[o].map((id, i) => { const c = cardById(id);
        return `<div class="sb-chip g-${c.rar}" data-o="${o}" data-i="${i}"><img src="${c.img}"><span>${c.name}</span><b>✕</b></div>`; }).join('')}
        <button class="sb-add" data-o="${o}">+ Добавить</button></div>
    </div>`;
  scr.innerHTML = `
    <div class="sb-setup">
      <div class="sb-head"><button class="back" id="sbBack">‹</button><h2>Тестовый бой</h2>
        <span class="sb-hint">Любое количество карт, без квот и денег. Поле целиком «поле».</span></div>
      <div class="sb-cols">${col(0, 'Ваша команда')}${col(1, 'Команда бота')}</div>
      <div class="au-btns"><button class="au-go" id="sbGo" ${SB.teams[0].length && SB.teams[1].length ? '' : 'disabled'}>К расстановке</button>
        <button class="au-pass" id="sbClear">Очистить</button></div>
    </div>
    <div id="sbPick" class="sb-pick"></div>`;
  document.getElementById('sbBack').onclick = () => show('menu');
  document.getElementById('sbClear').onclick = () => { SB.teams = [[], []]; sbSaveTeams(); sbSetupRender(); };
  document.getElementById('sbGo').onclick = () => { sbSaveTeams(); sbNewBattle(); };
  scr.querySelectorAll('.sb-chip').forEach(el => el.onclick = () => { SB.teams[+el.dataset.o].splice(+el.dataset.i, 1); sbSaveTeams(); sbSetupRender(); });
  scr.querySelectorAll('.sb-add').forEach(el => el.onclick = () => sbPicker(+el.dataset.o));
}
const sbSaveTeams = () => { try { localStorage.setItem(SB_KEY, JSON.stringify(SB.teams)); } catch (e) {} };

function sbPicker(o) {
  const box = document.getElementById('sbPick');
  let ft = null;
  const draw = () => {
    const list = CARDS.filter(c => !ft || c.type === ft).sort((a, b) => RAR_ORDER[a.rar] - RAR_ORDER[b.rar] || a.name.localeCompare(b.name, 'ru'));
    box.innerHTML = `<div class="sb-pick-in">
      <div class="bar"><button class="back" id="sbPClose">‹</button>
        <div class="filters">${['боец', 'титан', 'гражданский'].map(t => `<button data-t="${t}" class="${ft === t ? 'on' : ''}">${t}</button>`).join('')}</div>
        <span id="count">в ${o ? 'команду бота' : 'вашу команду'}: ${SB.teams[o].length}</span></div>
      <div class="sb-grid">${list.map(c => `<div class="card g-${c.rar}" data-id="${c.id}"><img src="${c.img}" loading="lazy"><div class="nm">${c.name}</div></div>`).join('')}</div></div>`;
    box.querySelector('#sbPClose').onclick = () => { box.classList.remove('show'); sbSetupRender(); };
    box.querySelectorAll('.filters button').forEach(b => b.onclick = () => { ft = ft === b.dataset.t ? null : b.dataset.t; draw(); });
    box.querySelectorAll('.card').forEach(el => el.onclick = () => {
      SB.teams[o].push(+el.dataset.id); sbSaveTeams();
      el.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 200 });
      box.querySelector('#count').textContent = `в ${o ? 'команду бота' : 'вашу команду'}: ${SB.teams[o].length}`;
    });
  };
  draw(); box.classList.add('show');
}

// ---------- 2. расстановка и бой ----------
function sbNewBattle() {
  SB.B = createBattle(SB.teams, null);
  SB.B.first = 0;            // против бота первым всегда ходите вы
  botPlace(SB.B, 1);
  SB.sel = null; SB.mode = null; SB.busy = false; SB.placing = null;
  sbRender();
}

// размеры поля под экран
function safeInsets() {
  let p = document.getElementById('safeProbe');
  if (!p) { p = document.createElement('div'); p.id = 'safeProbe';
    p.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
    document.body.appendChild(p); }
  const s = getComputedStyle(p);
  return { l: parseFloat(s.paddingLeft) || 0, r: parseFloat(s.paddingRight) || 0 };
}
function sbGeom() {
  const panel = 230, top = 40, pad = 10, si = safeInsets();
  const L = Math.max(pad, si.l), R = Math.max(pad, si.r);
  const cw = Math.floor(Math.min((innerWidth - panel - L - R - pad) / BW, (innerHeight - top - pad * 2 - 26) / BH));
  return { cw, panel, top, pad, L, R };
}

function sbTopHtml() {
  const B = SB.B, placing = B.phase === 'place';
  const head = placing
    ? `<span class="sb-title">Расстановка: выберите юнита справа и нажмите клетку в синей зоне</span>`
    : `<span class="sb-title">Раунд ${B.round} · ход: <b style="color:${TEAM_COL[B.turn]}">${B.turn === 0 ? 'ваш' : 'бота'}</b>
        · действия <span class="sb-acts">${[0, 1, 2].map(i => `<i class="${i < B.actsLeft ? 'on' : ''}"></i>`).join('')}</span></span>`;
  return `<button class="au-pass sm" id="sbQuit">Закончить бой</button>${head}
    ${placing ? '' : `<button class="au-pass sm" id="sbLogBtn">Журнал</button><button class="au-go sm" id="sbEnd" ${B.turn === 0 && !SB.busy && !B.over ? '' : 'disabled'}>Завершить ход</button>`}`;
}
function sbRender() {
  const B = SB.B, scr = document.getElementById('sandbox'), g = sbGeom(), cw = g.cw;
  // каркас строится один раз — так фишки юнитов плавно переезжают, а не появляются заново
  if (!document.getElementById('sbBoard') || SB.cw !== cw) {
    SB.cw = cw;
    scr.innerHTML = `
      <div class="sb-top" id="sbTop"></div>
      <div class="sb-main" style="padding-left:${g.L}px;padding-right:${g.R}px">
        <div class="sb-board" id="sbBoard" style="width:${cw * BW}px;height:${cw * BH}px;--cw:${cw}px">
          <div class="sb-cells" id="sbCells"></div>
          <div class="sb-units" id="sbUnits"></div>
        </div>
        <div class="sb-panel" id="sbPanel" style="width:${g.panel}px"></div>
      </div>
      <div class="sb-ticker" id="sbTicker"></div>
      <div class="sb-dice" id="sbDice"></div>
      <div class="sb-fan" id="sbFan"></div>`;
  }
  document.getElementById('sbTop').innerHTML = sbTopHtml();
  document.getElementById('sbQuit').onclick = () => { if (confirmQuit()) { SB.B = null; sbSetupRender(); } };
  const lb = document.getElementById('sbLogBtn'); if (lb) lb.onclick = () => { SB.showLog = !SB.showLog; sbPanel(); };
  const eb = document.getElementById('sbEnd'); if (eb) eb.onclick = () => sbEndTurn();
  if (B.phase === 'place' && !SB.placing) SB.placing = B.units.find(u => u.o === 0 && u.x === null) || null;
  sbCells(); sbUnits(); sbPanel(); sbTicker();
  if (B.over && !SB.busy && !document.querySelector('.sb-res')) sbResult();
}
function confirmQuit() { SB.quitAsk = !SB.quitAsk; if (SB.quitAsk) { const b = document.getElementById('sbQuit'); b.textContent = 'Точно закончить?'; b.classList.add('warn'); setTimeout(() => { SB.quitAsk = false; if (b) { b.textContent = 'Закончить бой'; b.classList.remove('warn'); } }, 2500); return false; } return true; }

// клетки: создаются один раз, потом меняются только классы (так iPhone не перерисовывает поле и фишки не мигают)
function sbCells() {
  const B = SB.B, el = document.getElementById('sbCells');
  if (!el.children.length) {
    let h = '';
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++)
      h += `<div class="sb-cell" data-x="${x}" data-y="${y}" style="left:${x * 100 / BW}%;top:${y * 100 / BH}%"></div>`;
    el.innerHTML = h;
    el.querySelectorAll('.sb-cell').forEach(c => c.onclick = () => sbCellTap(+c.dataset.x, +c.dataset.y));
  }
  const hl = new Map();
  if (B.phase === 'place' && SB.placing) {
    const u = SB.placing;
    for (let x = 0; x < BW; x++) for (let y = 0; y < BH; y++) if (u.f.still ? x >= 2 && x <= BW - 3 : x <= 1) hl.set(x + ',' + y, 'place');
  }
  if (SB.mode && SB.mode.mode === 'cell') for (const c of SB.mode.targets) hl.set(c.x + ',' + c.y, SB.mode.key === 'coordCell' ? 'coord' : 'move');
  el.querySelectorAll('.sb-cell').forEach(c => {
    const x = +c.dataset.x, y = +c.dataset.y;
    const cls = `sb-cell ${x <= 1 ? 'st0' : x >= BW - 2 ? 'st1' : ''} ${hl.get(x + ',' + y) || ''}`;
    if (c.className !== cls) c.className = cls;
    const inner = (B.depots.some(d => d.x === x && d.y === y) ? '<i class="dep"></i>' : '') + (B.grounds.some(g => g.x === x && g.y === y) ? '<i class="gspear">🗡</i>' : '');
    if (c.innerHTML !== inner) c.innerHTML = inner;
  });
}

// юниты: круглые иконки с дугой здоровья; несколько на клетке — накладываются
const shownHp = u => SB.freeze && SB.freeze.hp[u.uid] !== undefined ? SB.freeze.hp[u.uid] : u.hp;
function hpArc(u, size) {
  const r = size / 2 - 1.5, frac = Math.max(0, shownHp(u) / u.c.hp), len = Math.PI * r;
  const col = frac > 2 / 3 ? '#4fbf5a' : frac > 1 / 3 ? '#e0a030' : '#e0453a';
  return `<svg class="hp" viewBox="0 0 ${size} ${size}"><path d="M ${1.5} ${size / 2} A ${r} ${r} 0 0 1 ${size - 1.5} ${size / 2}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="3.5"/>
    <path d="M ${1.5} ${size / 2} A ${r} ${r} 0 0 1 ${size - 1.5} ${size / 2}" fill="none" stroke="${col}" stroke-width="3.5" stroke-dasharray="${len * frac} ${len}"/></svg>`;
}
function sbUnits() {
  const B = SB.B, el = document.getElementById('sbUnits'), cw = sbGeom().cw;
  const list = [...B.units.filter(u => shownHp(u) > 0 && u.x !== null), ...B.fakes];
  const byCell = {};
  list.forEach(u => (byCell[u.x + ',' + u.y] ||= []).push(u));
  const tgt = SB.mode && SB.mode.mode === 'unit' ? new Set(SB.mode.targets.map(t => t.uid)) : null;
  const old = {}; el.querySelectorAll('.tk').forEach(t => old[t.dataset.uid] = t);
  const keep = new Set();
  for (const [k, us] of Object.entries(byCell)) {
    const n = us.length, sz = Math.round(cw * (n === 1 ? .86 : n === 2 ? .66 : .56));
    us.forEach((u, i) => {
      const off = n === 1 ? [0, 0] : n === 2 ? [[-.16, -.1], [.16, .1]][i] : [Math.cos(i / n * 6.28 - 1.57) * .2, Math.sin(i / n * 6.28 - 1.57) * .2];
      const left = (u.x + .5 + off[0]) * cw - sz / 2, top = (u.y + .5 + off[1]) * cw - sz / 2;
      let t = old[u.uid];
      if (!t) { t = document.createElement('div'); t.className = 'tk'; t.dataset.uid = u.uid; el.appendChild(t); t.style.left = left + 'px'; t.style.top = top + 'px'; }
      keep.add(String(u.uid));
      if (t.style.width !== sz + 'px') t.style.width = t.style.height = sz + 'px';
      if (t.style.left !== left + 'px' || t.style.top !== top + 'px') requestAnimationFrame(() => { t.style.left = left + 'px'; t.style.top = top + 'px'; });
      t.style.setProperty('--tc', TEAM_COL[u.o]);
      t.style.zIndex = 10 + i;
      const sel = SB.sel === u, isT = tgt && tgt.has(u.uid);
      const tc = `tk ${sel ? 'sel' : ''} ${isT ? 'tgt' : ''} ${u.fake ? 'fake' : ''} ${u.f && u.f.pure ? 'pure' : ''}`;
      if (t.className !== tc) t.className = tc;
      const dots = B.phase === 'battle' && u.o === B.turn && !u.f.pure && !u.fake ? `<span class="tk-acts">${[0, 1].map(j => `<i class="${j < 2 - u.used ? 'on' : ''}"></i>`).join('')}</span>` : '';
      const sig = [sz, shownHp(u), dots, u.carry].join('|');
      if (t.dataset.sig !== sig) {
        if (!t.querySelector('img, .tk-fake')) t.insertAdjacentHTML('afterbegin', u.fake ? '<div class="tk-fake">?</div>' : `<img src="${u.c.img}" alt="">`);
        t.querySelectorAll('.hp, .tk-acts, .tk-carry').forEach(e => e.remove());
        t.insertAdjacentHTML('beforeend', (u.fake ? '' : hpArc(u, sz)) + dots + (u.carry ? '<span class="tk-carry">🗡</span>' : ''));
        t.dataset.sig = sig;
      }
      t.onclick = e => { e.stopPropagation(); sbCellTap(u.x, u.y, u); };
    });
  }
  for (const [uid, t] of Object.entries(old)) if (!keep.has(uid)) { t.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.4)' }], { duration: 400 }).onfinish = () => t.remove(); }
}

function unitsAt(x, y) { const B = SB.B; return [...B.units.filter(u => u.hp > 0 && u.x === x && u.y === y), ...B.fakes.filter(f => f.x === x && f.y === y)]; }

// нажатие на клетку или юнита
function sbCellTap(x, y, direct) {
  const B = SB.B;
  if (SB.busy || B.over) return;
  closeFan();
  // расстановка
  if (B.phase === 'place') {
    if (SB.placing) {
      const u = SB.placing, okc = u.f.still ? x >= 2 && x <= BW - 3 : x <= 1;
      if (okc) { u.x = x; u.y = y; SB.placing = B.units.find(v => v.o === 0 && v.x === null) || null; sbRender(); return; }
    }
    const mine = unitsAt(x, y).filter(u => u.o === 0);
    if (mine.length) { const u = mine[mine.length - 1]; u.x = null; u.y = null; SB.placing = u; sbRender(); }
    return;
  }
  // выбор цели
  if (SB.mode) {
    const m = SB.mode;
    if (m.mode === 'cell' && m.targets.some(c => c.x === x && c.y === y)) return sbExec(m, { x, y });
    if (m.mode === 'unit') {
      const cand = unitsAt(x, y).filter(u => m.targets.includes(u));
      if (cand.length === 1) return sbExec(m, cand[0]);
      if (cand.length > 1) return openFan(x, y, cand, u => sbExec(m, u));
    }
    if (m.key === 'coordCell' && m.titan.x === x && m.titan.y === y) return sbExec(m, { x, y });
    SB.mode = null; sbRender();
  }
  // выбор юнита
  const here = unitsAt(x, y).filter(u => !u.fake);
  if (!here.length) { SB.sel = null; sbRender(); return; }
  if (here.length === 1 || direct && here.length === 1) { SB.sel = here[0]; sbRender(); return; }
  openFan(x, y, here, u => { SB.sel = u; sbRender(); });
}

// веер: юниты одной клетки разлетаются для выбора
function openFan(x, y, list, pick) {
  const fan = document.getElementById('sbFan'), board = document.getElementById('sbBoard').getBoundingClientRect(), cw = sbGeom().cw;
  const cx = board.left + (x + .5) * cw, cy = board.top + (y + .5) * cw, R = Math.max(46, cw * 1.15), sz = Math.max(44, cw);
  fan.innerHTML = list.map((u, i) => {
    const a = -Math.PI / 2 + (i - (list.length - 1) / 2) * 0.9;
    return `<div class="fan-it" data-i="${i}" style="--tc:${TEAM_COL[u.o]};width:${sz}px;height:${sz}px;left:${cx - sz / 2}px;top:${cy - sz / 2}px;--dx:${Math.cos(a) * R}px;--dy:${Math.sin(a) * R}px">
      ${u.fake ? '<div class="tk-fake">?</div>' : `<img src="${u.c.img}">`}<span>${u.fake ? 'Иллюзия' : u.c.name.replace(/\s*\(.*\)/, '')}</span></div>`;
  }).join('');
  fan.classList.add('show');
  fan.querySelectorAll('.fan-it').forEach(el => el.onclick = e => { e.stopPropagation(); const u = list[+el.dataset.i]; closeFan(); pick(u); });
  fan.onclick = () => closeFan();
}
function closeFan() { const f = document.getElementById('sbFan'); if (f) { f.classList.remove('show'); f.innerHTML = ''; } }

// ---------- боковая панель ----------
const KEY_ICON = { move: 'скорость', attack: 'сила', spear: 'громовое копье', heal: 'врач' };
function sbPanel() {
  const B = SB.B, p = document.getElementById('sbPanel');
  if (SB.showLog && B.phase === 'battle') {
    p.innerHTML = `<div class="sb-log"><div class="sb-log-h">Журнал <button class="au-pass sm" id="sbLogX">✕</button></div>
      <div class="sb-log-l" id="sbLogL">${(SB.freeze ? B.log.slice(0, SB.freeze.log) : B.log).map(l => `<div class="lg ${l.kind}">${l.text}</div>`).join('')}</div></div>`;
    document.getElementById('sbLogX').onclick = () => { SB.showLog = false; sbPanel(); };
    const l = document.getElementById('sbLogL'); l.scrollTop = l.scrollHeight;
    return;
  }
  if (B.phase === 'place') {
    const rest = B.units.filter(u => u.o === 0 && u.x === null);
    if (!SB.placing && rest.length) SB.placing = rest[0];
    p.innerHTML = `<div class="sb-ph">Ваш отряд</div>
      <div class="sb-place">${B.units.filter(u => u.o === 0).map(u => `<div class="sb-pu ${u === SB.placing ? 'on' : ''} ${u.x !== null ? 'done' : ''}" data-uid="${u.uid}">
        <img src="${u.c.img}"><span>${u.c.name}${u.f.still ? '<small>в любую клетку середины</small>' : ''}</span>${u.x !== null ? '✓' : ''}</div>`).join('')}</div>
      <div class="sb-ph-note">Поставленного юнита можно снять, нажав на него на поле.</div>
      <button class="au-go" id="sbStart" ${rest.length ? 'disabled' : ''}>В бой</button>`;
    p.querySelectorAll('.sb-pu').forEach(el => el.onclick = () => { const u = B.units.find(v => v.uid === +el.dataset.uid); if (u.x !== null) { u.x = null; u.y = null; } SB.placing = u; sbRender(); });
    document.getElementById('sbStart').onclick = () => { startBattle(B); SB.placing = null; sbRender(); if (B.turn === 1) sbBotTurn(); };
    return;
  }
  const u = SB.sel;
  if (!u || u.hp <= 0) { p.innerHTML = `<div class="sb-empty">Нажмите на юнита, чтобы увидеть его действия.<br><br>Ваши — с синей рамкой, бота — с красной.</div>`; return; }
  const mine = u.o === 0;
  let acts = mine ? actionsFor(B, u) : [];
  if (u.f.pure) acts = acts.filter(a => a.key === 'bark');   // чистым титаном управлять нельзя, только «Гав»
  const head = `<div class="sb-uh" style="--tc:${TEAM_COL[u.o]}">
      <img src="${u.c.img}" id="sbCard"><div><b>${u.c.name}</b>
      <div class="sb-st">❤ ${u.hp}/${u.c.hp} · ⚔ ${strOf(B, u)} · 💨 ${dodgeOf(B, u)} · 👟 ${speed(B, u)}</div>
      <div class="sb-st">${u.c.type === 'боец' ? `газ ${u.gas}/5` : ''}${u.hadSpears ? ` · копья ${u.spears}` : ''}${mine && !u.f.pure ? ` · действий ${2 - u.used}/2` : ''}</div></div></div>`;
  let body = '';
  if (!mine) body = `<div class="sb-empty">Юнит бота. Нажмите на портрет, чтобы открыть карточку.</div>`;
  else if (u.f.pure && !u.f.bark) body = `<div class="sb-empty">Чистый титан ходит сам после вашего хода. Управлять им можно только Координатой или Командиром титанов.</div>`;
  else body = `<div class="sb-acts-l">${acts.map(a => {
      const icon = ico(a.abil || a.bonus || KEY_ICON[a.key] || a.label);
      const cls = a.used ? 'used' : a.ok ? '' : 'off';
      const act = SB.mode && SB.mode.u === u && (SB.mode.key === a.key || SB.mode.key === 'coordCell' && a.key === 'coord') ? 'on' : '';
      return `<button class="sb-ab ${cls} ${act}" data-k="${a.key}"><span class="bi">${icon}</span><span>${a.label}${!a.ok && !a.used && a.why ? `<small>${a.why}</small>` : ''}${a.used ? '<small>использовано</small>' : ''}</span></button>`;
    }).join('')}</div>`;
  p.innerHTML = head + body;
  document.getElementById('sbCard').onclick = () => openCardState(u);
  p.querySelectorAll('.sb-ab').forEach(b => b.onclick = () => {
    const a = acts.find(x => x.key === b.dataset.k); if (!a || !a.ok || SB.busy) return;
    if (a.mode === 'none') return sbExec({ ...a, u }, null);
    SB.mode = SB.mode && SB.mode.key === a.key ? null : { ...a, u };
    sbRender();
  });
}

// полная карточка с боевым состоянием
function openCardState(u) {
  const B = SB.B, m = zoneMods(B, u);
  const used = [], blocked = [];
  const acts = actionsFor(B, u);
  for (const a of acts) { if (a.used && a.abil) used.push(a.abil); else if (!a.ok && a.abil) blocked.push(a.abil); }
  const st = { hp: u.hp, mod: { spd: m.spd, dodge: m.dodge, str: m.str }, gas: u.gas, spears: u.spears, used, blocked };
  const c = u.c, box = document.getElementById('fcBox'), s = Math.min(innerHeight * 0.92 / 400, 1.4);
  box.style.width = 240 * s + 'px'; box.style.height = 400 * s + 'px';
  box.innerHTML = fullCard(c, st); box.firstElementChild.style.setProperty('--s', s); attachTips(box, c);
  openFrom = null; document.getElementById('detail').classList.add('show');
}

// ---------- выполнение и анимации ----------
async function sbExec(m, target) {
  const B = SB.B;
  if (m.key === 'coord') {     // шаг 2: куда идёт титан
    const t = target, sp = speed(B, t), cells = [];
    for (let x = Math.max(0, t.x - sp); x <= Math.min(BW - 1, t.x + sp); x++) for (let y = Math.max(0, t.y - sp); y <= Math.min(BH - 1, t.y + sp); y++) cells.push({ x, y });
    SB.mode = { key: 'coordCell', mode: 'cell', targets: cells, u: m.u, titan: t };
    sbRender(); return;
  }
  SB.busy = true; SB.mode = null; sbFreeze();
  const evs = m.key === 'coordCell' ? doAction(B, m.u, 'coord', m.titan, target) : doAction(B, m.u, m.key, target);
  sbRender();
  await sbAnim(evs);
  await wait(B.over ? 600 : 0);
  SB.busy = false;
  sbRender();
}

const wait = ms => new Promise(r => setTimeout(r, ms));
// запомнить, что показывать до броска кубика (здоровье и журнал «до»)
function sbFreeze() { const B = SB.B; SB.freeze = { hp: Object.fromEntries(B.units.map(u => [u.uid, u.hp])), log: B.log.length }; }
function frozenDmg(uid, dmg) { if (SB.freeze && SB.freeze.hp[uid] !== undefined) SB.freeze.hp[uid] = Math.max(0, SB.freeze.hp[uid] - dmg); }
async function sbAnim(evs) {
  for (const ev of evs) {
    if (ev.type === 'attack' && ev.roll) await rollDie(6, ev.roll, ev.res === 'miss' ? 'Уворот!' : ev.res === 'half' ? 'Половина урона' : `Полный урон`, ev);
    if (ev.type === 'roll') await rollDie(ev.die, ev.value, ev.label, ev.sub ? { subText: ev.sub } : null);
    if (ev.type === 'attack' && ev.napeHit) await rollDie(6, 6, 'Удар в затылок!');
    if (ev.type === 'boom') await boom(ev);
    if (ev.type === 'attack') { if (ev.dmg) frozenDmg(ev.t, ev.dmg); if (ev.steam) frozenDmg(ev.steam, 1); flashHit(ev.t); sbUnits(); }
    if (ev.type === 'dmg') { frozenDmg(ev.t, ev.dmg); flashHit(ev.t); sbUnits(); }
  }
  SB.freeze = null;
}
function flashHit(uid) { const t = document.querySelector(`.tk[data-uid="${uid}"]`); if (t) t.animate([{ filter: 'brightness(2.5) saturate(0)' }, { filter: 'none' }], { duration: 400 }); }
async function boom(ev) {
  const b = document.getElementById('sbBoard'), cw = sbGeom().cw, r = ev.small ? 1.5 : 2.5;
  const d = document.createElement('div'); d.className = 'sb-boom';
  Object.assign(d.style, { left: (ev.x + .5) * cw + 'px', top: (ev.y + .5) * cw + 'px', width: r * 2 * cw + 'px', height: r * 2 * cw + 'px' });
  b.appendChild(d); await wait(650); d.remove();
}
// бросок кубика: кубик падает сверху на стол, подпрыгивает, катится и останавливается гранью с результатом
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const faceHtml = n => `<div class="pips">${[1,2,3,4,5,6,7,8,9].map(i => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
// поворот куба, при котором к нам смотрит нужная грань
const FACE_ROT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
let diceSkip = null;
async function rollDie(sides, value, label, ev) {
  const el = document.getElementById('sbDice'); if (!el) return;
  const extra = ev && ev.subText ? ev.subText : ev && ev.total !== undefined ? `${value} + юркость ${ev.dodge}${ev.sur ? ' − 2 засада' : ''} = ${ev.total}` : '';
  const crit = sides === 6 && value === 1 ? 'crit-fail' : sides === 6 && value === 6 ? 'crit' : '';
  const cube = sides === 6
    ? `<div class="cube" id="cube">${[['f', 1], ['b', 6], ['r', 3], ['l', 4], ['t', 2], ['d', 5]].map(([s, n]) => `<div class="face ${s}">${faceHtml(n)}</div>`).join('')}</div>`
    : `<div class="d8" id="cube"><svg viewBox="0 0 60 60"><polygon points="30,2 58,30 30,58 2,30" fill="url(#g8)"/><polygon points="30,2 58,30 30,30" fill="rgba(255,255,255,.25)"/><polygon points="2,30 30,58 30,30" fill="rgba(0,0,0,.2)"/><defs><linearGradient id="g8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9b8ff"/><stop offset="1" stop-color="#5a2a9a"/></linearGradient></defs></svg><span id="d8n">?</span></div>`;
  el.innerHTML = `<div class="table"><div class="drop"><div class="shadow" id="shadow"></div><div class="scene">${cube}</div></div>
    <div class="die-l" id="dieL">${extra ? `<small>${extra}</small>` : ''}<b class="${crit}">${label}</b></div><div class="die-hint">нажмите, чтобы пропустить</div></div>`;
  el.classList.add('show');
  const c = document.getElementById('cube'), sh = document.getElementById('shadow'), lab = document.getElementById('dieL');
  const [fx, fy] = sides === 6 ? FACE_ROT[value] : [0, 0];
  const sx = 720 + rnd(2) * 360, sy = 540 + rnd(2) * 360, sz = rnd(2) ? 25 : -25;
  const T = 1500;
  const fall = sides === 8 ? c.animate([
    { transform: 'translate(-60px,-230px) rotate(0deg) scale(.7)', offset: 0, easing: 'cubic-bezier(.55,0,1,.45)' },
    { transform: 'translate(-10px,0) rotate(400deg) scale(1)', offset: .38, easing: 'cubic-bezier(0,.55,.45,1)' },
    { transform: 'translate(14px,-50px) rotate(560deg) scale(1)', offset: .55, easing: 'cubic-bezier(.55,0,1,.45)' },
    { transform: 'translate(26px,0) rotate(680deg) scale(1)', offset: .72, easing: 'cubic-bezier(0,.55,.45,1)' },
    { transform: 'translate(36px,0) rotate(720deg) scale(1)', offset: 1 }
  ], { duration: T, fill: 'forwards' }) : c.animate([
    { transform: `translate3d(-60px,-230px,0) rotateX(${fx + sx}deg) rotateY(${fy + sy}deg) rotateZ(${sz * 4}deg)`, offset: 0, easing: 'cubic-bezier(.55,0,1,.45)' },
    { transform: `translate3d(-10px,0,0) rotateX(${fx + sx * .45}deg) rotateY(${fy + sy * .5}deg) rotateZ(${sz * 2}deg)`, offset: .38, easing: 'cubic-bezier(0,.55,.45,1)' },
    { transform: `translate3d(14px,-55px,0) rotateX(${fx + sx * .22}deg) rotateY(${fy + sy * .25}deg) rotateZ(${sz}deg)`, offset: .55, easing: 'cubic-bezier(.55,0,1,.45)' },
    { transform: `translate3d(26px,0,0) rotateX(${fx + 90}deg) rotateY(${fy + 30}deg) rotateZ(${sz / 2}deg)`, offset: .72, easing: 'cubic-bezier(0,.55,.45,1)' },
    { transform: `translate3d(32px,-12px,0) rotateX(${fx + 30}deg) rotateY(${fy + 10}deg) rotateZ(0deg)`, offset: .82, easing: 'ease-in' },
    { transform: `translate3d(36px,0,0) rotateX(${fx}deg) rotateY(${fy}deg) rotateZ(0deg)`, offset: 1 }
  ], { duration: T, fill: 'forwards' });
  sh.animate([{ transform: 'translateX(-60px) scale(.3)', opacity: .15 }, { transform: 'translateX(-10px) scale(1)', opacity: .55, offset: .38 },
    { transform: 'translateX(14px) scale(.7)', opacity: .35, offset: .55 }, { transform: 'translateX(26px) scale(1)', opacity: .55, offset: .72 },
    { transform: 'translateX(36px) scale(1)', opacity: .55 }], { duration: T, fill: 'forwards' });
  if (sides === 8) { const n = document.getElementById('d8n'); (async () => { for (let i = 0; i < 12 && n.isConnected; i++) { n.textContent = 1 + rnd(8); await wait(90); } if (n.isConnected) n.textContent = value; })(); }
  let skipped = false;
  const skip = new Promise(r => { diceSkip = () => { skipped = true; r(); }; el.onclick = () => diceSkip(); });
  await Promise.race([new Promise(r => fall.onfinish = r), skip]);
  if (skipped) fall.finish();
  if (sides === 8) document.getElementById('d8n').textContent = value;
  if (sides === 6) { const keep = { 1: 'f', 6: 'b', 3: 'r', 4: 'l', 2: 't', 5: 'd' }[value]; c.querySelectorAll('.face').forEach(f => { if (!f.classList.contains(keep)) f.style.visibility = 'hidden'; }); }
  lab.classList.add('show');
  if (!skipped) await Promise.race([wait(1300), skip]);
  el.classList.remove('show'); el.onclick = null; diceSkip = null;
  await wait(150);
}

function sbTicker() {
  const B = SB.B, t = document.getElementById('sbTicker'); if (!t) return;
  const log = SB.freeze ? B.log.slice(0, SB.freeze.log) : B.log;
  t.innerHTML = B.phase === 'battle' ? log.slice(-2).map(l => `<div class="lg ${l.kind}">${l.text}</div>`).join('') : '';
}

// ---------- ходы ----------
async function sbEndTurn() {
  const B = SB.B; if (SB.busy || B.turn !== 0) return;
  SB.busy = true; SB.sel = null; SB.mode = null; sbFreeze();
  const evs = endTurn(B); sbRender(); await sbAnim(evs); if (B.over) await wait(600); SB.busy = false; sbRender();
  if (!B.over && B.turn === 1) sbBotTurn();
}
async function sbBotTurn() {
  const B = SB.B; SB.busy = true; sbRender();
  await wait(500);
  while (!B.over && B.turn === 1 && B.actsLeft > 0) {
    const a = botChoose(B, 1); if (!a) break;
    SB.sel = a.u; sbRender(); await wait(350);
    sbFreeze();
    const evs = doAction(B, a.u, a.key, a.target, a.extra);
    sbRender(); await sbAnim(evs); await wait(450);
  }
  if (!B.over) { sbFreeze(); const evs = endTurn(B); sbRender(); await sbAnim(evs); }
  if (B.over) await wait(600);
  SB.busy = false; SB.sel = null; sbRender();
  if (!B.over && B.turn === 1) sbBotTurn();
}

// ---------- итог ----------
function sbResult() {
  const B = SB.B, w = B.over.winner, scr = document.getElementById('sandbox');
  const d = document.createElement('div'); d.className = 'sb-res';
  d.innerHTML = `<div class="sb-res-in"><h2 style="color:${w === -1 ? '#e9c98a' : TEAM_COL[w]}">${w === -1 ? 'Ничья' : w === 0 ? 'Победа' : 'Поражение'}</h2>
    <p>${B.over.why} · раундов: ${B.round}</p>
    <div class="au-btns"><button class="au-go" id="sbAgain">Повторить с теми же командами</button><button class="au-pass" id="sbToSetup">К выбору команд</button><button class="au-pass" id="sbLog2">Журнал</button></div></div>`;
  scr.appendChild(d);
  d.querySelector('#sbAgain').onclick = () => { d.remove(); sbNewBattle(); };
  d.querySelector('#sbToSetup').onclick = () => { SB.B = null; sbSetupRender(); };
  d.querySelector('#sbLog2').onclick = () => { d.remove(); SB.showLog = true; sbPanel(); };
}

addEventListener('resize', () => { if (SB && SB.B && !SB.busy && document.getElementById('sandbox').classList.contains('active')) sbRender(); });
