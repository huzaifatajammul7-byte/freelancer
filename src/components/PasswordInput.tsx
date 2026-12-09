import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { inputClassName } from './FormField';

type PasswordInputProps = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * Password field with an inline show/hide toggle. Renders the standard
 * FreelanceHub input styling so it can be dropped into any FormField.
 */
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const label = visible ? 'Hide password' : 'Show password';

  return (
    <div className="relative w-full">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${inputClassName} pr-11 ${className ?? ''}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        className="absolute inset-y-0 right-0 flex items-center justify-center w-11 text-neutral-500 hover:text-neutral-900 transition-colors"
      >
        {visible ? (
          <EyeOff className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Eye className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
