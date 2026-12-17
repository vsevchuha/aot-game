// ================= АУКЦИОН (один телефон) =================
// Правила: 12 лотов (6 бойцов, 4 титана, 2 гражданских; 2Л 2Э 4Р 4О), бюджет 60$,
// в команде 3 бойца + 2 титана + 1 гражданский. На каждый лот автоматически ставит 1$
// тот, кто не забрал предыдущую карту (на первый — случайный игрок). Ставки по очереди,
// пас отдаёт карту последнему, кто ставил. Макс. ставка = деньги − (пустые слоты − 1).
// Если у игрока набран лимит по типу — лоты этого типа уходят сопернику за 1$.

const AU_BUDGET = 60;
const AU_QUOTA = { 'боец': 3, 'титан': 2, 'гражданский': 1 };
const AU_TYPES = { 'боец': 6, 'титан': 4, 'гражданский': 2 };
const AU_RARS = ['Л', 'Л', 'Э', 'Э', 'Р', 'Р', 'Р', 'Р', 'О', 'О', 'О', 'О'];
const AU_KEY = 'aot-auction';
const TYPE_RU = { 'боец': 'бойцы', 'титан': 'титаны', 'гражданский': 'гражд.' };

let AU = null;   // состояние аукциона

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const auSave = () => { try { localStorage.setItem(AU_KEY, JSON.stringify(AU)); } catch (e) {} };
const auLoad = () => { try { return JSON.parse(localStorage.getItem(AU_KEY)); } catch (e) { return null; } };
const cardById = id => CARDS.find(c => c.id === id);

// ---------- отбор 12 лотов ----------
function drawLots() {
  const types = shuffle(Object.entries(AU_TYPES).flatMap(([t, n]) => Array(n).fill(t)));
  const rars = shuffle(AU_RARS.slice());
  const used = new Set(), lots = [];
  types.forEach((t, i) => {
    let pool = CARDS.filter(c => c.type === t && c.rar === rars[i] && !used.has(c.id));
    if (!pool.length) pool = CARDS.filter(c => c.type === t && !used.has(c.id));   // запасной вариант
    const c = pool[Math.floor(Math.random() * pool.length)];
    used.add(c.id); lots.push(c.id);
  });
  return shuffle(lots);
}

// ---------- расчёты по игроку ----------
const typeCount = (p, t) => p.team.filter(x => cardById(x.id).type === t).length;
const emptySlots = p => 6 - p.team.length;
const maxBid = p => p.money - (emptySlots(p) - 1);
const canTake = (p, t) => typeCount(p, t) < AU_QUOTA[t];

// ---------- старт ----------
function auNew(n1, n2) {
  AU = {
    players: [{ name: n1, money: AU_BUDGET, team: [] }, { name: n2, money: AU_BUDGET, team: [] }],
    lots: drawLots(), idx: 0,
    forced: Math.random() < .5 ? 0 : 1,   // кто ставит обязательный 1$ на текущий лот
    bid: null, turn: null, log: [], done: false
  };
  auStartLot();
}

function auStartLot() {
  if (AU.idx >= AU.lots.length) { AU.done = true; auSave(); auRender(); return; }
  const c = cardById(AU.lots[AU.idx]), f = AU.forced, o = 1 - f;
  AU.log = [];
  // квота: если один не может взять этот тип — карта уходит другому за 1$
  if (!canTake(AU.players[f], c.type) || !canTake(AU.players[o], c.type)) {
    const w = canTake(AU.players[f], c.type) ? f : o;
    AU.bid = { amount: 1, by: w }; AU.turn = null;
    auSave(); auRender();
    auFinishLot(`${AU.players[w].name} забирает за 1$ — у соперника уже набраны ${TYPE_RU[c.type]}`);
    return;
  }
  AU.bid = { amount: 1, by: f };
  AU.log.push(`${AU.players[f].name}: 1$ (автоставка)`);
  AU.turn = o;
  auSave(); auRender();
}

function auRaise(amount) {
  const p = AU.turn;
  AU.bid = { amount, by: p };
  AU.log.push(`${AU.players[p].name}: ${amount}$`);
  AU.turn = 1 - p;
  auSave(); auRender();
}

function auPass() {
  const p = AU.turn;
  AU.log.push(`${AU.players[p].name}: пас`);
  AU.turn = null;
  auFinishLot();
}

