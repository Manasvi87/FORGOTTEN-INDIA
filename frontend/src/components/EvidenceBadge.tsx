import React from 'react';
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { useSiteLanguage } from '../i18n/LanguageContext';
import { UI_STRINGS } from '../i18n/uiStrings';

export type ClaimEvidenceLevel = 'Supported' | 'Uncertain' | 'Unsupported';

interface EvidenceBadgeProps {
  level: ClaimEvidenceLevel;
  labelOverride?: string;
}

export const EvidenceBadge: React.FC<EvidenceBadgeProps> = ({ level, labelOverride }) => {
  const { lang } = useSiteLanguage();
  const ev = UI_STRINGS[lang].evidence;

  if (level === 'Supported') {
    return (
      <span className="ev-badge ev-badge--supported">
        <CheckCircle2 size={12} />
        {labelOverride ?? ev.supported}
      </span>
    );
  }
  if (level === 'Uncertain') {
    return (
      <span className="ev-badge ev-badge--uncertain">
        <HelpCircle size={12} />
        {labelOverride ?? ev.uncertain}
      </span>
    );
  }
  return (
    <span className="ev-badge ev-badge--unsupported">
      <XCircle size={12} />
      {labelOverride ?? ev.unsupported}
    </span>
  );
};
