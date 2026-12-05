import React, { useEffect, useState } from 'react';

interface LoadingSplashProps {
  onFinished?: () => void;
}

export const LoadingSplash: React.FC<LoadingSplashProps> = ({ onFinished }) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const holdMs = prefersReducedMotion ? 500 : 2150;
    const totalMs = prefersReducedMotion ? 800 : 2600;

    const fadeTimer = window.setTimeout(() => setFadingOut(true), holdMs);
    const doneTimer = window.setTimeout(() => onFinished?.(), totalMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinished]);

  return (
    <div
      className={`splash-overlay ${fadingOut ? 'splash-overlay--fading' : ''}`}
      role="status"
      aria-label="Loading Forgotten India"
    >
      <div className="splash-logo-stage">
        <svg
          viewBox="0 0 180 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="splash-book-lotus-svg"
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
              <stop offset="0%" stopColor="#6D335D" />
              <stop offset="45%" stopColor="#9E6E24" />
              <stop offset="100%" stopColor="#4A1D3F" />
            </linearGradient>
            <linearGradient
              id="splashLotusFill"
              x1="90"
              y1="12"
              x2="90"
              y2="98"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#E9B85B" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#4A1D3F" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          <g stroke="url(#splashLotusStroke)" strokeLinejoin="round" strokeLinecap="round">
            {/* Outer lower petals (front-view closed book covers opening left & right) */}
            <g transform="translate(90, 96)">
              <g className="bl-outer-left">
                <g transform="translate(-90, -96)">
                  <path
                    d="M85 96C48 99 20 84 10 64C35 61 62 74 85 96Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.7"
                  />
                </g>
              </g>
            </g>
            <g transform="translate(90, 96)">
              <g className="bl-outer-right">
                <g transform="translate(-90, -96)">
                  <path
                    d="M95 96C132 99 160 84 170 64C145 61 118 74 95 96Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.7"
                  />
                </g>
              </g>
            </g>

            {/* Middle left & right petals (outer pages fanning open from front-view book) */}
            <g transform="translate(90, 96)">
              <g className="bl-mid-left">
                <g transform="translate(-90, -96)">
                  <path
                    d="M88 94C54 88 30 66 28 40C51 43 72 64 88 94Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.9"
                  />
                </g>
              </g>
            </g>
            <g transform="translate(90, 96)">
              <g className="bl-mid-right">
                <g transform="translate(-90, -96)">
                  <path
                    d="M92 94C126 88 150 66 152 40C129 43 108 64 92 94Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="2.9"
                  />
                </g>
              </g>
            </g>

            {/* Inner left & right petals (inner turning pages opening out of spine) */}
            <g transform="translate(90, 96)">
              <g className="bl-inner-left">
                <g transform="translate(-90, -96)">
                  <path
                    d="M90 92C65 78 52 50 56 26C73 36 84 60 90 92Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="3.1"
                  />
                </g>
              </g>
            </g>
            <g transform="translate(90, 96)">
              <g className="bl-inner-right">
                <g transform="translate(-90, -96)">
                  <path
                    d="M90 92C115 78 128 50 124 26C107 36 96 60 90 92Z"
                    fill="url(#splashLotusFill)"
                    strokeWidth="3.1"
                  />
                </g>
              </g>
            </g>

            {/* Front-view upright closed-book fore-edge & spine lines that open into the center petal */}
            <g transform="translate(90, 96)">
              <g className="bl-center-petal">
                <g transform="translate(-90, -96)">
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

            {/* Front-view closed book front-edge silhouette that dissolves as pages open */}
            <g transform="translate(90, 96)">
              <g className="bl-closed-spine">
                <g transform="translate(-90, -96)">
                  <rect
                    x="81"
                    y="15"
                    width="18"
                    height="78"
                    rx="3"
                    fill="#FAF7F2"
                    stroke="#4A1D3F"
                    strokeWidth="2.4"
                  />
                  <line x1="86" y1="20" x2="86" y2="89" stroke="#B8893B" strokeWidth="1.2" />
                  <line x1="90" y1="18" x2="90" y2="91" stroke="#4A1D3F" strokeWidth="1.4" />
                  <line x1="94" y1="20" x2="94" y2="89" stroke="#B8893B" strokeWidth="1.2" />
                </g>
              </g>
            </g>

            {/* Base cradle arc (tight book base widening into the lotus cradle) */}
            <g transform="translate(90, 99)">
              <g className="bl-cradle-base">
                <g transform="translate(-90, -99)">
                  <path d="M40 99C62 105 118 105 140 99" strokeWidth="2.4" strokeOpacity="0.95" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
};
