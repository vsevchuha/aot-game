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
    <div class="card g-${c.rar}" data-id="${c.id}">
      <img src="${c.img}" loading="lazy" alt="">
      ${rarBadge(c.rar)}
      <div class="nm">${c.name}</div>
    </div>`).join('');
  grid.querySelectorAll('.card').forEach(el => el.onclick = () => openCard(+el.dataset.id));
}

// ---------- полная карточка ----------
function openCard(id) {
  const c = CARDS.find(x => x.id === id);
  const box = document.getElementById('fcBox');
  const s = Math.min(innerHeight * 0.92 / 400, 1.4);          // масштаб под высоту экрана
  box.style.width = 240 * s + 'px'; box.style.height = 400 * s + 'px';
  // сначала распаковываем портрет, потом показываем карточку — чтобы не было пустой рамки
  const im = new Image(); im.src = c.img;
  (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => {
    box.innerHTML = fullCard(c);
    // вставляем уже распакованную картинку, а не новую копию — Safari не будет декодировать её заново
    const slot = box.querySelector('.por img'); if (slot) slot.replaceWith(im);
    box.firstElementChild.style.setProperty('--s', s);
    attachTips(box, c);
    document.getElementById('detail').classList.add('show');
  });
}
document.getElementById('detail').onclick = e => {
  if (e.target.id === 'detail') e.currentTarget.classList.remove('show');
};

document.getElementById('btnAuction').onclick = () => auOpen();

renderGrid();

// заранее прогреваем шрифты и пергамент, чтобы первая карточка открывалась сразу
if (document.fonts) { document.fonts.load('19px Ruslan'); document.fonts.load('700 16px Corm'); }

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
