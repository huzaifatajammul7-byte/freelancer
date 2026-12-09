import React, { useEffect, useState } from 'react';
import { Download, Check, X } from 'lucide-react';
import { canInstall, isStandalone, promptInstall, subscribeInstall } from '../lib/pwa';

interface InstallAppButtonProps {
  mobile?: boolean;
  onNavigate?: () => void;
}

export function InstallAppButton({ mobile = false, onNavigate }: InstallAppButtonProps) {
  const [promptReady, setPromptReady] = useState(canInstall);
  const [visible, setVisible] = useState(() => !isStandalone());
  const [installed, setInstalled] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => subscribeInstall(setPromptReady), []);

  useEffect(() => {
    const handleInstalled = () => {
      setInstalled(true);
      setShowHint(false);
      setTimeout(() => setVisible(false), 2500);
    };
    window.addEventListener('appinstalled', handleInstalled);
    return () => window.removeEventListener('appinstalled', handleInstalled);
  }, []);

  if (!visible) return null;

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  const handleClick = async () => {
    if (installed) return;
    if (promptReady) {
      const accepted = await promptInstall();
      if (accepted) {
        setInstalled(true);
        setTimeout(() => setVisible(false), 2500);
      } else {
        setShowHint(true);
      }
      onNavigate?.();
      return;
    }
    setShowHint((open) => !open);
  };

  const buttonClassName = mobile
    ? 'mt-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-purple-800 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors'
    : 'fh-btn inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-purple-800 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={handleClick} title="Install FreelanceHub as an app" className={buttonClassName}>
        {installed ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
        <span>{installed ? 'Installed' : 'Install app'}</span>
      </button>

      {showHint && (
        <div className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div className="w-full max-w-md bg-white border border-neutral-200 shadow-xl rounded-xl p-4 fh-animate-fade-in">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-neutral-900">Install FreelanceHub as an app</p>
                <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                  {isIos
                    ? 'Safari me Share (⬆️) button dabaein, phir "Add to Home Screen" chunein — app home screen par aa jayega.'
                    : 'Browser ke menu (⋮) me "Install app" ya "Install page as app" chunein — FreelanceHub desktop/mobile app ki tarah khul jayega.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHint(false)}
                className="p-1.5 text-neutral-500 hover:text-neutral-900 transition-colors shrink-0"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
