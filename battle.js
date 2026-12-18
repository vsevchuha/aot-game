// ================= ДВИЖОК БОЯ =================
// Правила те же, что в симуляторе (проверены на десятках тысяч партий).
// Движок ничего не рисует: только состояние, допустимые действия и журнал.

const BW = 16, BH = 7;
const rnd = n => Math.floor(Math.random() * n);
const dice = n => 1 + rnd(n);
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const LVL = { 'низкий': 1, 'средний': 2, 'высокий': 3 };

// ---------- разбор карточки в игровые свойства ----------
function cardFlags(c) {
  if (c._f) return c._f;
  const b = c.bonus, a = c.abil, f = {};
  f.shifter = /шифтер/.test(b);
  f.pure = c.type === 'титан' && !f.shifter;
  f.human = c.type !== 'титан';
  f.spears = /громовое копьё/.test(b) ? 2 : 0;
  const doc = b.match(/врач \((\S+)\)/); f.doctor = doc ? LVL[doc[1]] : 0;
  const st = b.match(/стратег \((\S+)\)/); f.strat = st ? LVL[st[1]] : 0;
  const arm = a.match(/(Броня|Затвердевание)[^–]*– получает на (\d)/); f.armor = arm ? +arm[2] : 0;
  f.hardNape = /Затвердевание/.test(a);
  f.pierce = /Прокус/.test(a);
  f.steam = /(Пар|Жар) \(пассивно\)/.test(a);
  f.double = /Двойной удар/.test(a); f.doubleTitans = /атаки по титану/.test(a);
  f.explode = /Взрыв/.test(a);
  f.grad = /Град камней/.test(a);
  f.fly = /Полёт/.test(a);
  f.jump = /Прыжки/.test(a);
  f.farSense = /Дальнее чутьё/.test(a);
  f.still = /Неподвижная/.test(a);
  f.royal = /королевская кровь/.test(b);
  f.coordAlways = /Координата – работает всегда/.test(a);
  f.coordCond = /Координата – пока/.test(a);
  f.commander = /Командир титанов/.test(a);
  f.memoryOne = /Память[^;]*одного/.test(a);
  f.memoryAll = /Память[^;]*радиусе 4/.test(a);
  f.flare = /Сигнальная ракета/.test(a);
  f.nose = /Нюх/.test(a);
  f.illusion = /Иллюзия титана/.test(a);
  f.horses = /Лошади/.test(a);
  f.snipe = /Меткий выстрел/.test(a);
  f.woodsman = /Лесник/.test(a);
  f.rider = /Всадник/.test(a);
  f.carrier = /Перевозка/.test(a);
  f.scream = /Крик/.test(a);
  f.respect = /Почтение/.test(a);
  f.fetch = /Бери/.test(a);
  f.bark = /Гав/.test(a);
  f.supply = /Снабжение/.test(a);
  f.hearts = /Посвятите свои сердца/.test(a);
  f.ranged = /Бросок/.test(a) ? { r: 3, dmg: 5, name: 'Бросок' } : /Пушки/.test(a) ? { r: 3, dmg: 4, name: 'Пушки' } : /Шипы/.test(a) ? { r: 2, dmg: 5, name: 'Шипы' } : null;
  return (c._f = f);
}

// ---------- создание боя ----------
// teams: [[id карты, ...], [id, ...]]; map: { zones[y][x], depots:[[x,y]] } или null (всё поле)
function createBattle(teams, map) {
  const B = {
    round: 0, turn: 0, first: rnd(2), actsLeft: 3, units: [], fakes: [], grounds: [], log: [],
    lastDamageRound: null, firstDamageRound: null, over: null, phase: 'place', uidSeq: 1,
    zones: Array.from({ length: BW }, (_, x) => Array.from({ length: BH }, (_, y) => map ? map.zones[y][x] : 0)),
    depots: map ? map.depots.map(([x, y]) => ({ x, y })) : []
  };
  teams.forEach((ids, o) => ids.forEach(id => {
    const c = CARDS.find(k => k.id === id), f = cardFlags(c);
    B.units.push({ uid: B.uidSeq++, id, c, f, o, x: null, y: null, hp: c.hp, gas: 5, spears: f.spears, hadSpears: f.spears > 0,
      once: {}, used: 0, buffStr: 0, buffUntil: -1, spdBoost: 0, boostRound: -1, dir: o === 0 ? 1 : -1, carry: false, screamTo: null });
  }));
  return B;
}

// ---------- вспомогательное ----------
const zoneAt = (B, x, y) => B.zones[x][y];
const alive = B => B.units.filter(u => u.hp > 0 && u.x !== null);
const enemiesOf = (B, o) => alive(B).filter(u => u.o !== o);
const fwd = o => (o === 0 ? 1 : -1);
const ZONE_NAME = ['поле', 'лес', 'поселение'];
function say(B, text, kind) { B.log.push({ r: B.round, text, kind: kind || '' }); }
const nm = u => u.fake ? 'Иллюзия' : u.c.name;

