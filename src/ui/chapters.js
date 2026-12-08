// Chapters: each city of the game is a chapter (New York, Japan, Paris, London, in the order of
// levels/index.json). They are shown as cards swiped sideways, in two places:
//   - the deck behind the level chip, where any level can be started;
//   - a strip on the result screen, which shows where the player stands and what opens next.
// Progress is the game's own order: every level before the one in play counts as finished.

/** What a chapter's card shows when its city has nothing of its own: a picture and a colour. */
const LOOK = {
  newyork: { cover: 'assets/cards/ny-empire.jpg', tint: '#f2a93b' },
  japan: { cover: 'assets/cards/tk-fuji.jpg', tint: '#e8607a' },
  paris: { cover: 'assets/cards/eiffel.jpg', tint: '#5b7fd6' },
  london: { cover: 'assets/cards/ldn-towerbridge.jpg', tint: '#d64b4b' },
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * The chapters of the game and where the player stands in them.
 * levels: the game's level list (each with .name and .city); cities: by id, { name };
 * current: the level in play; won: whether it has just been finished.
 */
export function chaptersOf(levels, cities, current, won) {
  const order = [];
  const byId = new Map();
  levels.forEach((level, index) => {
    const id = level.city || '';
    if (!byId.has(id)) {
      const look = LOOK[id] || {};
      const chapter = { id, no: order.length + 1, name: (cities[id] && cities[id].name) || level.name, cover: look.cover || '', tint: look.tint || '#8d74b8', levels: [] };
      byId.set(id, chapter);
      order.push(chapter);
    }
    const state = index < current || (index === current && won) ? 'done' : index === current ? 'current' : 'todo';
    byId.get(id).levels.push({ index, name: level.name, state });
  });
  order.forEach((chapter, n) => {
    chapter.done = chapter.levels.filter((l) => l.state === 'done').length;
    chapter.total = chapter.levels.length;
    const before = n === 0 || order[n - 1].levels.every((l) => l.state === 'done');
    chapter.state = chapter.done === chapter.total ? 'done' : before ? 'open' : 'locked';
    chapter.blurb = chapter.total === 1 ? chapter.levels[0].name : chapter.total === 2 ? chapter.levels.map((l) => l.name).join(' · ') : `${chapter.total} levels`;
  });
  return order;
}

/** The index of the chapter that holds level `index`. */
export function chapterAt(chapters, index) {
  return Math.max(0, chapters.findIndex((c) => c.levels.some((l) => l.index === index)));
}

function cover(chapter) {
  const pic = el('div', 'chap-cover');
  pic.style.setProperty('--tint', chapter.tint);
  if (chapter.cover) {
    // A picture still being made is simply not there: the colour shows instead.
    const probe = new Image();
    probe.onload = () => { pic.style.backgroundImage = `url("${chapter.cover}")`; };
    probe.src = chapter.cover;
  }
  pic.append(el('span', 'chap-no', `Chapter ${chapter.no}`));
  if (chapter.state === 'locked') pic.append(el('span', 'chap-lock'));
  if (chapter.state === 'done') pic.append(el('span', 'chap-stamp', 'Mended'));
  return pic;
}

/** Dots for the levels of a chapter: filled when finished, ringed for the one in play. */
function dots(chapter) {
  const row = el('div', 'chap-dots');
  for (const level of chapter.levels) row.append(el('span', `chap-dot ${level.state}`));
  return row;
}

/** A card of the full deck: cover, name, and every level of the chapter as a button. */
function bigCard(chapter, current, onPick) {
  const card = el('section', `chap-card ${chapter.state}`);
  const body = el('div', 'chap-body');
  const head = el('div', 'chap-head');
  head.append(el('div', 'chap-name', chapter.name), el('div', 'chap-count', `${chapter.done} / ${chapter.total}`));
  body.append(head, dots(chapter));
  const list = el('div', 'chap-levels');
  for (const level of chapter.levels) {
    const b = el('button', `chap-level ${level.state}${level.index === current ? ' here' : ''}`);
    b.type = 'button';
    b.append(el('span', 'chap-level-no', String(level.index + 1)), el('span', 'chap-level-name', level.name));
    b.addEventListener('click', () => onPick(level.index));
    list.append(b);
  }
  body.append(list);
  if (chapter.state === 'locked') body.append(el('div', 'chap-hint', 'Mend the city before to open it'));
  card.append(cover(chapter), body);
  return card;
}

/** A card of the result screen's strip: cover, name and dots. */
function smallCard(chapter) {
  const card = el('section', `chap-card small ${chapter.state}`);
  const body = el('div', 'chap-body');
  const head = el('div', 'chap-head');
  head.append(el('div', 'chap-name', chapter.name), el('div', 'chap-count', `${chapter.done} / ${chapter.total}`));
  body.append(head, dots(chapter));
  card.append(cover(chapter), body);
  return card;
}

/** A row of cards that snaps one card to the middle, with arrows and dots under it. */
function scroller(cards, start, className) {
  const wrap = el('div', `chap-deck ${className}`);
  const track = el('div', 'chap-track');
  track.append(...cards);
  // The track takes its own swipes: the city or the cube under it must not move with them.
  for (const type of ['pointerdown', 'touchstart', 'wheel']) track.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  const nav = el('div', 'chap-nav');
  const prev = el('button', 'chap-arrow prev');
  const next = el('button', 'chap-arrow next');
  prev.type = next.type = 'button';
  prev.setAttribute('aria-label', 'Previous chapter');
  next.setAttribute('aria-label', 'Next chapter');
  const pager = el('div', 'chap-pager');
  const pips = cards.map(() => pager.appendChild(el('span', 'chap-pip')));
  nav.append(prev, pager, next);
  wrap.append(track, nav);

  let at = start;
  const go = (i, smooth = true) => {
    at = Math.max(0, Math.min(cards.length - 1, i));
    const card = cards[at];
    track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
    mark(at);
  };
  const mark = (i) => pips.forEach((p, n) => p.classList.toggle('on', n === i));
  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  track.addEventListener('scroll', () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    cards.forEach((c, n) => {
      if (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - mid)) best = n;
    });
    at = best;
    mark(best);
  }, { passive: true });
  wrap.tabIndex = -1;
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(at - 1);
    if (e.key === 'ArrowRight') go(at + 1);
  });
  mark(at);
  return { wrap, go };
}

