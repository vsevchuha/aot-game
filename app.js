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
let cardFrom = null;   // слот, из которого открыли карточку — в него она и «улетит» при закрытии
let openFrom = null;
function openCard(id, fromEl) {
  openFrom = fromEl || null;
  cardFrom = fromEl || null;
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
    // «влёт» карточки из слота команды, если открыли из аукциона
    if (fromEl) {
      const f = fromEl.getBoundingClientRect(), t = box.getBoundingClientRect();
      const sc = f.height / t.height, dx = f.left + f.width / 2 - (t.left + t.width / 2), dy = f.top + f.height / 2 - (t.top + t.height / 2);
      box.animate([{ transform: `translate(${dx}px,${dy}px) scale(${sc})`, opacity: .3 }, { transform: 'none', opacity: 1 }],
        { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
      document.getElementById('detail').animate([{ backgroundColor: 'rgba(0,0,0,0)' }, { backgroundColor: 'rgba(0,0,0,.75)' }], { duration: 450 });
    }
  });
}
let closing = false;
function closeCard() {
  const ov = document.getElementById('detail'), box = document.getElementById('fcBox');
  if (closing || !ov.classList.contains('show')) return;
  closing = true;
  const done = () => { ov.classList.remove('show'); closing = false; };
  let frames = [{ transform: 'none', opacity: 1 }, { transform: 'scale(.85)', opacity: 0 }];
  if (cardFrom && document.body.contains(cardFrom)) {       // обратно в свой слот
    const f = cardFrom.getBoundingClientRect(), t = box.getBoundingClientRect();
    const sc = f.height / t.height, dx = f.left + f.width / 2 - (t.left + t.width / 2), dy = f.top + f.height / 2 - (t.top + t.height / 2);
    frames = [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(${sc})`, opacity: .3 }];
  }
  box.animate(frames, { duration: 380, easing: 'cubic-bezier(.4,0,.6,1)' });
  ov.animate([{ backgroundColor: 'rgba(0,0,0,.75)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 380 }).onfinish = done;
}
document.getElementById('detail').onclick = e => { if (e.target.id === 'detail') closeCard(); };

document.getElementById('btnAuction').onclick = () => auOpen();
document.getElementById('btnSandbox').onclick = () => sbOpen();

// iOS иногда «застревает» в старой ширине после поворота или возврата в приложение — заставляем пересчитать
// реальная высота экрана: iOS иногда считает её неправильно (на полосу статуса меньше), поэтому меряем сами
function measure() {
  const h = Math.max(innerHeight, document.documentElement.clientHeight, window.visualViewport ? visualViewport.height : 0);
  document.documentElement.style.setProperty('--app-h', h + 'px');
}
[0, 100, 400, 1000].forEach(t => setTimeout(measure, t));
addEventListener('resize', measure);
if (window.visualViewport) visualViewport.addEventListener('resize', measure);
function relayout() {
  measure();
  window.scrollTo(0, 0);
  document.body.style.width = innerWidth + 'px'; requestAnimationFrame(() => { document.body.style.width = ''; });
  if (typeof AU !== 'undefined' && AU && document.getElementById('auction').classList.contains('active')) auRender();
}
addEventListener('orientationchange', () => setTimeout(relayout, 300));
addEventListener('pageshow', relayout);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(relayout, 100); });

renderGrid();

// заранее прогреваем шрифты и пергамент, чтобы первая карточка открывалась сразу
if (document.fonts) { document.fonts.load('19px Ruslan'); document.fonts.load('700 16px Corm'); }

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
