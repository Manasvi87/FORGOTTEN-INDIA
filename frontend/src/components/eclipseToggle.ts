// Eclipse toggle adapted to Forgotten India's Deep Plum (#4A1D3F), Antique Brass (#B8893B),
// Saffron (#D46B1E), and Warm Paper (#FAF7F2) palette.
// Base astronomy & physics adapted from https://zerowing.in/toggles/ (Eclipse component).

class ToggleBase extends HTMLElement {
  static W = 360;
  static H = 220;
  static observedAttributes = ['checked'];

  root: ShadowRoot;
  scale: number;
  dpr: number;
  _raf: number;
  _last: number;
  _built?: boolean;
  _ro?: ResizeObserver;
  stage?: HTMLElement | null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.scale = 1;
    // Cap at 2x DPR: crisp on retina phones without 3x-4x mobile fillrate overhead.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._raf = 0;
    this._last = 0;
  }

  template(): string {
    return '';
  }
  setup?(): void;
  render(_on: boolean, _instant: boolean): void {}
  tick(_t: number, _dt: number): boolean | void {}
  onResize(): void {}
  _onVisChange?: () => void;

  _startLoop(): void {
    if (this._raf || document.hidden || !this.isConnected) return;
    const loop = (t: number) => {
      this._raf = 0;
      if (!this.isConnected || document.hidden) return;
      const dt = this._last ? Math.min(t - this._last, 64) : 16;
      this._last = t;
      const keepRunning = this.tick(t, dt);
      if (keepRunning !== false) {
        this._raf = requestAnimationFrame(loop);
      } else {
        this._last = 0;
      }
    };
    this._raf = requestAnimationFrame(loop);
  }

  connectedCallback(): void {
    if (!this._built) {
      const ctor = this.constructor as typeof ToggleBase;
      const { W, H } = ctor;
      this.root.innerHTML = `
        <style>
          :host { display: block; position: relative; overflow: visible; contain: layout style; -webkit-tap-highlight-color: transparent; }
          .tg-stage { position: absolute; left: 50%; top: 50%; width: ${W}px; height: ${H}px;
            transform: translate(-50%, -50%) scale(var(--s, 1)); transform-origin: 50% 50%; }
          [data-hit] { cursor: pointer; outline: none; }
          [data-hit]:focus-visible { box-shadow: 0 0 0 12px rgba(232, 207, 160, 0.55); }
        </style>
        <div class="tg-stage">${this.template()}</div>`;
      this.stage = this.root.querySelector('.tg-stage');
      this.root.addEventListener('click', (e) => {
        if (e.composedPath().some((n) => n instanceof Element && n.hasAttribute('data-hit'))) {
          this.toggle();
        }
      });
      this.root.addEventListener('keydown', (e) => {
        const ke = e as KeyboardEvent;
        if (ke.key === ' ' || ke.key === 'Enter') {
          if (e.composedPath().some((n) => n instanceof Element && n.hasAttribute('data-hit'))) {
            ke.preventDefault();
            this.toggle();
          }
        }
      });
      this._built = true;
      this.setup?.();
      this.render(this.checked, true);
    }
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this);
    this._onVisChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(this._raf);
        this._raf = 0;
        this._last = 0;
      } else {
        this._startLoop();
      }
    };
    document.addEventListener('visibilitychange', this._onVisChange);
    this._fit();
    this._startLoop();
  }

  disconnectedCallback(): void {
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._ro?.disconnect();
    if (this._onVisChange) {
      document.removeEventListener('visibilitychange', this._onVisChange);
    }
    this._last = 0;
  }

  _fit(): void {
    const ctor = this.constructor as typeof ToggleBase;
    const { W, H } = ctor;
    const r = this.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.scale = Math.min(r.width / W, r.height / H) * (parseFloat(this.getAttribute('fill') || '0.82') || 0.82);
    this.style.setProperty('--s', String(this.scale));
    this.onResize();
  }

  get checked(): boolean {
    return this.hasAttribute('checked');
  }
  set checked(v: boolean) {
    this.toggleAttribute('checked', !!v);
  }

  attributeChangedCallback(name: string, oldV: string | null, newV: string | null): void {
    if (name === 'checked' && this._built && (oldV === null) !== (newV === null)) {
      this.render(this.checked, false);
      this.dispatchEvent(new CustomEvent('change', { detail: { checked: this.checked }, bubbles: true }));
    }
  }

  toggle(): void {
    this.checked = !this.checked;
  }

  $<T extends Element = HTMLElement>(sel: string): T | null {
    return this.root.querySelector<T>(sel);
  }

  sizeCanvas(cv: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
    const k = Math.max(this.scale * this.dpr, 1);
    cv.width = Math.max(1, Math.round(w * k));
    cv.height = Math.max(1, Math.round(h * k));
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
    }
    return ctx;
  }
}