function lineBlocked(B, a, b) {
  const n = cheb(a, b);
  for (let i = 1; i < n; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / n), y = Math.round(a.y + (b.y - a.y) * i / n);
    if (zoneAt(B, x, y) === 1) return true;
  }
  return false;
}
function sees(B, v, t) {
  const dd = cheb(v, t);
  if (dd <= 1) return true;
  if (v.f && v.f.nose && dd <= 2) return true;
  const zt = zoneAt(B, t.x, t.y);
  if (zt === 1) return false;
  if (zt === 2 && dd > 2) return false;
  return !lineBlocked(B, v, t);
}
const teamSees = (B, o, t) => alive(B).some(v => v.o === o && sees(B, v, t));

function speed(B, u) {
  let s = u.c.spd; const zz = zoneAt(B, u.x, u.y);
  if (u.f.fly) return s + (u.spdBoost || 0);
  if (u.c.type === 'боец') { if (zz === 1 && u.gas > 0) s += 1; if (zz === 0) s -= 1; }
  if (u.c.type === 'титан') { if (zz === 0) s += 1; if (zz === 1 && !u.f.jump) s -= 1; }
  if (u.c.type === 'гражданский' && zz === 2) s += 1;
  if (u.f.woodsman && zz === 1) s += 1;
  if (u.f.rider && zz === 0) s += 2;
  s += u.spdBoost || 0;
  return Math.max(0, s);
}
function dodgeOf(B, u) {
  let dg = u.c.dodge; const zz = zoneAt(B, u.x, u.y);
  if (u.c.type === 'боец' && zz === 1 && u.gas > 0) dg += 1;
  if (u.c.type === 'гражданский' && zz === 2) dg += 1;
  return dg;
}
function strOf(B, u) {
  let s = u.c.str + (u.buffUntil >= B.round ? u.buffStr : 0);
  if (u.c.type === 'боец' && zoneAt(B, u.x, u.y) === 2 && u.gas > 0) s += 1;
  return s;
}
// модификаторы зоны для карточки (зелёные/красные +/-)
function zoneMods(B, u) {
  return { spd: speed(B, u) - u.c.spd, dodge: dodgeOf(B, u) - u.c.dodge, str: strOf(B, u) - u.c.str };
}

function dealDamage(B, t, dmg) {
  if (dmg <= 0) return;
  t.hp -= dmg; B.lastDamageRound = B.round; if (B.firstDamageRound === null) B.firstDamageRound = B.round;
  if (t.hp <= 0) {
    t.hp = 0; say(B, `☠ ${nm(t)} погибает`, 'death');
    if (t.carry) { t.carry = false; say(B, 'Копьё, которое нёс Пухоподобный, пропадает'); }
  }
}

// одна атака. Возвращает подробности для анимации кубика
function attack(B, a, t, base, opts = {}) {
  const ev = { type: 'attack', a: a.uid, t: t.uid, base, opts };
  if (t.fake) { B.fakes.splice(B.fakes.indexOf(t), 1); say(B, `${nm(a)} бьёт по Иллюзии — она рассеивается`); ev.fake = true; return ev; }
  if (t.f.respect && a.f.pure && !t.once.respect) { t.once.respect = true; say(B, `${nm(t)}: Почтение — ${nm(a)} не трогает его`); ev.respect = true; return ev; }
  let dmg = base;
  const notes = [];
  if (!opts.ranged && a.buffUntil >= B.round && a.buffStr) { dmg += a.buffStr; notes.push(`+${a.buffStr} от «Посвятите свои сердца»`); }
  if (!opts.ranged && a.c.type === 'боец' && zoneAt(B, a.x, a.y) === 2 && a.gas > 0) { dmg += 1; notes.push('+1 в поселении'); }
  const ignoreArmor = opts.spear || a.f.pierce;
  if (t.f.armor && !ignoreArmor) { dmg = Math.max(0, dmg - t.f.armor); notes.push(`−${t.f.armor} броня`); }
  else if (t.f.armor) notes.push('броня пробита');
  let rollTxt = 'без уворота';
  if (!opts.noDodge) {
    const r = dice(6), dg = dodgeOf(B, t), sur = opts.surprise ? 2 : 0, tot = r + dg - sur;
    ev.roll = r; ev.dodge = dg; ev.sur = sur; ev.total = tot;
    rollTxt = `d6=${r} + юркость ${dg}${sur ? ' − 2 (засада)' : ''} = ${tot}`;
    if (tot >= 8) { ev.res = 'miss'; dmg = 0; } else if (tot >= 5) { ev.res = 'half'; dmg = Math.ceil(dmg / 2); } else ev.res = 'full';
  } else ev.res = 'full';
  if (dmg > 0 && a.c.type === 'боец' && t.c.type === 'титан' && !opts.ranged) {
    const n = dice(6); ev.nape = n;
    if (n === 6) { ev.napeHit = true; if (t.f.pure) { dmg = t.hp; notes.push('удар в затылок — чистый титан убит'); } else if (!t.f.hardNape) { dmg *= 2; notes.push('удар в затылок ×2'); } else notes.push('удар в затылок, но Затвердевание'); }
  }
  ev.dmg = dmg;
  const resTxt = ev.res === 'miss' ? 'уворот' : ev.res === 'half' ? `половина урона → ${dmg}` : `урон ${dmg}`;
  say(B, `${nm(a)} → ${nm(t)}: ${rollTxt} → ${resTxt}${notes.length ? ' (' + notes.join(', ') + ')' : ''}`, 'hit');
  dealDamage(B, t, dmg);
  if (!opts.ranged && t.f.steam && a.f.human && t.hp > 0) { say(B, `${nm(a)} обжигается паром: −1`); dealDamage(B, a, 1); ev.steam = a.uid; }
  return ev;
}

