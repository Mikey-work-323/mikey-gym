// 公開網站：讀 content.json，把比賽、學生、證照畫成橫向時間軸，顯示 LINE QR Code。
// 所有文字都用 textContent 放進畫面（不會被當成程式執行），連結和照片路徑都先檢查格式。
// 「新增、修改」只在你電腦上的編輯版才有（編輯工具不會上傳到網路）。

export const state = { data: { fights: [], students: [], certs: [], line: { qr: '', url: '' } } };

const PHOTO = /^assets\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
const VIDEO = /^https:\/\/(youtu\.be\/|(www\.|m\.)?youtube\.com\/)[\w\-?=&/.%]+$/;
const LINE_URL = /^https:\/\/(lin\.ee|line\.me|page\.line\.me)\/[\w\-/?=&.%@~]+$/;
const MONTH = /^\d{4}-\d{2}$/;
export const safePhoto = p => (typeof p === 'string' && PHOTO.test(p) ? p : '');
export const safeVideo = v => (typeof v === 'string' && VIDEO.test(v) ? v : '');
export const safeLine = v => (typeof v === 'string' && LINE_URL.test(v) ? v : '');
const text = v => (typeof v === 'string' ? v : '');
export const monthLabel = d => (MONTH.test(d || '') ? `${d.slice(0, 4)} 年 ${+d.slice(5)} 月` : '');
export const sorted = list => [...(Array.isArray(list) ? list : [])].filter(x => x && MONTH.test(x.date)).sort((a, b) => a.date.localeCompare(b.date));

function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

/** 一個時間點：日期、名稱、結果（或發證單位）、照片、影片連結 */
function itemNode(kind, it, i) {
  const li = el('li', `tl-item ${i % 2 ? 'down' : 'up'}`);
  li.dataset.id = text(it.id);
  const card = el('article', 'tl-card');
  const photo = kind === 'certs' ? '' : safePhoto(it.photo);   // 證照只顯示文字，不放照片
  if (photo) {
    const img = el('img');
    img.src = photo;
    img.alt = `${text(it.title)}${kind === 'certs' ? ' 證照照片' : ' 比賽照片'}`;
    img.loading = 'lazy';
    // 點照片看大圖（證書看得清楚）
    const big = el('a', 'tl-photo');
    big.href = photo;
    big.target = '_blank';
    big.rel = 'noopener';
    big.setAttribute('aria-label', `看大圖：${text(it.title)}`);
    big.append(img);
    card.append(big);
  }
  const body = el('div', 'tl-body');
  const time = el('time', '', monthLabel(it.date));
  time.dateTime = it.date;
  body.append(time, el('h3', '', text(it.title)));
  if (kind === 'certs') {
    if (text(it.issuer)) body.append(el('p', 'issuer', text(it.issuer)));
  } else if (text(it.result)) {
    body.append(el('p', `result ${['win', 'loss'].includes(it.resultType) ? it.resultType : ''}`, text(it.result)));
  }
  const video = kind === 'certs' ? '' : safeVideo(it.video);
  if (video) {
    const a = el('a', 'video', '看比賽影片');
    a.href = video;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(el('span', 'sr', '（在 YouTube 開啟）'));
    body.append(a);
  }
  card.append(body);
  const dot = el('span', `tl-dot ${['win', 'loss'].includes(it.resultType) ? it.resultType : ''}`);
  dot.setAttribute('aria-hidden', 'true');
  li.append(card, el('span', 'tl-stem'), dot);
  return li;
}

function fitHeight(ol) {
  const h = Math.max(0, ...[...ol.querySelectorAll('.tl-card')].map(c => c.offsetHeight));
  ol.style.setProperty('--tl-h', `${Math.max(200, h * 2 + 96)}px`);
  // 放得下就不用提示左右滑動
  const box = ol.parentElement, hint = box?.closest('section')?.querySelector('.swipe-hint');
  if (hint) hint.hidden = box.scrollWidth <= box.clientWidth + 2;
}
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => document.querySelectorAll('.tl-track').forEach(fitHeight), 150); });

/** 畫一條時間軸（編輯版會在這之後替每張卡片加上修改、刪除按鈕） */
export function renderList(kind) {
  const box = document.querySelector(`[data-list="${kind}"]`);
  if (!box) return;
  const list = sorted(state.data[kind]);
  const ol = el('ol', 'tl-track');
  list.forEach((it, i) => ol.append(itemNode(kind, it, i)));
  box.replaceChildren(ol);
  const section = box.closest('section');
  // 證照區沒有資料就不顯示（編輯版會照樣顯示，才能新增）
  if (section && kind === 'certs') section.hidden = !list.length && !document.body.classList.contains('editing');
  // 依最高的卡片決定時間軸高度（上下各放一張），再捲到最新的一場
  requestAnimationFrame(() => { fitHeight(ol); box.scrollLeft = box.scrollWidth; });
  document.querySelectorAll(`[data-count="${kind}"]`).forEach(n => { n.textContent = String(list.length); });
}

export function renderLine() {
  const box = document.querySelector('[data-line]');
  if (!box) return;
  const qr = safePhoto(state.data.line?.qr), url = safeLine(state.data.line?.url);
  const img = box.querySelector('.line-qr'), a = box.querySelector('.line-btn');
  img.hidden = !qr;
  if (qr) img.src = qr; else img.removeAttribute('src');
  a.hidden = !url;
  if (url) a.href = url; else a.removeAttribute('href');
  box.hidden = !qr && !url && !document.body.classList.contains('editing');
}

export function renderAll() {
  ['fights', 'students', 'certs'].forEach(renderList);
  renderLine();
}

// 導覽列：往下捲之後加底色；看到哪一區，那一項就亮起來
const bar = document.querySelector('.topbar');
const onScroll = () => bar.classList.toggle('solid', window.scrollY > 40);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
const links = [...document.querySelectorAll('.topbar nav a')];
if ('IntersectionObserver' in window) {
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) for (const a of links) a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id);
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean).forEach(s => seen.observe(s));
}

async function start() {
  try {
    const res = await fetch('content.json', { cache: 'no-cache' });
    if (res.ok) {
      const d = await res.json();
      state.data = { fights: d.fights || [], students: d.students || [], certs: d.certs || [], line: d.line || { qr: '', url: '' } };
    }
  } catch { /* 讀不到資料就顯示空的時間軸 */ }
  renderAll();
  // 只有在你電腦上用「開啟編輯版」打開時，才會載入編輯工具
  if (location.hostname === '127.0.0.1' && location.port === '8796') {
    try {
      const ping = await fetch('/__edit/ping', { cache: 'no-store' });
      if (ping.ok && (await ping.json()).edit === true) await import('/__edit/editor.js');
    } catch { /* 不是編輯版 */ }
  }
}
start();