const ease = {
  outCubic: (x: number) => 1 - Math.pow(1 - x, 3),
  inOutCubic: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const CX = 180;
const CY = 110;
const TW = 300;
const TH = 130;
const WX = CX - TW / 2;
const WY = CY - TH / 2;
const BZ = 15;
const RM = 56;
const RS = 54.6;
const K = RS / 30;
const SX0 = WX + TH / 2;
const SX1 = WX + TW - TH / 2;
const MX_OFF = SX1;
const D1 = 50;
const D2 = 8;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function overlap(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const b = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const c = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a + b - c;
}

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const mixC = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
];
const rgb = (c: [number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function profile(d1: number, dm: number, d3: number, endSlope = 0) {
  const T = d1 + dm + d3;
  const vm = 0.5 / dm;
  const herm = (u: number, p0: number, p1: number, m0: number, m1: number) => {
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * p0 +
      (u3 - 2 * u2 + u) * m0 +
      (-2 * u3 + 3 * u2) * p1 +
      (u3 - u2) * m1
    );
  };
  const at = (tau: number) => {
    const c = clamp(tau, 0, T);
    if (c < d1) return herm(c / d1, 0, 0.25, 0, vm * d1);
    if (c < d1 + dm) return 0.25 + (c - d1) * vm;
    return herm((c - d1 - dm) / d3, 0.75, 1, vm * d3, endSlope * 0.25);
  };
  const inv = (p: number) => {
    let a = 0;
    let b = T;
    for (let i = 0; i < 32; i++) {
      const m = (a + b) / 2;
      if (at(m) < p) a = m;
      else b = m;
    }
    return (a + b) / 2;
  };
  return { T, at, inv };
}

const PON = profile(380, 900, 480);
const POFF = profile(380, 860, 460);

interface StarPoint {
  x: number;
  y: number;
  r: number;
  ph: number;
  sp: number;
}

interface CoronaRay {
  a: number;
  len: number;
  w: number;
  ph: number;
}

export class EclipseToggleElement extends ToggleBase {
  private cv!: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null = null;
  private q = 0;
  private tau = 0;
  private run = false;
  private on = false;
  private dys = 1;
  private _dt = 16;
  private ringMem = 0;
  private hw = 360;
  private hh = 220;
  private ox = 0;
  private oy = 0;
  private stars: StarPoint[] = [];
  private rays: CoronaRay[] = [];

  template(): string {
    return `
      <style>
        :host { background: transparent; cursor: pointer; }
        canvas { position: absolute; display: block; pointer-events: none; }
        .hit { position: absolute; left: 0; top: 0; width: 360px; height: 220px; border-radius: ${TH / 2 + BZ}px; }
      </style>
      <canvas></canvas>
      <div class="hit" data-hit role="switch" tabindex="0" aria-label="Toggle between English and Hindi"></div>`;
  }

  private _needsDraw = true;
  private _idleAccum = 0;
  private _isTouchDevice = false;

  setup(): void {
    const cv = this.$<HTMLCanvasElement>('canvas');
    if (!cv) return;
    this.cv = cv;
    this.q = 0;
    this.tau = 0;
    this.run = false;
    this.on = false;
    this.dys = 1;
    this._isTouchDevice =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 960);
    this.stars = Array.from({ length: 72 }, (_, i) => ({
      x: h1(i * 3.1),
      y: h1(i * 7.7 + 2),
      r: 0.45 + h1(i * 1.9) ** 3 * 1.2,
      ph: h1(i * 5.3) * 6.28,
      sp: 0.6 + h1(i * 9.1) * 2,
    }));
    this.rays = Array.from({ length: 56 }, (_, i) => ({
      a: (i / 56) * Math.PI * 2 + (h1(i * 4.4) - 0.5) * 0.05,
      len: h1(i * 2.2),
      w: 0.55 + h1(i * 6.6) * 1.4,
      ph: h1(i * 8.8) * 6.28,
    }));
  }

  onResize(): void {
    if (!this.cv) return;
    const r = this.getBoundingClientRect();
    this.hw = r.width / this.scale;
    this.hh = r.height / this.scale;
    this.ox = (360 - this.hw) / 2;
    this.oy = (220 - this.hh) / 2;
    Object.assign(this.cv.style, { left: `${this.ox}px`, top: `${this.oy}px` });
    this.ctx = this.sizeCanvas(this.cv, this.hw, this.hh);
    this._needsDraw = true;
    this._startLoop();
  }

  render(on: boolean, instant: boolean): void {
    this.on = on;
    const prof = on ? PON : POFF;
    this.$('.hit')?.setAttribute('aria-checked', String(on));
    this._needsDraw = true;
    if (instant) {
      this.q = on ? 1 : 0;
      this.tau = prof.T;
      this.run = false;
      this.dys = on ? -1 : 1;
      this._startLoop();
      return;
    }
    this.tau = prof.inv(on ? this.q : 1 - this.q);
    this.run = true;
    this._startLoop();
  }

  tick(t: number, dt: number): boolean {
    if (!this.ctx) return false;
    this._dt = dt;
    if (this.run) {
      const prof = this.on ? PON : POFF;
      this.tau += dt;
      const p = prof.at(this.tau);
      this.q = this.on ? p : 1 - p;
      if (this.tau >= prof.T) {
        this.run = false;
        this.q = this.on ? 1 : 0;
      }
    }
    const targetDys = this.on ? -1 : 1;
    const dysSettling = Math.abs(targetDys - this.dys) > 0.004;
    if (dysSettling) {
      this.dys += (targetDys - this.dys) * Math.min(1, dt / 220);
    } else {
      this.dys = targetDys;
    }

    const animating = this.run || dysSettling || this.ringMem > 0.005;
    if (animating || this._needsDraw) {
      this._needsDraw = false;
      this._idleAccum = 0;
      this.draw(t / 1000);
      if (animating) return true;
      // On touch/mobile devices, stop rAF completely once settled so scroll & battery stay silky.
      return !this._isTouchDevice;
    }

    if (this._isTouchDevice) {
      return false;
    }

    // Desktop idle shimmer capped to ~15fps instead of 60fps.
    this._idleAccum += dt;
    if (this._idleAccum >= 66) {
      this._idleAccum = 0;
      this.draw(t / 1000);
    }
    return true;
  }

  private bodies(): { sx: number; mx: number; my: number } {
    const q = this.q;
    const L = (a: number, b: number) => clamp((q - a) / (b - a));
    const leave = L(0, 0.25);
    const mid = L(0.25, 0.75);
    const arr = L(0.75, 1);
    const CEN = CX;
    let sx: number;
    let dx: number;
    if (q < 0.25) {
      sx = lerp(SX0, CEN - 8, ease.inOutCubic(leave));
      const mxx = lerp(MX_OFF, CEN - 8 + D1, ease.inOutCubic(leave));
      dx = mxx - sx;
    } else if (q < 0.75) {
      sx = lerp(CEN - 8, CEN + 8, mid);
      dx = lerp(D1, D2, mid);
    } else {
      sx = lerp(CEN + 8, SX1, ease.inOutCubic(arr));
      dx = lerp(D2, 0, ease.outCubic(arr));
    }
    const bump = Math.sin(Math.PI * clamp((q - 0.12) / 0.8));
    const dy = this.dys * 12 * bump;
    return { sx, mx: sx + dx, my: CY + dy };
  }

  private draw(s: number): void {
    const g = this.ctx;
    if (!g) return;
    const { hw, hh, ox, oy } = this;
    const { sx: SX, mx, my } = this.bodies();
    const d = Math.hypot(mx - SX, my - CY);
    const vis = clamp(1 - overlap(RS, RM, d) / (Math.PI * RS * RS));
    const dk = Math.pow(smooth(0.2, 1, 1 - vis), 1.6);
    const tot = smooth(0.006, 0, vis);
    const pf = smooth(0.9, 0.4, vis) * (1 - tot);
    const sb = smooth(0.3, 0.06, vis) * smooth(0.0, 0.02, vis);
    const ringNow = vis > 0 && vis < 0.06 ? Math.exp(-(((vis - 0.012) / 0.012) ** 2)) : 0;
    this.ringMem = Math.max(ringNow, (this.ringMem || 0) - (this._dt || 16) / 320);
    const ring = vis < 0.14 ? this.ringMem : 0;

    g.save();
    g.clearRect(0, 0, hw, hh);
    g.translate(-ox, -oy);

    // Subtle warm corona / sun aura spilling outside the rounded pill onto the plum header
    {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const lv = Math.pow(vis, 0.6);
      const lc = smooth(0, 1, dk) * 0.4 + tot * 0.6;
      const lg = g.createRadialGradient(SX, CY, 35, SX, CY, 210);
      lg.addColorStop(
        0,
        `rgba(${Math.round(lerp(232, 255, lv))},${Math.round(lerp(207, 178, lv))},${Math.round(lerp(160, 96, lv))},${0.16 * lv + 0.16 * lc})`
      );
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg;
      g.fillRect(ox, oy, hw, hh);
      g.restore();
    }

    // Antique brass & deep plum bezel frame matching Forgotten India header
    g.save();
    g.shadowColor = 'rgba(20, 6, 18, 0.65)';
    g.shadowBlur = 24;
    g.shadowOffsetY = 8;
    this.pill(g, WX - BZ, WY - BZ, TW + BZ * 2, TH + BZ * 2);
    g.fillStyle = '#2B1024';
    g.fill();
    g.restore();

    let bz = g.createLinearGradient(0, WY - BZ, 0, WY + TH + BZ);
    bz.addColorStop(0, '#D7AE66');
    bz.addColorStop(0.14, '#8C6327');
    bz.addColorStop(0.5, '#3B1632');
    bz.addColorStop(0.86, '#4A1D3F');
    bz.addColorStop(1, '#B8893B');
    this.pill(g, WX - BZ, WY - BZ, TW + BZ * 2, TH + BZ * 2);
    g.fillStyle = bz;
    g.fill();

    this.pill(g, WX - BZ + 0.75, WY - BZ + 0.75, TW + BZ * 2 - 1.5, TH + BZ * 2 - 1.5);
    g.strokeStyle = `rgba(232, 207, 160, ${0.42 + 0.18 * dk})`;
    g.lineWidth = 1.4;
    g.stroke();

    // Brushed metallic sheen
    bz = g.createLinearGradient(WX - BZ, 0, WX + TW + BZ, 0);
    bz.addColorStop(0, 'rgba(255,255,255,0)');
    bz.addColorStop(0.3, 'rgba(250,247,242,.1)');
    bz.addColorStop(0.5, 'rgba(255,255,255,0)');
    bz.addColorStop(0.75, 'rgba(232,207,160,.09)');
    bz.addColorStop(1, 'rgba(255,255,255,0)');
    this.pill(g, WX - BZ, WY - BZ, TW + BZ * 2, TH + BZ * 2);
    g.fillStyle = bz;
    g.fill();

    if (vis > 0.01) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const sg = g.createRadialGradient(SX, CY, RS, SX, CY, RS + 50);
      sg.addColorStop(0, `rgba(255, 196, 118, ${0.26 * Math.pow(vis, 0.6)})`);
      sg.addColorStop(1, 'rgba(212, 107, 30, 0)');
      this.pill(g, WX - BZ, WY - BZ, TW + BZ * 2, TH + BZ * 2);
      g.fillStyle = sg;
      g.fill();
      g.restore();
    }

    // Window clip
    g.save();
    this.pill(g, WX, WY, TW, TH);
    g.clip();

    // Rich heritage plum dusk (EN) -> deep cosmic obsidian-plum totality (Hindi)
    const dayTop: [number, number, number] = [68, 25, 58];
    const dayBot: [number, number, number] = [34, 12, 32];
    const nightTop: [number, number, number] = [14, 5, 19];
    const nightBot: [number, number, number] = [5, 2, 9];
    const sky = g.createRadialGradient(SX, CY, 10, SX, CY, TW);
    sky.addColorStop(0, rgb(mixC([166, 84, 42], [28, 12, 34], dk)));
    sky.addColorStop(0.45, rgb(mixC(dayTop, nightTop, dk)));
    sky.addColorStop(1, rgb(mixC(dayBot, nightBot, dk)));
    g.fillStyle = sky;
    g.fillRect(WX, WY, TW, TH);

    // Stars (subtle in warm dusk, vivid during totality)
    for (const st of this.stars) {
      const tw = 0.6 + 0.4 * Math.sin(s * st.sp + st.ph);
      const a = (0.14 + 0.86 * dk) * tw * (0.35 + st.r * 0.6);
      g.fillStyle = `rgba(250, 238, 214, ${a})`;
      g.beginPath();
      g.arc(WX + st.x * TW, WY + st.y * TH, st.r * 0.9, 0, 6.283);
      g.fill();
    }

    // Partial eclipse 360-degree saffron twilight
    if (pf > 0.01) {
      const tg = g.createLinearGradient(0, WY, 0, WY + TH);
      tg.addColorStop(0, `rgba(92, 34, 78, ${0.42 * pf})`);
      tg.addColorStop(0.5, `rgba(60, 22, 54, ${0.15 * pf})`);
      tg.addColorStop(0.78, `rgba(212, 107, 30, ${0.38 * pf})`);
      tg.addColorStop(1, `rgba(255, 184, 96, ${0.65 * pf})`);
      g.fillStyle = tg;
      g.fillRect(WX, WY, TW, TH);
    }

    // Shadow bands
    if (sb > 0.01) {
      g.save();
      g.translate(CX, CY);
      g.rotate(-0.32);
      const off = (s * 30) % 9;
      for (let k = -30; k <= 30; k++) {
        const x = k * 9 + off;
        const a = sb * (0.5 + 0.5 * Math.sin(k * 1.9 + s * 4));
        g.fillStyle = `rgba(255,236,210,${0.1 * a})`;
        g.fillRect(x, -160, 3, 320);
        g.fillStyle = `rgba(18,4,16,${0.18 * a})`;
        g.fillRect(x + 4.5, -160, 3, 320);
      }
      g.restore();
    }

    g.globalCompositeOperation = 'lighter';
    const glow = Math.pow(vis, 0.6);
    if (glow > 0.001) {
      const hR = 80 + 170 * glow;
      const halo = g.createRadialGradient(SX, CY, RS * 0.6, SX, CY, hR);
      halo.addColorStop(0, `rgba(255,214,140,${0.8 * glow})`);
      halo.addColorStop(0.3, `rgba(212,107,30,${0.32 * glow})`);
      halo.addColorStop(1, 'rgba(212,107,30,0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(SX, CY, hR, 0, 6.283);
      g.fill();

      g.save();
      g.translate(SX, CY);
      g.rotate(s * 0.08);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283;
        const L = RS + (30 + 40 * h1(i)) * glow * (0.8 + 0.2 * Math.sin(s * 1.3 + i));
        const lg = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
        lg.addColorStop(0, `rgba(255,220,160,${0.25 * glow})`);
        lg.addColorStop(1, 'rgba(255,180,90,0)');
        g.strokeStyle = lg;
        g.lineWidth = 3 + 3 * h1(i * 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * L, Math.sin(a) * L);
        g.stroke();
      }
      g.restore();
    }

    // Warm champagne-gold & ivory corona at totality
    const cor = smooth(0.0, 1, dk) * 0.35 + tot * 0.65;
    if (cor > 0.01) {
      const cg = g.createRadialGradient(SX, CY, RS, SX, CY, RS * 1.48);
      cg.addColorStop(0, `rgba(255, 248, 232, ${0.9 * cor})`);
      cg.addColorStop(0.35, `rgba(232, 207, 160, ${0.42 * cor})`);
      cg.addColorStop(1, 'rgba(184, 137, 59, 0)');
      g.fillStyle = cg;
      g.beginPath();
      g.arc(SX, CY, RS * 1.48, 0, 6.283);
      g.fill();

      g.fillStyle = `rgba(232, 207, 160, ${0.08 * cor})`;
      g.fillRect(WX, WY, TW, TH);
      g.save();
      g.translate(SX, CY);
      g.rotate(s * 0.03);
      for (const r of this.rays) {
        const eq = 0.45 + 0.55 * Math.abs(Math.cos(r.a));
        const L =
          RS *
          (1.08 + (0.1 + 0.32 * r.len * r.len) * eq * (0.85 + 0.15 * Math.sin(s * 0.9 + r.ph))) *
          (0.75 + 0.25 * cor);
        const x1 = Math.cos(r.a) * RS * 0.96;
        const y1 = Math.sin(r.a) * RS * 0.96;
        const x2 = Math.cos(r.a + 0.04 * Math.sin(r.ph)) * L;
        const y2 = Math.sin(r.a + 0.04 * Math.sin(r.ph)) * L;
        const lg = g.createLinearGradient(x1, y1, x2, y2);
        lg.addColorStop(0, `rgba(255, 245, 224, ${0.38 * cor})`);
        lg.addColorStop(1, 'rgba(232, 207, 160, 0)');
        g.strokeStyle = lg;
        g.lineWidth = r.w * 1.45;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
      }
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';

    // Surya sun disc with warm saffron limb darkening
    const sd = g.createRadialGradient(SX - 4 * K, CY - 5 * K, 2 * K, SX, CY, RS);
    sd.addColorStop(0, '#fffdf4');
    sd.addColorStop(0.55, '#ffe7a3');
    sd.addColorStop(0.85, '#f09c38');
    sd.addColorStop(1, '#d46b1e');
    g.fillStyle = sd;
    g.beginPath();
    g.arc(SX, CY, RS, 0, 6.283);
    g.fill();

    g.save();
    g.beginPath();
    g.arc(SX, CY, RS, 0, 6.283);
    g.clip();
    g.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < 24; i++) {
      const a = h1(i * 2.7) * 6.283 + s * 0.05 * (i % 2 ? 1 : -1);
      const rr = Math.sqrt(h1(i * 5.1)) * RS * 0.9;
      g.fillStyle = `rgba(${i % 3 ? 255 : 170},${i % 3 ? 240 : 88},${i % 3 ? 200 : 28},0.35)`;
      g.beginPath();
      g.arc(SX + Math.cos(a) * rr, CY + Math.sin(a) * rr, (3 + 4 * h1(i * 9.3)) * K, 0, 6.283);
      g.fill();
    }
    g.restore();

    // Solar prominences during totality
    if (tot > 0.01) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const [a, sz] of [
        [-2.3, 1],
        [0.6, 0.7],
        [2.6, 0.55],
      ]) {
        const px = SX + Math.cos(a) * RM;
        const py = CY + Math.sin(a) * RM;
        const pg = g.createRadialGradient(px, py, 0, px, py, 5 * sz * K);
        pg.addColorStop(0, `rgba(255,95,120,${0.92 * tot})`);
        pg.addColorStop(1, 'rgba(255,60,100,0)');
        g.fillStyle = pg;
        g.beginPath();
        g.arc(px, py, 5 * sz * K, 0, 6.283);
        g.fill();
      }
      g.restore();
    }

    // Moon disc: warm pewter-ivory earthshine by day, deep obsidian-plum against corona
    const lit = 1 - smooth(0.0, 0.5, 1 - vis);
    const md = g.createRadialGradient(mx - 9 * K, my - 10 * K, 2 * K, mx, my, RM);
    md.addColorStop(0, rgb(mixC([10, 4, 14], [122, 114, 128], lit)));
    md.addColorStop(0.7, rgb(mixC([5, 2, 8], [64, 52, 68], lit)));
    md.addColorStop(1, rgb(mixC([2, 1, 4], [32, 22, 36], lit)));
    g.fillStyle = md;
    g.beginPath();
    g.arc(mx, my, RM, 0, 6.283);
    g.fill();

    if (lit > 0.02) {
      g.save();
      g.beginPath();
      g.arc(mx, my, RM, 0, 6.283);
      g.clip();
      for (const [cx, cy, cr] of [
        [-10, -8, 6],
        [8, 6, 8],
        [12, -12, 3.5],
        [-6, 13, 4],
        [-16, 4, 3],
      ]) {
        g.fillStyle = `rgba(20,10,24,${0.36 * lit})`;
        g.beginPath();
        g.arc(mx + cx * K, my + cy * K, cr * K, 0, 6.283);
        g.fill();
        g.strokeStyle = `rgba(232,207,160,${0.22 * lit})`;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(mx + (cx - 0.6) * K, my + (cy - 0.6) * K, cr * K, 3.6, 5.6);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = `rgba(232,207,160,${0.38 * lit})`;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(mx, my, RM - 0.5, 2.6, 5.4);
      g.stroke();
    }

    // Diamond ring + Baily's beads
    if (vis < 0.14 && (vis > 0 || ring > 0.01)) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const ang = Math.atan2(CY - my, SX - mx);
      const bx = SX + Math.cos(ang) * RS;
      const by = CY + Math.sin(ang) * RS;
      const beads = smooth(0.14, 0.02, vis) * smooth(0, 0.004, vis);
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const a = ang + i * 0.16 * (1 + vis * 6);
        const fl = 0.6 + 0.4 * Math.sin(this.q * 400 + i * 2.1);
        const px = SX + Math.cos(a) * (RS + 0.3);
        const py = CY + Math.sin(a) * (RS + 0.3);
        const bg = g.createRadialGradient(px, py, 0, px, py, 4.6);
        bg.addColorStop(0, `rgba(255,250,238,${beads * fl * (1 - Math.abs(i) * 0.18)})`);
        bg.addColorStop(1, 'rgba(255,228,180,0)');
        g.fillStyle = bg;
        g.beginPath();
        g.arc(px, py, 4.6, 0, 6.283);
        g.fill();
      }
      if (ring > 0.01) {
        const R = 8 + 46 * ring;
        const dg = g.createRadialGradient(bx, by, 0, bx, by, R);
        dg.addColorStop(0, `rgba(255,255,255,${ring})`);
        dg.addColorStop(0.2, `rgba(255,244,218,${0.75 * ring})`);
        dg.addColorStop(1, 'rgba(255,214,160,0)');
        g.fillStyle = dg;
        g.beginPath();
        g.arc(bx, by, R, 0, 6.283);
        g.fill();

        for (const [dx, dy, L] of [
          [1, 0, 110],
          [0, 1, 64],
          [0.7, 0.7, 34],
          [0.7, -0.7, 34],
        ]) {
          for (const sgn of [1, -1]) {
            const lg = g.createLinearGradient(
              bx,
              by,
              bx + dx * L * sgn * ring,
              by + dy * L * sgn * ring
            );
            lg.addColorStop(0, `rgba(255,252,244,${0.9 * ring})`);
            lg.addColorStop(1, 'rgba(255,255,255,0)');
            g.strokeStyle = lg;
            g.lineWidth = 1.3;
            g.beginPath();
            g.moveTo(bx, by);
            g.lineTo(bx + dx * L * sgn * ring, by + dy * L * sgn * ring);
            g.stroke();
          }
        }
        g.fillStyle = `rgba(255,248,232,${0.12 * ring * ring})`;
        g.fillRect(WX, WY, TW, TH);
      }
      g.restore();
    }

    // Recessed window inner shadow
    let lp = g.createLinearGradient(0, WY, 0, WY + 16);
    lp.addColorStop(0, 'rgba(12, 2, 10, 0.55)');
    lp.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lp;
    g.fillRect(WX, WY, TW, 16);

    // Language codes EN & HI rendered directly inside the eclipse track
    const enActive = smooth(0.45, 0.08, this.q);
    const hiActive = smooth(0.55, 0.92, this.q);
    g.save();
    g.font = '800 42px system-ui, -apple-system, Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // EN (left / sun position): rich plum over sunlit Surya disc, warm brass in night track
    g.shadowColor = enActive > 0.5 ? 'rgba(255, 240, 200, 0.45)' : 'rgba(10, 2, 12, 0.65)';
    g.shadowBlur = enActive > 0.5 ? 4 : 6;
    g.fillStyle = enActive > 0.5
      ? `rgba(59, 22, 50, ${0.88 + 0.1 * enActive})`
      : `rgba(246, 224, 186, ${0.52 + 0.2 * enActive})`;
    g.fillText('EN', SX0, CY + 2);

    // HI (right / totality position): luminous ivory inside corona at totality, warm brass on resting moon
    g.shadowColor = hiActive > 0.5 ? 'rgba(255, 226, 164, 0.85)' : 'rgba(12, 3, 14, 0.7)';
    g.shadowBlur = hiActive > 0.5 ? 10 : 5;
    g.fillStyle = hiActive > 0.5
      ? `rgba(255, 250, 236, ${0.88 + 0.12 * hiActive})`
      : `rgba(250, 240, 220, ${0.68 + 0.12 * (1 - hiActive)})`;
    g.fillText('HI', SX1, CY + 2);
    g.restore();

    g.restore();

    // Corona spilling over bezel rim at totality
    if (tot > 0.01) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const OR = RS + 66;
      const og = g.createRadialGradient(SX, CY, 0, SX, CY, OR);
      og.addColorStop(0, 'rgba(232,207,160,0)');
      og.addColorStop((RS + 2) / OR, 'rgba(232,207,160,0)');
      og.addColorStop((RS + 10) / OR, `rgba(255,238,204,${0.34 * tot})`);
      og.addColorStop(1, 'rgba(232,207,160,0)');
      g.fillStyle = og;
      g.fillRect(SX - 130, CY - 130, 260, 260);
      g.restore();
    }

    this.pill(g, WX + 0.75, WY + 0.75, TW - 1.5, TH - 1.5);
    g.strokeStyle = 'rgba(20, 6, 18, 0.5)';
    g.lineWidth = 1.5;
    g.stroke();

    this.pill(g, WX + 1.5, WY + 1.5, TW - 3, TH - 3);
    lp = g.createLinearGradient(0, WY, 0, WY + TH);
    lp.addColorStop(0, 'rgba(255,255,255,0)');
    lp.addColorStop(0.85, 'rgba(255,255,255,0)');
    lp.addColorStop(1, 'rgba(232,207,160,.25)');
    g.strokeStyle = lp;
    g.lineWidth = 1.2;
    g.stroke();
    g.restore();
  }

  private pill(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const r = h / 2;
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    g.lineTo(x + r, y + h);
    g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
    g.closePath();
  }
}

export function registerEclipseToggle(): void {
  if (typeof window !== 'undefined' && 'customElements' in window) {
    if (!customElements.get('tg-eclipse')) {
      customElements.define('tg-eclipse', EclipseToggleElement);
    }
  }
}