function areaHit(B, src, cx, cy, r1, d1, r2, d2, evs) {
  evs = evs || [];
  for (const t of enemiesOf(B, src.o)) {
    const dd = Math.max(Math.abs(t.x - cx), Math.abs(t.y - cy));
    const dmg = dd <= r1 ? d1 : (r2 && dd <= r2 ? d2 : 0);
    if (!dmg) continue;
    if (t.f.strat) {
      const need = [0, 7, 5, 3][t.f.strat], r = dice(8), ok = r >= need;
      evs.push({ type: 'roll', die: 8, value: r, label: ok ? `${nm(t)}: стратег уходит из-под удара!` : `${nm(t)}: стратег не помог`, sub: `d8 = ${r}, нужно ${need}+`, t: t.uid, dmg: ok ? 0 : dmg });
      if (ok) { say(B, `${nm(t)}: стратег, d8=${r} (нужно ${need}+) — уходит из-под удара`); continue; }
      say(B, `${nm(t)}: стратег, d8=${r} (нужно ${need}+) — не помогло`);
    }
    say(B, `${nm(t)} получает ${dmg}`, 'hit'); dealDamage(B, t, dmg);
    evs.push({ type: 'dmg', t: t.uid, dmg });
  }
}
function coordActive(B, u) {
  if (u.f.coordAlways) return true;
  if (!u.f.coordCond) return false;
  return alive(B).some(o => o !== u && o.f.royal && o.x === u.x && o.y === u.y);
}

