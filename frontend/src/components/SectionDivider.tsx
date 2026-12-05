import React from 'react';

export const SectionDivider: React.FC = () => {
  return (
    <div className="section-divider" aria-hidden="true">
      <span className="section-divider-line" />
      <span className="section-divider-ornament">
        <svg width="28" height="14" viewBox="0 0 28 14" fill="none">
          <path
            d="M14 1L17.5 7L14 13L10.5 7L14 1Z"
            stroke="#B8893B"
            strokeWidth="1.3"
          />
          <circle cx="4" cy="7" r="1.5" fill="#B8893B" />
          <circle cx="24" cy="7" r="1.5" fill="#B8893B" />
        </svg>
      </span>
      <span className="section-divider-line" />
    </div>
  );
};
