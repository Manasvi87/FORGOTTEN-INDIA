import React from 'react';

interface LotusLogoProps {
  className?: string;
}

export const LotusLogo: React.FC<LotusLogoProps> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 180 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lotusBrightStroke" x1="16" y1="12" x2="164" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE6A6" />
          <stop offset="50%" stopColor="#E9B85B" />
          <stop offset="100%" stopColor="#F8D882" />
        </linearGradient>
        <linearGradient id="lotusInnerFill" x1="90" y1="12" x2="90" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE6A6" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#D48B32" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      <g stroke="url(#lotusBrightStroke)" strokeLinejoin="round" strokeLinecap="round">
        {/* Center primary petal */}
        <path
          d="M90 10C75 34 73 66 90 92C107 66 105 34 90 10Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="3.4"
        />
        <path
          d="M90 22C83 44 83 68 90 88C97 68 97 44 90 22Z"
          strokeWidth="1.5"
          strokeOpacity="0.7"
        />

        {/* Inner left & right petals */}
        <path
          d="M90 92C65 78 52 50 56 26C73 36 84 60 90 92Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="3.1"
        />
        <path
          d="M90 92C115 78 128 50 124 26C107 36 96 60 90 92Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="3.1"
        />

        {/* Middle left & right petals */}
        <path
          d="M88 94C54 88 30 66 28 40C51 43 72 64 88 94Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="2.9"
        />
        <path
          d="M92 94C126 88 150 66 152 40C129 43 108 64 92 94Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="2.9"
        />

        {/* Outer lower petals */}
        <path
          d="M85 96C48 99 20 84 10 64C35 61 62 74 85 96Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="2.7"
        />
        <path
          d="M95 96C132 99 160 84 170 64C145 61 118 74 95 96Z"
          fill="url(#lotusInnerFill)"
          strokeWidth="2.7"
        />

        {/* Base cradle arc */}
        <path d="M40 99C62 105 118 105 140 99" strokeWidth="2.3" strokeOpacity="0.9" />
      </g>
    </svg>
  );
};
