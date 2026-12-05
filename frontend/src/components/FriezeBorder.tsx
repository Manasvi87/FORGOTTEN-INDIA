import React from 'react';

interface FriezeBorderProps {
  position?: 'top' | 'bottom';
  subtle?: boolean;
}

/**
 * Quiet single-color woodblock/temple-petal line trim in muted brass,
 * echoing traditional Indian manuscript and architectural friezes.
 */
export const FriezeBorder: React.FC<FriezeBorderProps> = ({
  position = 'top',
  subtle = false,
}) => {
  return (
    <div
      className={`frieze-border frieze-border--${position} ${subtle ? 'frieze-border--subtle' : ''}`}
      aria-hidden="true"
    />
  );
};
