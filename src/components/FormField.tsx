import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

/**
 * Enforces FreelanceHub's strict vertical form standard:
 * Every form field renders its label directly ABOVE the input box.
 */
export function FormField({ label, htmlFor, error, hint, required, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-neutral-900 tracking-tight"
      >
        {label}
        {required && <span className="text-purple-700 ml-1" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-neutral-500 leading-relaxed">{hint}</p>}
      <AnimatePresence mode="wait">
        {error && (
          <motion.p
            key={error}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="text-xs font-medium text-red-700"
            role="alert"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export const inputClassName =
  'w-full h-11 px-3.5 text-sm text-neutral-900 bg-white border border-neutral-300 rounded-lg placeholder:text-neutral-400 transition-all duration-150 focus:border-purple-700 focus:ring-3 focus:ring-purple-700/15 focus:outline-none';

export const selectClassName =
  'w-full h-11 px-3.5 text-sm text-neutral-900 bg-white border border-neutral-300 rounded-lg transition-all duration-150 focus:border-purple-700 focus:ring-3 focus:ring-purple-700/15 focus:outline-none';

export const textareaClassName =
  'w-full p-3.5 text-sm text-neutral-900 bg-white border border-neutral-300 rounded-lg placeholder:text-neutral-400 transition-all duration-150 focus:border-purple-700 focus:ring-3 focus:ring-purple-700/15 focus:outline-none leading-relaxed';
