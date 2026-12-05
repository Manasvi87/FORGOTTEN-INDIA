import React, { useEffect, useRef, useState } from 'react';

interface LoadingSplashProps {
  onFinished?: () => void;
}

type Pt = [number, number];

/** 2-cubic closed contour: start -> c1, c2 -> tip -> c3, c4 -> back to start */
interface ClosedBezier {
  start: Pt;
  c1: Pt;
  c2: Pt;
  tip: Pt;
  c3: Pt;
  c4: Pt;
}

interface ColorRGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

function windowProgress(globalT: number, start: number, end: number): number {
  return clamp01((globalT - start) / (end - start));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function rotateAround(pt: Pt, origin: Pt, deg: number): Pt {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt[0] - origin[0];
  const dy = pt[1] - origin[1];
  return [origin[0] + dx * cos - dy * sin, origin[1] + dx * sin + dy * cos];
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function closedBezierToD(b: ClosedBezier): string {
  return (
    `M ${fmt(b.start[0])} ${fmt(b.start[1])} ` +
    `C ${fmt(b.c1[0])} ${fmt(b.c1[1])}, ${fmt(b.c2[0])} ${fmt(b.c2[1])}, ${fmt(b.tip[0])} ${fmt(b.tip[1])} ` +
    `C ${fmt(b.c3[0])} ${fmt(b.c3[1])}, ${fmt(b.c4[0])} ${fmt(b.c4[1])}, ${fmt(b.start[0])} ${fmt(b.start[1])} Z`
  );
}

function makeBookSheet(hinge: Pt, length: number, halfThickness: number): ClosedBezier {
  const [hx, hy] = hinge;
  const tipX = hx + length;
  return {
    start: [hx, hy - halfThickness],
    c1: [hx + length * 0.34, hy - halfThickness],
    c2: [hx + length * 0.72, hy - halfThickness],
    tip: [tipX, hy],
    c3: [hx + length * 0.72, hy + halfThickness],
    c4: [hx + length * 0.34, hy + halfThickness],
  };
}

function morphSheetToPetal(
  sheet: ClosedBezier,
  hinge: Pt,
  spineShift: Pt,
  sweepDeg: number,
  targetPetal: ClosedBezier,
  t: number
): string {
  const e = easeInOutCubic(t);
  const arcEase = easeOutQuart(t);
  // 1) Sweep the book sheet upward/leftward around its left hinge as it moves toward centered spine
  const shiftedOrigin: Pt = [hinge[0] + spineShift[0], hinge[1] + spineShift[1]];
  const curAngle = sweepDeg * e;

  const rotStart = rotateAround([sheet.start[0] + spineShift[0], sheet.start[1] + spineShift[1]], shiftedOrigin, curAngle);
  const rotC1 = rotateAround([sheet.c1[0] + spineShift[0], sheet.c1[1] + spineShift[1]], shiftedOrigin, curAngle);
  const rotC2 = rotateAround([sheet.c2[0] + spineShift[0], sheet.c2[1] + spineShift[1]], shiftedOrigin, curAngle);
  const rotTip = rotateAround([sheet.tip[0] + spineShift[0], sheet.tip[1] + spineShift[1]], shiftedOrigin, curAngle);
  const rotC3 = rotateAround([sheet.c3[0] + spineShift[0], sheet.c3[1] + spineShift[1]], shiftedOrigin, curAngle);
  const rotC4 = rotateAround([sheet.c4[0] + spineShift[0], sheet.c4[1] + spineShift[1]], shiftedOrigin, curAngle);

  // 2) Smoothly curve the straight sheet control points into the final lotus petal contour
  const curveMix = clamp01((arcEase - 0.18) / 0.82);
  return closedBezierToD({
    start: lerpPt(rotStart, targetPetal.start, curveMix),
    c1: lerpPt(rotC1, targetPetal.c1, curveMix),
    c2: lerpPt(rotC2, targetPetal.c2, curveMix),
    tip: lerpPt(rotTip, targetPetal.tip, curveMix),
    c3: lerpPt(rotC3, targetPetal.c3, curveMix),
    c4: lerpPt(rotC4, targetPetal.c4, curveMix),
  });
}

function lerpColor(from: ColorRGBA, to: ColorRGBA, t: number): string {
  const e = clamp01(t);
  const r = Math.round(lerp(from.r, to.r, e));
  const g = Math.round(lerp(from.g, to.g, e));
  const b = Math.round(lerp(from.b, to.b, e));
  const a = lerp(from.a, to.a, e);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

// Target lotus contours matching LotusLogo.tsx exact geometry
const PETAL_OUTER_LEFT: ClosedBezier = {
  start: [85, 96],
  c1: [48, 99],
  c2: [20, 84],
  tip: [10, 64],
  c3: [35, 61],
  c4: [62, 74],
};

const PETAL_OUTER_RIGHT: ClosedBezier = {
  start: [95, 96],
  c1: [132, 99],
  c2: [160, 84],
  tip: [170, 64],
  c3: [145, 61],
  c4: [118, 74],
};

const PETAL_MID_LEFT: ClosedBezier = {
  start: [88, 94],
  c1: [54, 88],
  c2: [30, 66],
  tip: [28, 40],
  c3: [51, 43],
  c4: [72, 64],
};

const PETAL_MID_RIGHT: ClosedBezier = {
  start: [92, 94],
  c1: [126, 88],
  c2: [150, 66],
  tip: [152, 40],
  c3: [129, 43],
  c4: [108, 64],
};

const PETAL_INNER_LEFT: ClosedBezier = {
  start: [90, 92],
  c1: [65, 78],
  c2: [52, 50],
  tip: [56, 26],
  c3: [73, 36],
  c4: [84, 60],
};

const PETAL_INNER_RIGHT: ClosedBezier = {
  start: [90, 92],
  c1: [115, 78],
  c2: [128, 50],
  tip: [124, 26],
  c3: [107, 36],
  c4: [96, 60],
};

const PETAL_CENTER: ClosedBezier = {
  start: [90, 92],
  c1: [75, 66],
  c2: [73, 34],
  tip: [90, 10],
  c3: [107, 34],
  c4: [105, 66],
};

// Initial closed book contours (front view, left-side binding at x=42)
const SHEET_HINGE_X = 42;
const BOOK_TOP_COVER = makeBookSheet([SHEET_HINGE_X, 66], 98, 2.8);
const BOOK_SHEET_1 = makeBookSheet([SHEET_HINGE_X + 2, 72], 91, 1.7);
const BOOK_SHEET_2 = makeBookSheet([SHEET_HINGE_X + 2, 76], 91, 1.7);
const BOOK_SHEET_3 = makeBookSheet([SHEET_HINGE_X + 2, 80], 91, 1.8);
const BOOK_SHEET_4 = makeBookSheet([SHEET_HINGE_X + 2, 84], 91, 1.7);
const BOOK_SHEET_5 = makeBookSheet([SHEET_HINGE_X + 2, 88], 91, 1.7);
const BOOK_BOTTOM_COVER = makeBookSheet([SHEET_HINGE_X, 94], 98, 2.8);

const PLUM_COVER: ColorRGBA = { r: 74, g: 29, b: 63, a: 0.94 };
const CREAM_PAGE: ColorRGBA = { r: 255, g: 253, b: 248, a: 0.98 };
const GOLD_LEAF_FILL: ColorRGBA = { r: 233, g: 184, b: 91, a: 0.28 };
const HEADER_LOTUS_FILL: ColorRGBA = { r: 252, g: 230, b: 166, a: 0.22 };

const CREAM_STROKE_COVER: ColorRGBA = { r: 158, g: 110, b: 36, a: 1 };
const CREAM_STROKE_PAGE: ColorRGBA = { r: 184, g: 137, b: 59, a: 0.95 };
const LOTUS_CREAM_STROKE: ColorRGBA = { r: 106, g: 48, b: 90, a: 0.95 };
const HEADER_GOLD_STROKE: ColorRGBA = { r: 248, g: 214, b: 122, a: 1 };

const START_WIDTH = 232;
const MORPH_DURATION_MS = 2050;
const HOLD_BEFORE_FLY_MS = 2250;
const FLY_DURATION_MS = 750;

export const LoadingSplash: React.FC<LoadingSplashProps> = ({ onFinished }) => {
  const [morphProgress, setMorphProgress] = useState(0);
  const [flightProgress, setFlightProgress] = useState(0);
  const [isFlying, setIsFlying] = useState(false);
  const [flightTarget, setFlightTarget] = useState<{ dx: number; dy: number; scale: number } | null>(
    null
  );
  const finishedRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const measureTarget = () => {
      const targetEl = document.querySelector('.brand-lotus');
      if (!targetEl) return null;
      const rect = targetEl.getBoundingClientRect();
      const stageWidth = stageRef.current?.offsetWidth || START_WIDTH;
      return {
        dx: rect.left + rect.width / 2 - window.innerWidth / 2,
        dy: rect.top + rect.height / 2 - window.innerHeight / 2,
        scale: rect.width / stageWidth,
      };
    };

    if (prefersReducedMotion) {
      setMorphProgress(1);
      setFlightTarget(measureTarget());
      setIsFlying(true);
      setFlightProgress(1);
      const timer = window.setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinished?.();
        }
      }, 450);
      return () => window.clearTimeout(timer);
    }

    const startAt = performance.now();
    let rafId = 0;
    let measured = false;

    const tick = (now: number) => {
      const elapsed = now - startAt;
      const m = clamp01(elapsed / MORPH_DURATION_MS);
      setMorphProgress(m);

      if (elapsed >= HOLD_BEFORE_FLY_MS) {
        if (!measured) {
          measured = true;
          setFlightTarget(measureTarget());
          setIsFlying(true);
        }
        const f = clamp01((elapsed - HOLD_BEFORE_FLY_MS) / FLY_DURATION_MS);
        setFlightProgress(f);
        if (f >= 1) {
          if (!finishedRef.current) {
            finishedRef.current = true;
            onFinished?.();
          }
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinished]);

  // Global animation clock t in [0..1] for book -> lotus morph
  const t = morphProgress;

  // Spine slides smoothly from x=42 (left-bound book) to center x=90 as book opens
  const shiftEase = easeInOutCubic(windowProgress(t, 0.14, 0.72));
  const spineShiftGlobal: Pt = [46 * shiftEase, 3 * shiftEase];

  // Staggered progress windows for top cover, 5 inner pages, and bottom cover
  const tTop = windowProgress(t, 0.12, 0.72);
  const tSheet1 = windowProgress(t, 0.2, 0.78);
  const tSheet2 = windowProgress(t, 0.26, 0.82);
  const tSheet3 = windowProgress(t, 0.32, 0.88);
  const tSheet4 = windowProgress(t, 0.38, 0.91);
  const tSheet5 = windowProgress(t, 0.44, 0.94);
  const tBottom = windowProgress(t, 0.34, 0.86);

  // Morph paths (each element begins as a front-view book piece and curves seamlessly into a lotus petal)
  const dOuterLeft = morphSheetToPetal(
    BOOK_TOP_COVER,
    [SHEET_HINGE_X, 66],
    [43 * easeInOutCubic(tTop), 30 * easeInOutCubic(tTop)],
    -156,
    PETAL_OUTER_LEFT,
    tTop
  );

  const dMidLeft = morphSheetToPetal(
    BOOK_SHEET_1,
    [SHEET_HINGE_X + 2, 72],
    [44 * easeInOutCubic(tSheet1), 22 * easeInOutCubic(tSheet1)],
    -134,
    PETAL_MID_LEFT,
    tSheet1
  );

  const dInnerLeft = morphSheetToPetal(
    BOOK_SHEET_2,
    [SHEET_HINGE_X + 2, 76],
    [46 * easeInOutCubic(tSheet2), 16 * easeInOutCubic(tSheet2)],
    -114,
    PETAL_INNER_LEFT,
    tSheet2
  );

  const dCenter = morphSheetToPetal(
    BOOK_SHEET_3,
    [SHEET_HINGE_X + 2, 80],
    [46 * easeInOutCubic(tSheet3), 12 * easeInOutCubic(tSheet3)],
    -90,
    PETAL_CENTER,
    tSheet3
  );

  const dInnerRight = morphSheetToPetal(
    BOOK_SHEET_4,
    [SHEET_HINGE_X + 2, 84],
    [46 * easeInOutCubic(tSheet4), 8 * easeInOutCubic(tSheet4)],
    -64,
    PETAL_INNER_RIGHT,
    tSheet4
  );

  const dMidRight = morphSheetToPetal(
    BOOK_SHEET_5,
    [SHEET_HINGE_X + 2, 88],
    [48 * easeInOutCubic(tSheet5), 6 * easeInOutCubic(tSheet5)],
    -42,
    PETAL_MID_RIGHT,
    tSheet5
  );

  const dOuterRight = morphSheetToPetal(
    BOOK_BOTTOM_COVER,
    [SHEET_HINGE_X, 94],
    [53 * easeInOutCubic(tBottom), 2 * easeInOutCubic(tBottom)],
    -21,
    PETAL_OUTER_RIGHT,
    tBottom
  );

  // Left-side curved book binding uncurls smoothly into the base cradle arc
  const tBind = easeInOutCubic(windowProgress(t, 0.16, 0.8));
  const bStart = lerpPt([43, 65], [40, 99], tBind);
  const bC1 = lerpPt([24, 68], [62, 105], tBind);
  const bC2 = lerpPt([24, 92], [118, 105], tBind);
  const bEnd = lerpPt([43, 95], [140, 99], tBind);
  const dBindingToCradle = `M ${fmt(bStart[0])} ${fmt(bStart[1])} C ${fmt(bC1[0])} ${fmt(bC1[1])}, ${fmt(bC2[0])} ${fmt(bC2[1])}, ${fmt(bEnd[0])} ${fmt(bEnd[1])}`;
  const bindingStrokeW = lerp(4.2, 2.3, tBind);

  // Spine clasps fade cleanly as binding uncurls into cradle
  const claspOpacity = clamp01(1 - windowProgress(t, 0.15, 0.42));

  // Center petal inner vein gently reveals after center petal unfolds
  const innerVeinOpacity = clamp01(windowProgress(t, 0.66, 0.94)) * 0.72;

  // Color transition: closed book -> lotus on cream -> bright gold header lotus during flight
  const colorGoldMix = easeInOutCubic(flightProgress);
  const coverFill = (pt: number) => {
    const lotusPhase = lerpColor(PLUM_COVER, GOLD_LEAF_FILL, easeInOutCubic(windowProgress(pt, 0.25, 0.95)));
    if (!isFlying) return lotusPhase;
    return lerpColor(GOLD_LEAF_FILL, HEADER_LOTUS_FILL, colorGoldMix);
  };
  const pageFill = (pt: number) => {
    const lotusPhase = lerpColor(CREAM_PAGE, GOLD_LEAF_FILL, easeInOutCubic(windowProgress(pt, 0.25, 0.95)));
    if (!isFlying) return lotusPhase;
    return lerpColor(GOLD_LEAF_FILL, HEADER_LOTUS_FILL, colorGoldMix);
  };
  const coverStroke = (pt: number) => {
    const base = lerpColor(CREAM_STROKE_COVER, LOTUS_CREAM_STROKE, easeInOutCubic(windowProgress(pt, 0.35, 0.95)));
    if (!isFlying) return base;
    return lerpColor(LOTUS_CREAM_STROKE, HEADER_GOLD_STROKE, colorGoldMix);
  };
  const pageStroke = (pt: number) => {
    const base = lerpColor(CREAM_STROKE_PAGE, LOTUS_CREAM_STROKE, easeInOutCubic(windowProgress(pt, 0.35, 0.95)));
    if (!isFlying) return base;
    return lerpColor(LOTUS_CREAM_STROKE, HEADER_GOLD_STROKE, colorGoldMix);
  };
  const cradleStroke = isFlying
    ? lerpColor(LOTUS_CREAM_STROKE, HEADER_GOLD_STROKE, colorGoldMix)
    : lerpColor({ r: 74, g: 29, b: 63, a: 1 }, LOTUS_CREAM_STROKE, tBind);

  // Smooth flight transform to exact .brand-lotus top-left position
  const flyEase = easeInOutCubic(flightProgress);
  const curDx = flightTarget ? flightTarget.dx * flyEase : 0;
  const curDy = flightTarget ? flightTarget.dy * flyEase : 0;
  const curScale = flightTarget ? lerp(1, flightTarget.scale, flyEase) : 1;
  const backdropOpacity = isFlying ? clamp01(1 - flightProgress * 1.15) : 1;

  return (
    <div
      className={`splash-overlay ${isFlying ? 'splash-overlay--flying' : ''}`}
      role="status"
      aria-label="Loading Forgotten India"
    >
      <div className="splash-backdrop" style={{ opacity: backdropOpacity }} />

      <div
        ref={stageRef}
        className="splash-logo-stage"
        style={{
          transform: `translate(calc(-50% + ${curDx}px), calc(-50% + ${curDy}px)) scale(${curScale})`,
        }}
      >
        <svg
          viewBox="0 0 180 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`splash-book-lotus-svg ${isFlying ? 'splash-book-lotus-svg--gold' : ''}`}
          aria-hidden="true"
        >
          {/* Left-side binding transforming smoothly into the lotus base cradle */}
          <path
            d={dBindingToCradle}
            stroke={cradleStroke}
            strokeWidth={bindingStrokeW}
            strokeLinecap="round"
            fill="none"
          />
          {claspOpacity > 0.01 && (
            <g opacity={claspOpacity} transform={`translate(${spineShiftGlobal[0] * 0.2}, 0)`}>
              <line x1="27" y1="74" x2="36" y2="74" stroke="#E8CFA0" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="27" y1="86" x2="36" y2="86" stroke="#E8CFA0" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          )}

          {/* Bottom cover & stacked pages fanning & curving into the outer, middle, inner, and center lotus petals */}
          <g strokeLinejoin="round" strokeLinecap="round">
            <path d={dOuterLeft} fill={coverFill(tTop)} stroke={coverStroke(tTop)} strokeWidth="2.7" />
            <path d={dOuterRight} fill={coverFill(tBottom)} stroke={coverStroke(tBottom)} strokeWidth="2.7" />

            <path d={dMidLeft} fill={pageFill(tSheet1)} stroke={pageStroke(tSheet1)} strokeWidth="2.8" />
            <path d={dMidRight} fill={pageFill(tSheet5)} stroke={pageStroke(tSheet5)} strokeWidth="2.8" />

            <path d={dInnerLeft} fill={pageFill(tSheet2)} stroke={pageStroke(tSheet2)} strokeWidth="3.0" />
            <path d={dInnerRight} fill={pageFill(tSheet4)} stroke={pageStroke(tSheet4)} strokeWidth="3.0" />

            <path d={dCenter} fill={pageFill(tSheet3)} stroke={pageStroke(tSheet3)} strokeWidth="3.2" />

            {innerVeinOpacity > 0.01 && (
              <path
                d="M90 22C83 44 83 68 90 88C97 68 97 44 90 22Z"
                stroke={cradleStroke}
                strokeWidth="1.5"
                strokeOpacity={innerVeinOpacity}
                fill="none"
              />
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};
