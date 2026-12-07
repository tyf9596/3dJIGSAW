// 2D particles drawn over the 3D view: lock sparkles and win confetti.
const TAU = Math.PI * 2;
const SPARK_COLORS = ['#ffffff', '#fff3b0', '#ffd84d', '#ffc93c', '#ffe9a0'];
const CONFETTI_COLORS = ['#ff6b57', '#ffc93c', '#3fc46b', '#4fb6e8', '#b594ff', '#ff86ad', '#ffffff'];

export class Fx {
  constructor(stage) {
    this.stage = stage;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fx';
    stage.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.confettiLeft = 0;
    this.spawnDebt = 0;
    this.w = 0;
    this.h = 0;
    this.unit = 1;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(stage);
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.stage.clientWidth;
    this.h = this.stage.clientHeight;
    this.unit = Math.max(0.6, Math.min(this.w, this.h) / 400);
    this.canvas.width = Math.max(1, Math.round(this.w * dpr));
    this.canvas.height = Math.max(1, Math.round(this.h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** A burst of stars at a point (px inside the stage). */
  sparkle(x, y, amount = 16) {
    const u = this.unit;
    for (let i = 0; i < amount; i++) {
      const a = (i / amount) * TAU + Math.random() * 0.5;
      const speed = (70 + Math.random() * 170) * u;
      this.particles.push({
        kind: 'star', x, y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60 * u,
        g: 260 * u, drag: 2.2,
        size: (3.5 + Math.random() * 5.5) * u,
        rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 10,
        life: 0, ttl: 0.5 + Math.random() * 0.45,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
      });
    }
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, g: 0, drag: 0, size: 12 * u, rot: 0, spin: 0, life: 0, ttl: 0.45, color: '#fff3b0' });
  }

  /** Confetti rains from the top of the screen for a while. */
  confetti(seconds = 2.4) {
    this.confettiLeft = seconds;
  }

  clear() {
    this.particles.length = 0;
    this.confettiLeft = 0;
  }

  update(dt) {
    const ctx = this.ctx;
    const u = this.unit;
    if (this.confettiLeft > 0) {
      this.confettiLeft -= dt;
      this.spawnDebt += dt * 70;
      while (this.spawnDebt >= 1) {
        this.spawnDebt -= 1;
        this.particles.push({
          kind: 'paper', x: Math.random() * this.w, y: -20 * u,
          vx: (Math.random() - 0.5) * 120 * u, vy: (120 + Math.random() * 220) * u,
          g: 160 * u, drag: 0.6,
          size: (5 + Math.random() * 6) * u,
          rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 12,
          life: 0, ttl: 3.2 + Math.random(), sway: Math.random() * TAU,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        });
      }
    }
    if (!this.particles.length && !this._dirty) return;
    ctx.clearRect(0, 0, this.w, this.h);
    this._dirty = this.particles.length > 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.ttl || p.y > this.h + 40) {
        this.particles.splice(i, 1);
        continue;
      }
      const k = p.life / p.ttl;
      p.vy += p.g * dt;
      p.vx *= Math.max(0, 1 - p.drag * dt);
      if (p.kind !== 'paper') p.vy *= Math.max(0, 1 - p.drag * 0.4 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'ring') {
        ctx.globalAlpha = (1 - k) * 0.8;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * u * (1 - k) + 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.size + k * 46 * u, 0, TAU);
        ctx.stroke();
      } else if (p.kind === 'star') {
        ctx.rotate(p.rot);
        ctx.globalAlpha = 1 - k * k;
        ctx.fillStyle = p.color;
        const r = p.size * (1 - k * 0.5);
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const rr = j % 2 ? r * 0.42 : r;
          const a = (j / 8) * TAU;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        p.x += Math.sin(p.life * 3 + p.sway) * 30 * u * dt;
        ctx.rotate(p.rot);
        ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
        ctx.fillStyle = p.color;
        const flip = Math.cos(p.life * 7 + p.sway);
        ctx.fillRect(-p.size / 2, (-p.size * 0.6 * flip) / 2, p.size, p.size * 0.6 * flip || 1);
      }
      ctx.restore();
    }
  }

  dispose() {
    this.observer.disconnect();
    this.canvas.remove();
  }
}