// ---------- что может сделать юнит ----------
// возвращает список действий: { key, label, kind, ok, why, mode: 'cell'|'unit'|'none', targets }
function actionsFor(B, u) {
  const L = [], ok = canAct(B, u);
  const vis = [...enemiesOf(B, u.o).filter(t => teamSees(B, u.o, t)), ...B.fakes.filter(f => f.o !== u.o)];
  const sp = speed(B, u);
  // перемещение
  const cells = [];
  if (sp > 0) for (let x = Math.max(0, u.x - sp); x <= Math.min(BW - 1, u.x + sp); x++)
    for (let y = Math.max(0, u.y - sp); y <= Math.min(BH - 1, u.y + sp); y++) if (x !== u.x || y !== u.y) cells.push({ x, y });
  L.push({ key: 'move', label: 'Переместиться', mode: 'cell', targets: cells, ok: ok && cells.length > 0, why: sp === 0 ? 'скорость 0' : '' });
  // атака вплотную
  const melee = u.c.str > 0 ? vis.filter(t => cheb(u, t) <= 1) : [];
  L.push({ key: 'attack', label: 'Атаковать', mode: 'unit', targets: melee, ok: ok && melee.length > 0, why: melee.length ? '' : 'нет врагов рядом' });
  if (u.hadSpears) {
    const sp2 = u.spears > 0 ? vis.filter(t => cheb(u, t) <= 2 && !t.fake) : [];
    L.push({ key: 'spear', label: `Копьё (${u.spears})`, bonus: 'громовое копьё', mode: 'unit', targets: sp2, ok: ok && sp2.length > 0, why: u.spears ? 'нет целей в 2 клетках' : 'копий нет' });
  }
  if (u.f.ranged) {
    const tg = vis.filter(t => cheb(u, t) >= 2 && cheb(u, t) <= u.f.ranged.r);
    L.push({ key: 'ranged', label: u.f.ranged.name, abil: u.f.ranged.name, mode: 'unit', targets: tg, ok: ok && tg.length > 0, why: 'нет целей на дистанции 2–' + u.f.ranged.r });
  }
  if (u.f.doctor) {
    const tg = alive(B).filter(a => a !== u && a.o === u.o && a.f.human && a.x === u.x && a.y === u.y && a.hp < a.c.hp);
    L.push({ key: 'heal', label: 'Лечить', bonus: 'врач', mode: 'unit', targets: tg, ok: ok && tg.length > 0, why: 'нет раненых людей на клетке' });
  }
  if (u.f.explode) L.push({ key: 'explode', label: 'Взрыв', abil: 'Взрыв', mode: 'none', ok: ok && !u.once.explode, used: u.once.explode });
  if (u.f.grad) {
    const tg = vis.filter(t => cheb(u, t) <= 4);
    L.push({ key: 'grad', label: 'Град камней', abil: 'Град камней', mode: 'unit', targets: tg, ok: ok && !u.once.grad && tg.length > 0, used: u.once.grad, why: 'нет целей в 4 клетках' });
  }
  if (u.f.coordAlways || u.f.coordCond || u.f.commander) {
    const act = coordActive(B, u);
    const tg = alive(B).filter(t => t.f.pure && (act || (u.f.commander && t.o === u.o && cheb(u, t) <= 3)));
    L.push({ key: 'coord', label: u.f.commander && !act ? 'Командир титанов' : 'Координата', abil: u.f.commander && !act ? 'Командир титанов' : 'Координата', mode: 'unit', targets: tg, ok: ok && tg.length > 0,
      why: u.f.coordCond && !act ? 'нужна королевская кровь на клетке' : 'нет титанов' });
  }
  if (u.f.memoryOne || u.f.memoryAll || u.f.flare) {
    const name = u.f.flare ? 'Сигнальная ракета' : 'Память';
    L.push({ key: 'intel', label: name, abil: name, mode: 'none', ok: ok && !u.once.intel, used: u.once.intel });
  }
  if (u.f.illusion) {
    const tg = enemiesOf(B, u.o).filter(t => !t.f.pure && cheb(u, t) <= 4);
    L.push({ key: 'illusion', label: 'Иллюзия титана', abil: 'Иллюзия', mode: 'unit', targets: tg, ok: ok && !u.once.ill && tg.length > 0, used: u.once.ill, why: 'нет целей в 4 клетках' });
  }
  if (u.f.horses) {
    const tg = alive(B).filter(a => a !== u && a.o === u.o && a.x === u.x && a.y === u.y && a.c.type === 'боец');
    L.push({ key: 'horses', label: 'Лошади', abil: 'Лошади', mode: 'unit', targets: tg, ok: ok && !u.once.horses && tg.length > 0, used: u.once.horses, why: 'нужен боец на клетке' });
  }
  if (u.f.snipe) {
    const tg = vis.filter(t => cheb(u, t) >= 2 && cheb(u, t) <= 3 && !t.fake);
    L.push({ key: 'snipe', label: 'Меткий выстрел', abil: 'Меткий выстрел', mode: 'unit', targets: tg, ok: ok && !u.once.snipe && tg.length > 0, used: u.once.snipe, why: 'нет целей на дистанции 2–3' });
  }
  if (u.f.scream) {
    const tg = alive(B).filter(t => t.f.pure && t.o === u.o);
    L.push({ key: 'scream', label: 'Крик', abil: 'Крик', mode: 'unit', targets: tg, ok: ok && !u.once.scream && tg.length > 0, used: u.once.scream, why: 'нет своих чистых титанов' });
  }
  if (u.f.bark) L.push({ key: 'bark', label: 'Гав', abil: 'Гав', mode: 'none', ok: !B.over && B.turn === u.o && B.actsLeft > 0 && !u.once.bark, used: u.once.bark });
  if (u.f.hearts) {
    const al = alive(B).filter(a => a.o === u.o && a.c.type === 'боец' && cheb(a, u) <= 1);
    L.push({ key: 'hearts', label: 'Посвятите свои сердца', abil: 'Посвятите свои сердца', mode: 'none', ok: ok && !u.once.hearts && al.length > 0, used: u.once.hearts });
  }
  return L;
}
function canAct(B, u) {
  if (B.over || B.phase !== 'battle' || B.turn !== u.o || B.actsLeft <= 0 || u.hp <= 0) return false;
  if (u.f.pure) return false;              // чистыми титанами напрямую не управляют
  return u.used < 2;
}

