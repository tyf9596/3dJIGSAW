// The opening comic: the story of the game told in two comic pages before level 1, the first time
// the game is played (the user, 2026-12-08: a 2D comic instead of 3D characters). Each page holds
// three panels of different sizes cut at angles; a tap brings in the next panel with its words, and
// a tap after a page's last panel turns the page. Skip ends it at any time. The pages, pictures and
// words are data: levels/comic.json (packed with the game by tools/pack.py).

const SVG = 'http://www.w3.org/2000/svg';
const H = 177.8; // page height in page units, for a width of 100 (9:16)
const SEEN = 'jigsaw3d.comicSeen';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function svg(tag, attrs, parent) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

/** Whether the comic has been seen through (or skipped) on this device. */
export function comicSeen() {
  try {
    return localStorage.getItem(SEEN) === '1';
  } catch (e) {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN, '1');
  } catch (e) {
    /* private window: shown again next time */
  }
}

/** Loads the comic's data and pictures; null when there is none. */
export async function loadComic(url = './levels/comic.json') {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const comic = await res.json();
    // Fetch every picture now (a short wait at most), so no panel ever opens empty.
    await Promise.all(comic.pages.flat().map((p) => new Promise((done) => {
      const img = new Image();
      img.onload = img.onerror = done;
      img.src = p.img;
    })));
    return comic;
  } catch (e) {
    return null;
  }
}

/** One comic page: every panel drawn in SVG (shadow, picture clipped to its outline, ink edge), all hidden. */
function buildPage(comic, panels, index) {
  const page = el('div', 'comic-page');
  const art = svg('svg', { viewBox: `0 0 100 ${H}`, preserveAspectRatio: 'none' });
  page.appendChild(art);
  const defs = svg('defs', {}, art);
  const { w: iw, h: ih } = comic.image;
  const cells = panels.map((p, n) => {
    const id = `comic-clip-${index}-${n}`;
    const outline = p.pts.map((q) => q.join(',')).join(' ');
    svg('polygon', { points: outline }, svg('clipPath', { id }, defs));
    const xs = p.pts.map((q) => q[0]);
    const ys = p.pts.map((q) => q[1]);
    const bx = Math.min(...xs);
    const by = Math.min(...ys);
    const bw = Math.max(...xs) - bx;
    const bh = Math.max(...ys) - by;
    // The picture covers the panel's box, kept round (fx, fy) and never short of its edges.
    const s = Math.max(bw / iw, bh / ih) * (p.zoom || 1);
    const dw = iw * s;
    const dh = ih * s;
    const ix = Math.min(bx, Math.max(bx + bw - dw, bx + bw / 2 - dw * p.fx));
    const iy = Math.min(by, Math.max(by + bh - dh, by + bh / 2 - dh * p.fy));
    const g = svg('g', { class: 'comic-cell' }, art);
    svg('polygon', { points: p.pts.map((q) => `${q[0] + 1.3},${q[1] + 1.5}`).join(' '), fill: 'rgba(59,35,64,0.85)' }, g);
    const inner = svg('g', { 'clip-path': `url(#${id})` }, g);
    svg('rect', { x: bx, y: by, width: bw, height: bh, fill: '#e9dcc4' }, inner);
    svg('image', { href: p.img, x: ix, y: iy, width: dw, height: dh, preserveAspectRatio: 'none' }, inner);
    svg('polygon', { points: outline, fill: 'none', stroke: '#3b2340', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, g);
    const words = (p.say || []).map((w) => {
      let node;
      if (w.cap) {
        node = el('div', 'comic-cap', w.cap);
        node.style.setProperty('--r', `${w.r || 0}deg`);
      } else if (w.sfx) {
        node = el('div', 'comic-sfx', w.sfx);
      } else {
        node = el('div', `comic-say ${w.tail || 'dl'}${w.witch ? ' witch' : ''}${w.small ? ' small' : ''}`, w.text);
      }
      node.style.left = `${w.x}cqw`;
      node.style.top = `${w.y}cqw`;
      if (w.w) node.style.maxWidth = `${w.w}cqw`;
      page.appendChild(node);
      return node;
    });
    return { g, words };
  });
  return { page, cells };
}

/**
 * Plays the comic over `stage` and resolves once it is read through or skipped; marks it seen.
 * Resolves at once when there is no comic to play.
 */
export async function playComic(stage, comic) {
  if (!comic || !comic.pages || !comic.pages.length) return;
  const root = el('div', 'comic');
  const sheet = el('div', 'comic-sheet');
  const pager = el('div', 'comic-pager');
  const skip = el('button', 'comic-skip', 'Skip');
  skip.type = 'button';
  const hint = el('div', 'comic-hint', 'Tap to continue');
  const go = el('button', 'comic-go', comic.done || 'Start');
  go.type = 'button';
  go.hidden = true;
  sheet.append(pager, skip, hint, go);
  root.append(sheet);
  // The comic takes its own taps and drags: the cube under it must not turn with them.
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel', 'click']) {
    root.addEventListener(type, (e) => e.stopPropagation());
  }
  stage.append(root);

  const pages = comic.pages;
  const total = pages.reduce((n, p) => n + p.length, 0);
  const pips = Array.from({ length: total }, () => pager.appendChild(el('i')));
  let pageAt = -1;
  let cellAt = -1;
  let current = null;
  const timers = [];

  const showCell = (n) => {
    const cell = current.cells[n];
    cell.g.classList.add('in');
    cell.words.forEach((node, i) => timers.push(setTimeout(() => node.classList.add('in'), 380 + i * 450)));
    cellAt = n;
    const step = pages.slice(0, pageAt).reduce((k, p) => k + p.length, 0) + n;
    pips.forEach((pip, i) => { pip.className = i === step ? 'on' : i < step ? 'past' : ''; });
    const last = step === total - 1;
    hint.hidden = last;
    go.hidden = !last;
  };
  const openPage = (i) => {
    if (current) {
      const old = current.page;
      old.classList.add('leave');
      timers.push(setTimeout(() => old.remove(), 450));
    }
    pageAt = i;
    current = buildPage(comic, pages[i], i);
    sheet.insertBefore(current.page, pager);
    showCell(0);
  };
  const next = () => {
    if (cellAt < pages[pageAt].length - 1) showCell(cellAt + 1);
    else if (pageAt < pages.length - 1) openPage(pageAt + 1);
  };

  await new Promise((resolve) => {
    let lastTap = 0;
    sheet.addEventListener('click', (e) => {
      if (e.target.closest('.comic-skip, .comic-go')) return;
      const now = performance.now();
      if (now - lastTap < 300) return;
      lastTap = now;
      next();
    });
    skip.addEventListener('click', resolve);
    go.addEventListener('click', resolve);
    openPage(0);
  });
  markSeen();
  root.classList.add('leave');
  await new Promise((done) => setTimeout(done, 420));
  timers.forEach(clearTimeout);
  root.remove();
}
