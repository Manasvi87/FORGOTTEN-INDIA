import React, { useEffect, useState } from 'react';

interface LoadingSplashProps {
  onFinished?: () => void;
}

interface FlightTarget {
  dx: number;
  dy: number;
  scale: number;
}

const START_WIDTH = 230;

export const LoadingSplash: React.FC<LoadingSplashProps> = ({ onFinished }) => {
  const [phase, setPhase] = useState<'opening' | 'flying' | 'done'>('opening');
  const [flight, setFlight] = useState<FlightTarget | null>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      const targetEl = document.querySelector('.brand-lotus');
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        setFlight({
          dx: rect.left + rect.width / 2 - window.innerWidth / 2,
          dy: rect.top + rect.height / 2 - window.innerHeight / 2,
          scale: rect.width / START_WIDTH,
        });
      }
      setPhase('flying');
      const finishTimer = window.setTimeout(() => {
        setPhase('done');
        onFinished?.();
      }, 450);
      return () => window.clearTimeout(finishTimer);
    }

    const flyTimer = window.setTimeout(() => {
      const targetEl = document.querySelector('.brand-lotus');
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        setFlight({
          dx: rect.left + rect.width / 2 - window.innerWidth / 2,
          dy: rect.top + rect.height / 2 - window.innerHeight / 2,
          scale: rect.width / START_WIDTH,
        });
      }
      setPhase('flying');
    }, 2250);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onFinished?.();
    }, 3050);

    return () => {
      window.clearTimeout(flyTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinished]);

  const isFlying = phase === 'flying';

  const stageStyle: React.CSSProperties =
    isFlying && flight
      ? {
          transform: `translate(calc(-50% + ${flight.dx}px), calc(-50% + ${flight.dy}px)) scale(${flight.scale})`,
        }
      : {
          transform: 'translate(-50%, -50%) scale(1)',
        };

  return (
    <div
      className={`splash-overlay ${isFlying ? 'splash-overlay--flying' : ''}`}
      role="status"
      aria-label="Loading Forgotten India"
    >
      <div className="splash-backdrop" />

      <div className="splash-logo-stage" style={stageStyle}>
        <svg
          viewBox="0 0 180 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`splash-book-lotus-svg ${isFlying ? 'splash-book-lotus-svg--gold' : ''}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="splashLotusStroke"
              x1="16"
              y1="12"
              x2="164"
              y2="98"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor={isFlying ? '#FCE6A6' : '#5E2750'} />
              <stop offset="50%" stopColor={isFlying ? '#E9B85B' : '#A67527'} />
              <stop offset="100%" stopColor={isFlying ? '#F8D882' : '#4A1D3F'} />
            </linearGradient>
            <linearGradient
              id="splashLotusFill"
              x1="90"
              y1="12"
              x2="90"
              y2="98"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FCE6A6" stopOpacity={isFlying ? '0.26' : '0.36'} />
              <stop offset="100%" stopColor="#D48B32" stopOpacity={isFlying ? '0.1' : '0.16'} />
            </linearGradient>
          </defs>

          {/*
            Book group shifts smoothly from left-bound position (spine at x=42)
            to centered lotus position (spine at x=90) as the covers & pages fan open.
          */}
          <g className="bl-book-shift">
            {/* Curved binding on the LEFT side connecting top cover & bottom cover */}
            <g className="bl-left-binding">
              <path
                d="M44 65 C27 66 25 94 44 95 L48 95 C34 93 35 67 48 65 Z"
                fill="#4A1D3F"
                stroke="#B8893B"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <line x1="34" y1="74" x2="41" y2="74" stroke="#E8CFA0" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="34" y1="86" x2="41" y2="86" stroke="#E8CFA0" strokeWidth="1.4" strokeLinecap="round" />
            </g>

            {/* Bottom cover (hinged at left spine (44, 93)) tilts gently into the lower-right open cover/petal */}
            <g transform="translate(44, 93)">
              <g className="bl-bottom-cover-arm">
                <path
                  d="M0 -2 L100 -2 L98 4 L2 4 Z"
                  fill="#4A1D3F"
                  stroke="#B8893B"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Stacked pages in between — each sheet fans upward from the spine to become a lotus petal */}
            <g className="bl-pages-stack">
              {/* Sheet 5 (lowest sheet) -> fans to middle-right */}
              <g transform="translate(44, 88)">
                <g className="bl-sheet bl-sheet-5">
                  <path d="M2 -2 L92 -2 L92 2 L2 2 Z" fill="#FFFFFF" stroke="#C5B69C" strokeWidth="1.2" />
                </g>
              </g>
              {/* Sheet 4 -> fans to inner-right */}
              <g transform="translate(44, 84)">
                <g className="bl-sheet bl-sheet-4">
                  <path d="M2 -2 L92 -2 L92 2 L2 2 Z" fill="#FFFDF8" stroke="#C5B69C" strokeWidth="1.2" />
                </g>
              </g>
              {/* Sheet 3 (middle sheet) -> rises upright into center lotus petal */}
              <g transform="translate(44, 80)">
                <g className="bl-sheet bl-sheet-3">
                  <path d="M2 -2 L92 -2 L92 2 L2 2 Z" fill="#FFFFFF" stroke="#B8893B" strokeWidth="1.2" />
                </g>
              </g>
              {/* Sheet 2 -> fans over left to inner-left */}
              <g transform="translate(44, 76)">
                <g className="bl-sheet bl-sheet-2">
                  <path d="M2 -2 L92 -2 L92 2 L2 2 Z" fill="#FFFDF8" stroke="#C5B69C" strokeWidth="1.2" />
                </g>
              </g>
              {/* Sheet 1 (top sheet) -> swings open left to middle-left */}
              <g transform="translate(44, 72)">
                <g className="bl-sheet bl-sheet-1">
                  <path d="M2 -2 L92 -2 L92 2 L2 2 Z" fill="#FFFFFF" stroke="#C5B69C" strokeWidth="1.2" />
                </g>
              </g>
            </g>

            {/* Top cover (hinged at left spine (44, 67)) swings UP and OVER LEFT (-158deg) */}
            <g transform="translate(44, 67)">
              <g className="bl-top-cover-arm">
                <path
                  d="M0 -3 L100 -3 L98 3 L2 3 Z"
                  fill="#4A1D3F"
                  stroke="#B8893B"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <rect x="46" y="-2" width="14" height="3.2" rx="1" fill="#E8CFA0" />
              </g>
            </g>
          </g>

          {/* The Lotus Petals — bloom directly out of the fanning pages & covers */}
          <g stroke="url(#splashLotusStroke)" strokeLinejoin="round" strokeLinecap="round">
            <g transform="translate(90, 94)">
              <g className="bl-lotus-outer-left">
                <g transform="translate(-90, -94)">
                  <path
                    d="M85 96C48 99 20 84 10 64C35 61 62 74 85 96Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.7"
                  />
                </g>
              </g>
            </g>
            <g transform="translate(90, 94)">
              <g className="bl-lotus-outer-right">
                <g transform="translate(-90, -94)">
                  <path
                    d="M95 96C132 99 160 84 170 64C145 61 118 74 95 96Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.7"
                  />
                </g>
              </g>
            </g>

            <g transform="translate(90, 94)">
              <g className="bl-lotus-mid-left">
                <g transform="translate(-90, -94)">
                  <path
                    d="M88 94C54 88 30 66 28 40C51 43 72 64 88 94Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.9"
                  />
                </g>
              </g>
            </g>
            <g transform="translate(90, 94)">
              <g className="bl-lotus-mid-right">
                <g transform="translate(-90, -94)">
                  <path
                    d="M92 94C126 88 150 66 152 40C129 43 108 64 92 94Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.9"
                  />
                </g>
              </g>
            </g>

            <g transform="translate(90, 94)">
              <g className="bl-lotus-inner-left">
                <g transform="translate(-90, -94)">
                  <path
                    d="M90 92C65 78 52 50 56 26C73 36 84 60 90 92Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="3.1"
                  />
                </g>
              </g>
            </g>
            <g transform="translate(90, 94)">
              <g className="bl-lotus-inner-right">
                <g transform="translate(-90, -94)">
                  <path
                    d="M90 92C115 78 128 50 124 26C107 36 96 60 90 92Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="3.1"
                  />
                </g>
              </g>
            </g>

            <g transform="translate(90, 94)">
              <g className="bl-lotus-center">
                <g transform="translate(-90, -94)">
                  <path
                    d="M90 10C75 34 73 66 90 92C107 66 105 34 90 10Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="3.4"
                  />
                  <path
                    d="M90 22C83 44 83 68 90 88C97 68 97 44 90 22Z"
                    strokeWidth="1.5"
                    strokeOpacity="0.7"
                  />
                </g>
              </g>
            </g>

            <path
              className="bl-lotus-cradle"
              d="M40 99C62 105 118 105 140 99"
              strokeWidth="2.4"
              strokeOpacity="0.95"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};