// ---------- выполнение действия ----------
// возвращает список событий для анимации (броски кубиков и т. п.)
function doAction(B, u, key, target, extra) {
  const evs = [];
  const spend = () => { B.actsLeft--; u.used++; };
  const sur = u.surprise;
  switch (key) {
    case 'move': {
      if (u.f.royal && alive(B).some(e => e.o !== u.o && e.f.coordCond && e.x === u.x && e.y === u.y)) {
        const r = dice(6), dg = dodgeOf(B, u); evs.push({ type: 'roll', die: 6, value: r, label: 'Вырваться от Прародителя' });
        if (r + dg < 6) { say(B, `${nm(u)} пытается уйти от вражеского Прародителя: d6=${r} + ${dg} < 6 — не выходит`); spend(); break; }
        say(B, `${nm(u)} вырывается от Прародителя: d6=${r} + ${dg}`);
      }
      const startZone = zoneAt(B, u.x, u.y);
      const cargo = u.f.carrier ? alive(B).find(a => a.o === u.o && a.f.human && a.x === u.x && a.y === u.y) : null;
      if (cargo) { cargo.x = target.x; cargo.y = target.y; say(B, `${nm(u)} перевозит ${nm(cargo)}`); }
      if (u.c.type === 'боец' && (startZone === 1 || startZone === 2) && u.gas > 0) u.gas--;
      say(B, `${nm(u)}: ход на (${target.x + 1}, ${target.y + 1})`, 'move');
      u.x = target.x; u.y = target.y;
      if (u.c.type === 'боец' && B.depots.some(q => q.x === u.x && q.y === u.y)) { u.gas = 5; say(B, `${nm(u)} заправляется газом`); }
      if (u.c.type === 'боец' && alive(B).some(a => a.o === u.o && a.f.supply && a.x === u.x && a.y === u.y)) u.gas = 5;
      spend(); break;
    }
    case 'attack': {
      const hits = u.f.double && (!u.f.doubleTitans || target.c.type === 'титан') ? 2 : 1;
      if (hits === 2) say(B, `${nm(u)}: Двойной удар`);
      for (let i = 0; i < hits && target.hp > 0; i++) evs.push(attack(B, u, target, u.c.str, { surprise: sur }));
      spend(); break;
    }
    case 'spear': u.spears--; B.grounds.push({ x: target.x, y: target.y }); say(B, `${nm(u)} бросает громовое копьё (осталось ${u.spears})`);
      evs.push(attack(B, u, target, 6, { spear: true, ranged: true, surprise: sur })); spend(); break;
    case 'ranged': evs.push(attack(B, u, target, u.f.ranged.dmg, { ranged: true, surprise: sur })); spend(); break;
    case 'heal': { const h = Math.min([0, 1, 2, 3][u.f.doctor], target.c.hp - target.hp); target.hp += h; say(B, `${nm(u)} лечит ${nm(target)}: +${h}`, 'heal'); spend(); break; }
    case 'explode': u.once.explode = true; say(B, `💥 ${nm(u)}: Взрыв!`, 'big'); evs.push({ type: 'boom', x: u.x, y: u.y }); areaHit(B, u, u.x, u.y, 1, 8, 2, 4, evs);
      for (let x = u.x - 2; x <= u.x + 2; x++) for (let y = u.y - 2; y <= u.y + 2; y++) if (x >= 0 && x < BW && y >= 0 && y < BH && B.zones[x][y] === 1) B.zones[x][y] = 0;
      spend(); break;
    case 'grad': u.once.grad = true; say(B, `${nm(u)}: Град камней`, 'big'); evs.push({ type: 'boom', x: target.x, y: target.y, small: true }); areaHit(B, u, target.x, target.y, 1, 4, 0, 0, evs); spend(); break;
    case 'coord': controlTitanManual(B, u, target, extra, evs); spend(); break;
    case 'intel': {
      u.once.intel = true;
      const unseen = enemiesOf(B, u.o).filter(t => !teamSees(B, u.o, t));
      say(B, `${nm(u)}: ${u.f.flare ? 'Сигнальная ракета' : 'Память'} — ${unseen.length ? 'враги раскрыты' : 'все враги и так на виду'}`);
      evs.push({ type: 'reveal', list: (u.f.flare ? unseen : u.f.memoryAll ? unseen.filter(t => cheb(u, t) <= 4) : unseen.slice(0, 1)).map(t => t.uid) });
      spend(); break;
    }
    case 'illusion': {
      u.once.ill = true; const fx = Math.max(0, Math.min(BW - 1, target.x - fwd(u.o))), fy = target.y;
      B.fakes.push({ fake: true, uid: B.uidSeq++, o: u.o, x: fx, y: fy, hp: 8, until: B.round + 3, c: { type: 'титан', name: 'Иллюзия', hp: 8, str: 0, dodge: 0, spd: 0, img: '' }, f: { pure: true } });
      say(B, `${nm(u)} создаёт Иллюзию титана перед ${nm(target)}`); spend(); break;
    }
    case 'horses': u.once.horses = true; target.spdBoost = 2; target.boostRound = B.round; say(B, `${nm(u)} даёт лошадь: ${nm(target)} +2 к скорости в этом раунде`); spend(); break;
    case 'snipe': u.once.snipe = true; say(B, `${nm(u)}: Меткий выстрел`); evs.push(attack(B, u, target, u.c.str, { ranged: true, noDodge: true })); spend(); break;
    case 'scream': u.once.scream = true; target.screamTo = { x: u.x, y: u.y }; say(B, `${nm(u)}: Крик — ${nm(target)} идёт к ней`); spend(); break;
    case 'bark': {
      u.once.bark = true; const ts = alive(B).filter(t => t.f.pure && t.o !== u.o && cheb(t, u) <= 2);
      for (const t of ts) t.x = Math.max(0, Math.min(BW - 1, t.x + 2 * (t.o === 0 ? -1 : 1)));
      say(B, `🐶 Гав! Отбегают: ${ts.length ? ts.map(nm).join(', ') : 'никто'}`); B.actsLeft--; break;
    }
    case 'hearts': {
      u.once.hearts = true; const al = alive(B).filter(a => a.o === u.o && a.c.type === 'боец' && cheb(a, u) <= 1);
      for (const a of al) { a.buffStr = 2; a.buffUntil = B.round + 1; }
      say(B, `${nm(u)}: «Посвятите свои сердца!» — +2 к силе: ${al.map(nm).join(', ')}`, 'big'); spend(); break;
    }
  }
  checkEnd(B);
  return evs;
}

