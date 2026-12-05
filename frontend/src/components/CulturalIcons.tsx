import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

/** Earthen diya lamp icon for Traditions */
export const DiyaIcon: React.FC<IconProps> = ({ size = 22, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3C13.6 5.2 14.2 6.8 14.2 8C14.2 9.2 13.2 10.2 12 10.2C10.8 10.2 9.8 9.2 9.8 8C9.8 6.8 10.4 5.2 12 3Z"
      stroke="#B8893B"
      strokeWidth="1.6"
      fill="#D46B1E"
      fillOpacity="0.16"
    />
    <path
      d="M3.5 13.2C5.2 17.3 8.3 19.2 12 19.2C15.7 19.2 18.8 17.3 20.5 13.2H3.5Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M6.5 15.8C8.3 16.5 15.7 16.5 17.5 15.8" stroke="#B8893B" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M8.5 21H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Bound palm-leaf pothi manuscript icon for Ancient Texts */
export const PothiIcon: React.FC<IconProps> = ({ size = 22, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="6" width="18" height="4.5" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
    <rect x="3" y="12.5" width="18" height="4.5" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 5.2V18.2" stroke="#B8893B" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M16 5.2V18.2" stroke="#B8893B" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="8" cy="19.3" r="1" fill="#B8893B" />
    <circle cx="16" cy="19.3" r="1" fill="#B8893B" />
  </svg>
);

/** Carved temple arch & hanging lamp icon for Ask the Guide */
export const TempleArchIcon: React.FC<IconProps> = ({ size = 22, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4.5 20V11.5C4.5 7.2 7.8 4 12 4C16.2 4 19.5 7.2 19.5 11.5V20"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path d="M12 4V9.5" stroke="#B8893B" strokeWidth="1.5" />
    <path
      d="M9.5 14C9.5 11.8 10.6 10.3 12 10.3C13.4 10.3 14.5 11.8 14.5 14H9.5Z"
      stroke="#B8893B"
      strokeWidth="1.5"
      fill="#B8893B"
      fillOpacity="0.16"
    />
    <path d="M3 20H21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/** Traditional balance scales with lotus fulcrum for Today's Debate */
export const ScalesLotusIcon: React.FC<IconProps> = ({ size = 22, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 4V19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M5 7.5H19" stroke="#B8893B" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M5 7.5L3 13.5H7L5 7.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M19 7.5L17 13.5H21L19 7.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    <circle cx="12" cy="7.5" r="1.6" fill="#B8893B" />
    <path d="M8.5 19.5H15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