function auFinishLot(note) {
  const c = cardById(AU.lots[AU.idx]), w = AU.bid.by, price = AU.bid.amount;
  const P = AU.players[w];
  P.money -= price; P.team.push({ id: c.id, price });
  AU.forced = 1 - w;           // следующий обязательный 1$ ставит тот, кто не забрал карту
  AU.idx++;
  auSave();
  auToast(`${c.name} → ${P.name} за ${price}$`, note);
  setTimeout(() => { auStartLot(); }, 1500);
}

// ---------- отрисовка ----------
function auToast(text, note) {
  const t = document.getElementById('auToast');
  t.innerHTML = `<b>${text}</b>${note ? `<span>${note}</span>` : ''}`;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1400);
}

function slotHtml(x) {
  if (!x) return '<div class="au-slot"></div>';
  const c = cardById(x.id);
  return `<div class="au-slot g-${c.rar}" data-card="${c.id}"><img src="${c.img}" alt=""><b>${x.price}$</b></div>`;
}
function teamHtml(p) {
  const sec = t => { const got = p.team.filter(x => cardById(x.id).type === t);
    return Array.from({ length: AU_QUOTA[t] }, (_, k) => slotHtml(got[k])).join(''); };
  return `<div class="au-sec"><span>Бойцы</span><div class="au-row">${sec('боец')}</div></div>
    <div class="au-sec2">
      <div class="au-sec"><span>Титаны</span><div class="au-row">${sec('титан')}</div></div>
      <div class="au-sec"><span>Гражданский</span><div class="au-row">${sec('гражданский')}</div></div>
    </div>`;
}

function needHtml(p) {
  return Object.keys(AU_QUOTA).map(t => `${TYPE_RU[t]} ${AU_QUOTA[t] - typeCount(p, t)}`).join(' · ');
}

function remainingRar() {
  const left = AU.lots.slice(AU.idx + 1).map(id => cardById(id).rar);
  return ['Л', 'Э', 'Р', 'О'].map(r => `${r} ${left.filter(x => x === r).length}`).join(' · ');
}

function panelHtml(i) {
  const p = AU.players[i], active = AU.turn === i;
  let ctl = '';
  if (active) {
    const min = AU.bid.amount + 1, max = maxBid(p);
    const who = AU.players[AU.bid.by].name;
    ctl = `<div class="au-bid">
      <div class="au-cur">ставка: <b>${AU.bid.amount}$</b> — ${who}</div>
      ${max >= min ? `
        <div class="au-slider" id="auRange" data-min="${min}" data-max="${max}" data-v="${min}"><div class="au-fill"></div><div class="au-thumb"><span>${min}$</span></div></div><div class="au-mm"><span>${min}$</span><span>${max}$</span></div>
        <div class="au-btns"><button class="au-go" id="auGo">Поставить ${min}$</button><button class="au-pass" id="auPass">Пас</button></div>`
      : `<div class="au-note">Больше поставить нельзя (макс. ${max}$)</div>
         <div class="au-btns"><button class="au-pass" id="auPass">Пас</button></div>`}
    </div>`;
  }
  const log = active || AU.turn === null ? '' : '';
  return `<div class="au-pl ${active ? 'on' : ''}">
    <h3>${p.name}</h3>
    <div class="au-money">${p.money}$ <small>макс. ставка ${Math.max(0, maxBid(p))}$</small></div>
    <div class="au-team">${teamHtml(p)}</div>
    <div class="au-log">${i === AU.turn ? AU.log.slice(-4).map(l => `<div>${l}</div>`).join('') : ''}</div>
    ${ctl}${log}
  </div>`;
}

function auRender() {
  const scr = document.getElementById('auction');
  if (!AU) return;
  if (AU.done) { auResult(); return; }
  const c = cardById(AU.lots[AU.idx]);
  const s = Math.min((innerHeight - 46) / 400, 1.2);
  scr.innerHTML = `
    <div class="au-wrap">
      ${panelHtml(0)}
      <div class="au-mid">
        <div class="au-top"><button class="au-exit" id="auExit">‹</button><div class="au-info">Лот ${AU.idx + 1} из 12 · дальше: ${remainingRar()}</div></div>
        <div class="au-card" style="width:${240 * s}px;height:${400 * s}px">${fullCard(c)}</div>
      </div>
      ${panelHtml(1)}
    </div>
    <div id="auToast" class="au-toast"></div>`;
  const box = scr.querySelector('.au-card');
  box.firstElementChild.style.setProperty('--s', s);
  attachTips(box, c);
  const r = document.getElementById('auRange'), go = document.getElementById('auGo');
  if (r) slider(r, v => go.textContent = `Поставить ${v}$`);
  if (go) go.onclick = () => auRaise(+r.dataset.v);
  const ps = document.getElementById('auPass'); if (ps) ps.onclick = auPass;
  document.getElementById('auExit').onclick = () => show('menu');
  scr.querySelectorAll('[data-card]').forEach(el => el.onclick = () => openCard(+el.dataset.card));
}