/** The deck behind the level chip. */
export class ChapterDeck {
  constructor(stage) {
    this.root = el('div', 'overlay chapters');
    this.panel = el('div', 'chap-panel');
    const close = el('button', 'chap-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.toggle(false));
    const top = el('div', 'chap-top');
    top.append(el('div', 'chap-title', 'Chapters'), close);
    this.slot = el('div', 'chap-slot');
    this.panel.append(top, this.slot);
    this.root.append(this.panel);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.toggle(false);
    });
    stage.append(this.root);
    this.args = null;
  }

  /** chapters from chaptersOf; current: the level in play; onPick(levelIndex). */
  set(chapters, current, onPick) {
    this.args = { chapters, current, onPick };
    if (this.shown) this.render();
  }

  render() {
    const { chapters, current, onPick } = this.args;
    const pick = (i) => {
      this.toggle(false);
      onPick(i);
    };
    const { wrap, go } = scroller(chapters.map((c) => bigCard(c, current, pick)), chapterAt(chapters, current), 'big');
    this.slot.replaceChildren(wrap);
    requestAnimationFrame(() => go(chapterAt(chapters, current), false));
  }

  get shown() {
    return this.root.classList.contains('show');
  }

  toggle(open = !this.shown) {
    if (open && this.args) this.render();
    this.root.classList.toggle('show', open);
  }

  dispose() {
    this.root.remove();
  }
}

/**
 * The strip on the result screen: the chapter of the level just won in the middle, its dots
 * filled. When that win closed the chapter, the card is stamped and the strip slides on to the
 * next chapter, whose lock opens.
 */
export function resultStrip(chapters, current) {
  const at = chapterAt(chapters, current);
  const chapter = chapters[at];
  const closed = chapter.state === 'done' && at + 1 < chapters.length;
  const cards = chapters.map((c, n) => {
    const card = smallCard(c);
    // The next chapter opens as the player watches: shown locked first, the lock then lifts.
    if (closed && n === at + 1) {
      card.classList.replace('open', 'locked');
      card.querySelector('.chap-cover').append(el('span', 'chap-lock'));
    }
    return card;
  });
  const { wrap, go } = scroller(cards, at, 'small');
  const left = chapter.total - chapter.done;
  const nextName = chapters[at + 1] ? chapters[at + 1].name : '';
  const line = el('div', 'chap-line',
    closed ? `${chapter.name} ${/ & | and /.test(chapter.name) ? 'are' : 'is'} mended! ${nextName} ${/ & | and /.test(nextName) ? 'are' : 'is'} open.`
      : left > 0 && nextName ? `${left} more ${left === 1 ? 'level' : 'levels'} to open ${nextName}`
        : left > 0 ? `${left} more ${left === 1 ? 'level' : 'levels'} to go` : 'Every city is mended!');
  wrap.prepend(line);
  const start = () => {
    go(at, false);
    if (closed) {
      setTimeout(() => go(at + 1), 900);
      setTimeout(() => cards[at + 1].classList.replace('locked', 'open'), 1500);
    }
  };
  return { node: wrap, start };
}
