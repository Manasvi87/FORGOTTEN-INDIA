import React, { useEffect, useState } from 'react';

interface LoadingSplashProps {
  onFinished?: () => void;
}

interface FlightTarget {
  dx: number;
  dy: number;
  scale: number;
}

const START_WIDTH = 220;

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
    }, 1850);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onFinished?.();
    }, 2650);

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

          {/* Lotus petals popping upward from inside the opening front-view book */}
          <g stroke="url(#splashLotusStroke)" strokeLinejoin="round" strokeLinecap="round">
            <g transform="translate(90, 94)">
              <g className="bl-pop-outer-left">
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
              <g className="bl-pop-outer-right">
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
              <g className="bl-pop-mid-left">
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
              <g className="bl-pop-mid-right">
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
              <g className="bl-pop-inner-left">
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
              <g className="bl-pop-inner-right">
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
              <g className="bl-pop-center">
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

            {/* Base cradle arc forming the resting lotus base */}
            <path
              className="bl-cradle-line"
              d="M40 99C62 105 118 105 140 99"
              strokeWidth="2.4"
              strokeOpacity="0.95"
            />
          </g>

          {/* Front-view horizontal closed book (bottom cover, page block, and hinged top cover lifting up) */}
          <g className="bl-front-book">
            {/* Bottom cover board */}
            <path
              d="M28 94 L152 94 L148 100 L32 100 Z"
              fill="#4A1D3F"
              stroke="#B8893B"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Stacked white/cream pages visible from front edge */}
            <rect
              x="33"
              y="81"
              width="114"
              height="13"
              rx="1.5"
              fill="#FFFFFF"
              stroke="#C9BFA9"
              strokeWidth="1.3"
            />
            <line x1="36" y1="85" x2="144" y2="85" stroke="#DDD3C0" strokeWidth="1" />
            <line x1="36" y1="89" x2="144" y2="89" stroke="#DDD3C0" strokeWidth="1" />
            <line x1="90" y1="82" x2="90" y2="93" stroke="#E5DBC7" strokeWidth="1.2" />

            {/* Top cover hinged at the back edge (y=75) that lifts UP open */}
            <g transform="translate(90, 75)">
              <g className="bl-top-cover-lid">
                <g transform="translate(-90, -75)">
                  <path
                    d="M26 75 L154 75 L152 81 L28 81 Z"
                    fill="#4A1D3F"
                    stroke="#B8893B"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  {/* Brass clasp / emblem notch on front edge of top cover */}
                  <rect x="82" y="76" width="16" height="4" rx="1" fill="#E8CFA0" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
};
