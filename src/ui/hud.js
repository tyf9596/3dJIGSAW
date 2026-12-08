import { ChapterDeck } from './chapters.js';

// The 2D layer over the board: top bar, clue caption, Reshuffle, win and lose overlays.
// Sizes follow a 1080-wide design frame through the --s custom property on the stage.

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export class Hud {
  constructor(stage, { onReshuffle }) {
    this.stage = stage;
    this.root = el('div', 'hud');

    const top = el('div', 'topbar');
    // The level chip opens the list of levels: any level can be started from there.
    const left = el('button', 'chip level');
    left.type = 'button';
    left.addEventListener('click', () => this.toggleLevels());
    this.nameEl = el('div', 'lvl-name');
    this.progressEl = el('div', 'progress');
    left.append(this.nameEl, this.progressEl);
    const right = el('div', 'chip moves');
    right.append(el('small', null, 'Moves'));
    this.movesEl = el('div', 'moves-value');
    right.append(this.movesEl);
    top.append(left, right);

    this.clueEl = el('div', 'clue');
    this.reshuffleBtn = el('button', 'btn reshuffle', 'Reshuffle');
    this.reshuffleBtn.type = 'button';
    this.reshuffleBtn.addEventListener('click', () => onReshuffle());
    this.top = top;
    this.root.append(top, this.clueEl, el('div', 'spacer'), this.reshuffleBtn);

    this.win = el('div', 'overlay win');
    this.winStars = el('div', 'stars', '★ ★ ★');
    this.winTitle = el('div', 'banner');
    this.winSub = el('div', 'win-sub');
    this.nextBtn = el('button', 'btn next', 'Next Level');
    this.nextBtn.type = 'button';
    const winHead = el('div', 'win-head');
    winHead.append(this.winStars, this.winTitle, this.winSub);
    this.win.append(winHead, this.nextBtn);

    this.lose = el('div', 'overlay lose');
    const modal = el('div', 'modal');
    this.loseTitle = el('h2');
    this.loseSub = el('p', null, 'Out of moves');
    this.retryBtn = el('button', 'btn retry', 'Try Again');
    this.retryBtn.type = 'button';
    this.closeBtn = el('button', 'btn secondary close', 'Close');
    this.closeBtn.type = 'button';
    modal.append(this.loseTitle, this.loseSub, this.retryBtn, this.closeBtn);
    this.lose.append(modal);

    this.levels = el('div', 'overlay levels');
    this.levelsList = el('div', 'levels-list');
    const panel = el('div', 'levels-panel');
    panel.append(el('div', 'levels-head', 'Levels'), this.levelsList);
    this.levels.append(panel);
    this.levels.addEventListener('click', (e) => {
      if (e.target === this.levels) this.toggleLevels(false);
    });

    stage.append(this.root, this.win, this.lose, this.levels);
  }

  /**
   * Fills the list behind the level chip: items { name, tag, group }, the current one, and what
   * picking one does. A `group` (the level's city) is written above the first item that has it.
   */
  setLevels(items, current, onPick) {
    const rows = [];
    items.forEach((item, i) => {
      if (item.group && (i === 0 || items[i - 1].group !== item.group)) rows.push(el('div', 'levels-group', item.group));
      const b = el('button', i === current ? 'levels-item current' : 'levels-item');
      b.type = 'button';
      b.append(el('span', 'levels-no', String(i + 1)), el('span', 'levels-name', item.name));
      if (item.tag) b.append(el('span', 'levels-tag', item.tag));
      b.addEventListener('click', () => {
        this.toggleLevels(false);
        onPick(i);
      });
      rows.push(b);
    });
    this.levelsList.replaceChildren(...rows);
  }

  toggleLevels(open) {
    // The cube game lists its levels by chapter (setChapters); the flat boards keep the plain list.
    if (this.deck) {
      this.deck.toggle(open);
      return;
    }
    this.levels.classList.toggle('show', open ?? !this.levels.classList.contains('show'));
  }

  /** The levels as chapter cards (ui/chapters.js): chapters from chaptersOf, the level in play, what picking one does. */
  setChapters(chapters, current, onPick) {
    if (!this.deck) this.deck = new ChapterDeck(this.stage);
    this.deck.set(chapters, current, onPick);
  }

  setLevel(name, prompt) {
    this.tipSaved = null;
    this.clueEl.classList.remove('tip');
    this.nameEl.textContent = name;
    this.clueEl.textContent = prompt || '';
    this.clueEl.hidden = !prompt;
  }

  /** A tip in the clue's place at the top, in a brighter colour, until hideTip. */
  showTip(text) {
    if (!this.tipSaved) this.tipSaved = { text: this.clueEl.textContent, hidden: this.clueEl.hidden };
    this.clueEl.textContent = text;
    this.clueEl.hidden = false;
    this.clueEl.classList.remove('tip');
    void this.clueEl.offsetWidth;
    this.clueEl.classList.add('tip');
  }

  hideTip() {
    if (!this.tipSaved) return;
    this.clueEl.classList.remove('tip');
    this.clueEl.textContent = this.tipSaved.text;
    this.clueEl.hidden = this.tipSaved.hidden;
    this.tipSaved = null;
  }

  setProgress(homed, total, unit = 'placed') {
    this.progressEl.textContent = `${homed} / ${total} ${unit}`;
  }

  /** A short note about something the player has just finished. Resolves through onClose. */
  showCard({ title, text, step, image, onClose }) {
    if (!this.card) {
      this.card = el('button', 'card');
      this.card.type = 'button';
      this.cardPic = el('span', 'card-pic');
      this.cardStep = el('span', 'card-step');
      this.cardTitle = el('strong', 'card-title');
      this.cardText = el('span', 'card-text');
      this.cardGo = el('span', 'card-go', 'Continue');
      this.card.append(this.cardPic, this.cardStep, this.cardTitle, this.cardText, this.cardGo);
      this.stage.append(this.card);
    }
    // The picture runs across the top of the card and fades into it; the step sits on it as a tag.
    this.card.classList.toggle('has-pic', !!image);
    this.cardPic.style.backgroundImage = image ? `url("${image}")` : '';
    this.cardStep.textContent = step || '';
    this.cardTitle.textContent = title;
    this.cardText.textContent = text || '';
    this.cardText.hidden = !text;
    this.card.onclick = onClose;
    this.quiet(true);
    this.card.classList.remove('show');
    void this.card.offsetWidth; // restart the entrance animation
    this.card.classList.add('show');
  }

  /** CSS px to keep clear at the bottom for a card that is about to open (an estimate from the design sizes). */
  cardRoom(picture = false) {
    const s = parseFloat(getComputedStyle(this.stage).getPropertyValue('--s')) || 0.36;
    return Math.min(this.stage.clientHeight * 0.56, (picture ? 990 : 700) * s);
  }

  /** CSS px from the bottom of the stage to the top of the card, with a little air. */
  cardHeight() {
    if (!this.card) return 0;
    const stage = this.stage.clientHeight;
    return stage - this.card.offsetTop + stage * 0.02;
  }

  get cardShown() {
    return !!this.card && this.card.classList.contains('show');
  }

  hideCard() {
    if (!this.card || !this.card.classList.contains('show')) return;
    this.card.classList.remove('show');
    this.card.onclick = null;
    this.quiet(false);
  }

  setMoves(moves, maxMoves) {
    this.movesEl.textContent = maxMoves > 0 ? `${moves} / ${maxMoves}` : String(moves);
    this.movesEl.classList.toggle('tight', maxMoves > 0 && maxMoves - moves <= 3);
  }

  showReshuffle(visible) {
    this.reshuffleBtn.style.visibility = visible ? 'visible' : 'hidden';
  }

  /** CSS px the HUD covers at the top and bottom of the stage, so the board can be fitted between. */
  insets(wide = false) {
    const stage = this.stage.getBoundingClientRect();
    const head = (this.clueEl.hidden ? this.top : this.clueEl).getBoundingClientRect();
    const foot = this.reshuffleBtn.getBoundingClientRect();
    const pad = stage.height * 0.012;
    return {
      top: Math.max(0, head.bottom - stage.top + pad),
      bottom: wide ? stage.height * 0.06 : Math.max(0, stage.bottom - foot.top + pad),
      left: stage.width * 0.02,
      right: stage.width * 0.02,
    };
  }

  /** Clears the clue and Reshuffle out of the way (the celebration and the win overlay). */
  quiet(on) {
    this.root.classList.toggle('quiet', on);
  }

  /** The same, while the win overlay is up: the board sits between the banner and Next Level. */
  winInsets(wide = false) {
    const h = this.win.clientHeight;
    const pad = h * 0.015;
    return {
      top: this.winSub.offsetTop + this.winSub.offsetHeight + pad,
      bottom: wide ? h * 0.06 : Math.max(0, h - (this.strip && this.strip.isConnected ? this.strip.offsetTop : this.nextBtn.offsetTop) + pad),
      left: this.win.clientWidth * 0.02,
      right: this.win.clientWidth * 0.02,
    };
  }

  get winShown() {
    return this.win.classList.contains('show');
  }

  /** `strip`: the chapter strip of the result screen (ui/chapters.js resultStrip), shown above the button. */
  showWin({ title, sub, next, onNext, strip = null }) {
    if (this.strip) this.strip.remove();
    this.strip = strip ? strip.node : null;
    if (this.strip) this.win.insertBefore(this.strip, this.nextBtn);
    this.winTitle.textContent = title;
    this.winSub.textContent = sub || '';
    this.nextBtn.textContent = next || 'Next Level';
    this.nextBtn.onclick = onNext;
    this.quiet(true);
    this.win.classList.add('show');
    if (strip) strip.start();
  }

  showLose({ title, onRetry, onClose }) {
    this.loseTitle.textContent = title;
    this.retryBtn.onclick = onRetry;
    this.closeBtn.onclick = onClose;
    this.lose.classList.add('show');
  }

  hideOverlays() {
    this.root.classList.remove('quiet');
    this.win.classList.remove('show');
    this.lose.classList.remove('show');
  }

  dispose() {
    this.root.remove();
    this.win.remove();
    this.lose.remove();
    if (this.card) this.card.remove();
    if (this.deck) this.deck.dispose();
  }
}
