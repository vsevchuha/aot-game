// ---------- переключение экранов ----------
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));

// ---------- галерея ----------
const TYPES = ['боец', 'титан', 'гражданский'];
const RARS = ['Л', 'Э', 'Р', 'О'];
const RAR_ORDER = { 'Л': 0, 'Э': 1, 'Р': 2, 'О': 3 };
const filter = { type: null, rar: null };

function rarBadge(r) {
  return `<span class="rar" style="background:var(--${r})">${r}</span>`;
}

function makeFilters(boxId, values, key, label) {
  const box = document.getElementById(boxId);
  box.innerHTML = values.map(v => `<button data-v="${v}">${label(v)}</button>`).join('');
  box.querySelectorAll('button').forEach(b => b.onclick = () => {
    filter[key] = filter[key] === b.dataset.v ? null : b.dataset.v;   // повторное нажатие снимает фильтр
    box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === filter[key]));
    renderGrid();
  });
}
makeFilters('fType', TYPES, 'type', t => ({ 'боец': 'Бойцы', 'титан': 'Титаны', 'гражданский': 'Гражданские' })[t]);
makeFilters('fRar', RARS, 'rar', r => r);

function renderGrid() {
  const list = CARDS
    .filter(c => (!filter.type || c.type === filter.type) && (!filter.rar || c.rar === filter.rar))
    .sort((a, b) => RAR_ORDER[a.rar] - RAR_ORDER[b.rar] || a.name.localeCompare(b.name, 'ru'));
  document.getElementById('count').textContent = list.length + ' карт';
  const grid = document.getElementById('grid');
  grid.innerHTML = list.map(c => `
    <div class="card" data-id="${c.id}">
      <img src="${c.img}" loading="lazy" alt="">
      ${rarBadge(c.rar)}
      <div class="nm">${c.name}</div>
    </div>`).join('');
  grid.querySelectorAll('.card').forEach(el => el.onclick = () => openCard(+el.dataset.id));
}

// ---------- подробная карточка ----------
function abilitiesHtml(text) {
  if (!text || text === '-') return '<p>нет</p>';
  // способности разделены «;», название — до тире
  return text.split(/;\s*/).map(a => {
    const m = a.match(/^(.+?)\s+[–-]\s+(.+)$/);
    return m ? `<p><b>${m[1]}</b> — ${m[2]}</p>` : `<p>${a}</p>`;
  }).join('');
}

function openCard(id) {
  const c = CARDS.find(x => x.id === id);
  document.getElementById('dImg').src = c.img;
  document.getElementById('dRar').outerHTML = `<span id="dRar" class="rar" style="background:var(--${c.rar})">${c.rar}</span>`;
  document.getElementById('dName').textContent = c.name;
  document.getElementById('dType').textContent = c.type[0].toUpperCase() + c.type.slice(1);
  document.getElementById('dStats').innerHTML = [
    ['Здоровье', c.hp], ['Сила', c.str], ['Юркость', c.dodge], ['Скорость', c.spd]
  ].map(([n, v]) => `<div class="stat"><b>${v}</b><span>${n}</span></div>`).join('');
  document.getElementById('dBonus').innerHTML =
    `<h3>Бонусы</h3><p>${c.bonus && c.bonus !== '-' ? c.bonus : 'нет'}</p>`;
  document.getElementById('dAbil').innerHTML = `<h3>Способности</h3>${abilitiesHtml(c.abil)}`;
  document.getElementById('detail').classList.add('show');
}
document.getElementById('dClose').onclick = () => document.getElementById('detail').classList.remove('show');
document.getElementById('detail').onclick = e => {
  if (e.target.id === 'detail') e.currentTarget.classList.remove('show');
};

renderGrid();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