// Координата: свой титан идёт к выбранной клетке и бьёт врага рядом; вражеский — только идёт
function controlTitanManual(B, u, t, cell, evs) {
  say(B, `${nm(u)} берёт под контроль ${nm(t)}`);
  if (cell) { t.x = cell.x; t.y = cell.y; }
  if (t.o === u.o) {
    const near = enemiesOf(B, t.o).filter(e => cheb(e, t) <= 1 && !e.fake);
    if (near.length) { const v = near.reduce((b, e) => (e.hp < b.hp ? e : b)); evs.push(attack(B, t, v, t.c.str, { surprise: !sees(B, v, t) })); }
  }
}

// ---------- чистые титаны (ходят сами) ----------
function moveTitan(B, t) {
  if (t.hp <= 0) return [];
  const evs = [];
  if (t.f.still) { // Неподвижная: не ходит, но бьёт соседей по общим правилам
    const near = enemiesOf(B, t.o).filter(e => cheb(e, t) <= 1);
    if (near.length) { const v = near.reduce((b, e) => (e.hp < b.hp ? e : b)); evs.push(attack(B, t, v, t.c.str, { surprise: !sees(B, v, t) })); }
    return evs;
  }
  const sp = speed(B, t), R = t.f.farSense ? 99 : 4;
  const prey = enemiesOf(B, t.o).filter(e => e.f.human);
  let target = null, bestN = 0;
  for (let x = 0; x < BW; x++) for (let y = 0; y < BH; y++) {
    if (cheb(t, { x, y }) > R) continue;
    const n = prey.filter(e => Math.abs(e.x - x) <= 1 && Math.abs(e.y - y) <= 1).length;
    if (n > bestN || (n === bestN && n > 0 && cheb(t, { x, y }) < cheb(t, target))) { bestN = n; target = { x, y }; }
  }
  // Бери: копьё важнее врагов
  let fetchAlly = null;
  if (t.f.fetch && !t.once.fetch) {
    if (t.carry) {
      const al = alive(B).filter(a => a.o === t.o && a.hadSpears && a.spears < 2);
      if (al.length) { fetchAlly = al.reduce((b, a) => (cheb(a, t) < cheb(b, t) ? a : b)); target = { x: fetchAlly.x, y: fetchAlly.y }; }
    } else {
      const g = B.grounds.filter(g => cheb(g, t) <= R);
      if (g.length) target = g.reduce((b, q) => (cheb(q, t) < cheb(b, t) ? q : b));
    }
  }
  let nx = t.x, ny = t.y;
  if (t.screamTo) { target = t.screamTo; if (cheb(t, target) <= sp) t.screamTo = null; }
  if (fetchAlly) {
    for (let i = 0; i < sp && cheb({ x: nx, y: ny }, fetchAlly) > 1; i++) { nx += Math.sign(fetchAlly.x - nx); ny += Math.sign(fetchAlly.y - ny); }
  } else if (target) {
    for (let i = 0; i < sp; i++) { nx += Math.sign(target.x - nx); ny += Math.sign(target.y - ny); }
  } else if (sp > 0) {
    const fwdMove = Math.random() < 0.67;
    const dx = fwdMove ? t.dir : [-1, 0, 1][rnd(3)] * (Math.random() < 0.5 ? -t.dir : 1);
    const dy = rnd(3) - 1;
    for (let i = 0; i < sp; i++) { nx += dx; ny += dy; }
  }
  nx = Math.max(0, Math.min(BW - 1, nx)); ny = Math.max(0, Math.min(BH - 1, ny));
  if (nx !== t.x || ny !== t.y) { say(B, `${nm(t)} идёт на (${nx + 1}, ${ny + 1})`, 'titan'); t.x = nx; t.y = ny; }
  const enemyStart = t.o === 0 ? t.x >= BW - 2 : t.x <= 1, ownStart = t.o === 0 ? t.x <= 1 : t.x >= BW - 2;
  if (enemyStart) t.dir = -fwd(t.o); else if (ownStart) t.dir = fwd(t.o);
  if (t.f.fetch && !t.once.fetch) {
    if (!t.carry) { const gi = B.grounds.findIndex(g => g.x === t.x && g.y === t.y); if (gi >= 0) { B.grounds.splice(gi, 1); t.carry = true; say(B, `🐶 ${nm(t)} подбирает копьё!`); } }
    else if (fetchAlly && cheb(t, fetchAlly) <= 1) { fetchAlly.spears++; t.carry = false; t.once.fetch = true; say(B, `🐶 ${nm(t)} приносит копьё: ${nm(fetchAlly)} +1`); }
  }
  const near = enemiesOf(B, t.o).filter(e => cheb(e, t) <= 1);
  if (near.length) { const v = near.reduce((b, e) => (e.hp < b.hp ? e : b)); evs.push(attack(B, t, v, t.c.str, { surprise: !sees(B, v, t) })); }
  return evs;
}

