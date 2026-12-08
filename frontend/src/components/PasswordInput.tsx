import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useSiteLanguage } from '../i18n/LanguageContext';

type PasswordInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * Password field with an accessible inline eye toggle button.
 * Intended only for primary password entry inputs (not confirm-password re-entry boxes).
 */
export const PasswordInput: React.FC<PasswordInputProps> = ({ className = '', ...props }) => {
  const { lang } = useSiteLanguage();
  const [visible, setVisible] = useState(false);

  const label = visible
    ? lang === 'hi'
      ? 'पासवर्ड छिपाएँ'
      : 'Hide password'
    : lang === 'hi'
    ? 'पासवर्ड देखें'
    : 'Show password';

  return (
    <div className="password-input-wrap">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={className}
      />
      <button
        type="button"
        className="password-toggle-btn"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={label}
        aria-pressed={visible}
        title={label}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
};
