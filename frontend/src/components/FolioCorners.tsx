import React from 'react';

/**
 * Adds four subtle 14px brass L-corner brackets inside manuscript/shloka cards.
 */
export const FolioCorners: React.FC = () => {
  return (
    <div className="folio-corners" aria-hidden="true">
      <span className="folio-corner folio-corner--tl" />
      <span className="folio-corner folio-corner--tr" />
      <span className="folio-corner folio-corner--bl" />
      <span className="folio-corner folio-corner--br" />
    </div>
  );
};