// ---------- ходы и раунды ----------
function startBattle(B) {
  B.phase = 'battle'; B.round = 1; B.turn = B.first;
  say(B, `Бой начался. Первым ходит ${B.turn === 0 ? 'игрок' : 'бот'}`, 'sys');
  beginTurn(B);
}
function beginTurn(B) {
  const o = B.turn;
  B.actsLeft = 3;
  for (const u of alive(B)) if (u.o === o) { u.used = 0; if (u.f.shifter && u.hp < u.c.hp) { u.hp++; } }
  for (let i = B.fakes.length - 1; i >= 0; i--) if (B.fakes[i].until < B.round) { B.fakes.splice(i, 1); say(B, 'Иллюзия рассеивается'); }
  for (const u of alive(B)) if (u.spdBoost && u.boostRound !== B.round) u.spdBoost = 0;
  // засада: кого не видит ни один враг в начале своего хода
  for (const u of alive(B)) if (u.o === o) u.surprise = !enemiesOf(B, o).some(e => sees(B, e, u));
}
// конец хода: титаны игрока ходят сами, затем ход соперника
function endTurn(B) {
  if (B.over) return [];
  const o = B.turn, evs = [];
  for (const t of alive(B)) if (t.o === o && t.f.pure) { evs.push(...moveTitan(B, t)); if (checkEnd(B)) return evs; }
  if (o !== B.first) {      // оба сходили — новый раунд
    if (B.lastDamageRound !== null && B.round - B.lastDamageRound >= 10) return finishByTimer(B), evs;
    B.round++;
    say(B, `— Раунд ${B.round} —`, 'sys');
  }
  B.turn = 1 - o;            // ходы строго чередуются: 3 действия одного, потом 3 действия другого
  beginTurn(B);
  return evs;
}
function checkEnd(B) {
  if (B.over) return true;
  const a0 = alive(B).some(u => u.o === 0), a1 = alive(B).some(u => u.o === 1);
  if (a0 && a1) return false;
  B.over = { winner: a0 ? 0 : (a1 ? 1 : -1), why: 'уничтожение' };
  say(B, B.over.winner === -1 ? 'Ничья' : `Победа: ${B.over.winner === 0 ? 'игрок' : 'бот'}`, 'sys');
  return true;
}
function finishByTimer(B) {
  const hp = [0, 1].map(o => alive(B).filter(u => u.o === o).reduce((s, u) => s + u.hp, 0));
  B.over = { winner: hp[0] === hp[1] ? -1 : (hp[0] > hp[1] ? 0 : 1), why: `10 раундов без урона (${hp[0]} : ${hp[1]} здоровья)` };
  say(B, 'Таймер: 10 раундов без урона', 'sys');
}