function auResult() {
  const scr = document.getElementById('auction');
  try { localStorage.setItem('aot-teams', JSON.stringify(AU.players)); } catch (e) {}
  scr.innerHTML = `
    <div class="au-res">
      <h2>Команды собраны</h2>
      <div class="au-res-row">
        ${AU.players.map(p => `<div class="au-pl">
          <h3>${p.name}</h3>
          <div class="au-money">осталось ${p.money}$ <small>потрачено ${AU_BUDGET - p.money}$</small></div>
          <div class="au-team big">${teamHtml(p)}</div>
        </div>`).join('')}
      </div>
      <div class="au-btns"><button class="au-pass" id="auAgain">Новый аукцион</button><button class="au-go" disabled>В бой — скоро</button><button class="au-pass" id="auMenu">В меню</button></div>
    </div>`;
  scr.querySelectorAll('[data-card]').forEach(el => el.onclick = () => openCard(+el.dataset.card));
  document.getElementById('auAgain').onclick = () => { AU = null; try { localStorage.removeItem(AU_KEY); } catch (e) {} auSetup(); };
  document.getElementById('auMenu').onclick = () => show('menu');
}

// ---------- экран старта ----------
function auSetup() {
  const scr = document.getElementById('auction');
  let names = ['Игрок 1', 'Игрок 2'];
  try { names = JSON.parse(localStorage.getItem('aot-names')) || names; } catch (e) {}
  scr.innerHTML = `
    <div class="au-setup">
      <h2>Аукцион</h2>
      <p>Бюджет ${AU_BUDGET}$, в команде 3 бойца, 2 титана и 1 гражданский. Лоты открываются по одному.</p>
      <div class="au-names">
        <input id="auN1" value="${names[0]}" maxlength="14">
        <span>против</span>
        <input id="auN2" value="${names[1]}" maxlength="14">
      </div>
      <div class="au-btns"><button class="au-go" id="auStart">Начать</button><button class="au-pass" id="auBack">Назад</button></div>
    </div>`;
  document.getElementById('auStart').onclick = () => {
    const n1 = document.getElementById('auN1').value.trim() || 'Игрок 1';
    const n2 = document.getElementById('auN2').value.trim() || 'Игрок 2';
    try { localStorage.setItem('aot-names', JSON.stringify([n1, n2])); } catch (e) {}
    auNew(n1, n2);
  };
  document.getElementById('auBack').onclick = () => show('menu');
}

// вход из меню: незаконченный аукцион продолжается с того же места
function auOpen() {
  show('auction');
  const saved = auLoad();
  if (saved && !saved.done) {
    AU = saved;
    if (AU.turn === null && AU.bid) { auSave(); auStartLot(); }   // закрыли посреди передачи лота
    else auRender();
    return;
  }
  AU = null; auSetup();
}

addEventListener('resize', () => { if (AU && document.getElementById('auction').classList.contains('active')) auRender(); });

// ползунок: нажал в любом месте полосы — значение сразу там, и можно сразу вести палец
function slider(el, onChange) {
  const min = +el.dataset.min, max = +el.dataset.max;
  const set = v => { v = Math.max(min, Math.min(max, Math.round(v))); el.dataset.v = v;
    const f = max > min ? (v - min) / (max - min) : 0;
    el.style.setProperty('--f', f); el.querySelector('.au-thumb span').textContent = v + '$'; onChange(v); };
  const fromX = x => { const r = el.getBoundingClientRect(); return min + (x - r.left - 16) / (r.width - 32) * (max - min); };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); set(fromX(e.clientX)); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) set(fromX(e.clientX)); });
  set(+el.dataset.v);
}