// ---------- бот: выбирает одно лучшее действие ----------
function botChoose(B, o) {
  const expected = (t, base) => Math.min(t.hp, base * 0.7);
  let best = null;
  const push = (u, s, key, target, extra) => { if (!best || s > best.s) best = { s, u, key, target, extra }; };
  for (const u of alive(B)) {
    if (u.o !== o || !canAct(B, u)) continue;
    const A = Object.fromEntries(actionsFor(B, u).map(a => [a.key, a]));
    if (A.attack && A.attack.ok) for (const t of A.attack.targets) {
      const hits = u.f.double && (!u.f.doubleTitans || t.c.type === 'титан') ? 2 : 1;
      const e = expected(t, u.c.str) * hits; push(u, 10 + e * 3 + (e >= t.hp ? 15 : 0), 'attack', t);
    }
    if (A.ranged && A.ranged.ok) for (const t of A.ranged.targets) { const e = expected(t, u.f.ranged.dmg); push(u, 9 + e * 3 + (e >= t.hp ? 15 : 0), 'ranged', t); }
    if (A.spear && A.spear.ok) for (const t of A.spear.targets) { const e = expected(t, 6); push(u, 8 + e * 3 + (e >= t.hp ? 15 : 0) + (t.f.armor ? 4 : 0), 'spear', t); }
    if (A.explode && A.explode.ok) {
      const hit = enemiesOf(B, o).filter(t => cheb(u, t) <= 2);
      if (hit.length >= 2 || hit.some(t => cheb(u, t) <= 1 && t.hp <= 8)) push(u, 25 + hit.length * 6, 'explode');
    }
    if (A.grad && A.grad.ok) for (const t of A.grad.targets) { const n = enemiesOf(B, o).filter(e => cheb(e, t) <= 1).length; if (n >= 2) push(u, 22 + n * 6, 'grad', t); }
    if (A.coord && A.coord.ok) for (const t of A.coord.targets) {
      if (t.o === o) {
        const prey = enemiesOf(B, o).filter(e => (e.f.human || e.f.shifter) && cheb(t, e) <= speed(B, t) + 1);
        if (prey.length) { const g = prey.reduce((b, e) => (cheb(t, e) < cheb(t, b) ? e : b)); let cx = t.x, cy = t.y;
          for (let i = 0; i < speed(B, t) && cheb({ x: cx, y: cy }, g) > 1; i++) { cx += Math.sign(g.x - cx); cy += Math.sign(g.y - cy); }
          push(u, 20 + (t.c.str >= g.hp ? 15 : t.c.str * 2), 'coord', t, { x: cx, y: cy }); }
      } else {
        const threat = alive(B).filter(a => a.o === o && a.f.human && cheb(a, t) <= 2).length;
        if (threat) push(u, 12 + threat * 5, 'coord', t, { x: Math.max(0, Math.min(BW - 1, t.x + (t.o === 0 ? -1 : 1) * Math.max(1, speed(B, t)))), y: t.y });
      }
    }
    if (A.illusion && A.illusion.ok) push(u, 14, 'illusion', A.illusion.targets[0]);
    if (A.snipe && A.snipe.ok) { const t = A.snipe.targets[0]; push(u, 12 + (u.c.str >= t.hp ? 15 : u.c.str * 3), 'snipe', t); }
    if (A.scream && A.scream.ok && enemiesOf(B, o).some(e => e.f.human && cheb(e, u) <= 2)) { const far = A.scream.targets.filter(t => cheb(t, u) > 3); if (far.length) push(u, 13, 'scream', far[0]); }
    if (A.bark && A.bark.ok) { const ts = alive(B).filter(t => t.f.pure && t.o !== o && cheb(t, u) <= 2); if (ts.length) push(u, 12 + ts.length * 4, 'bark'); }
    if (A.hearts && A.hearts.ok) { const n = alive(B).filter(a => a.o === o && a.c.type === 'боец' && cheb(a, u) <= 1).length; if (n >= 2) push(u, 10 + n * 4, 'hearts'); }
    if (A.heal && A.heal.ok) for (const t of A.heal.targets) push(u, 6 + Math.min([0, 1, 2, 3][u.f.doctor], t.c.hp - t.hp) * 3, 'heal', t);
    if (A.horses && A.horses.ok) push(u, 6, 'horses', A.horses.targets[0]);
    // перемещение — к ближайшему врагу на нужную дистанцию
    if (A.move && A.move.ok) {
      const vis = enemiesOf(B, o).filter(t => teamSees(B, o, t));
      const goal = vis.length ? vis.reduce((b, t) => (cheb(u, t) < cheb(u, b) ? t : b)) : null;
      const needGas = u.c.type === 'боец' && u.gas <= 1 && B.depots.length;
      let bc = null;
      for (const p of A.move.targets) {
        let sc = 0;
        if (needGas) sc -= B.depots.reduce((b, q) => Math.min(b, cheb(p, q)), 99) * 3;
        else if (goal) { const want = u.f.ranged ? 2 : (u.spears ? 2 : 1); const dd = cheb(p, goal); sc -= Math.abs(dd - want) * 2 + (u.hp < u.c.hp * 0.35 && u.f.human ? -dd * 3 : 0); }
        else sc += (o === 0 ? p.x : BW - 1 - p.x) * 1.2;
        if (u.c.type === 'боец' && B.zones[p.x][p.y] === 1) sc += 1.5;
        sc += Math.random() * 0.3;
        if (!bc || sc > bc.sc) bc = { sc, p };
      }
      if (bc) push(u, 4 + Math.random(), 'move', bc.p);
    }
  }
  return best;
}

// ---------- расстановка бота ----------
function botPlace(B, o) {
  const cols = o === 0 ? [0, 1] : [BW - 1, BW - 2];
  for (const u of B.units.filter(u => u.o === o && u.x === null)) {
    if (u.f.still) { u.x = 2 + rnd(BW - 4); u.y = rnd(BH); continue; }
    u.x = cols[rnd(2)]; u.y = rnd(BH);
  }
}
