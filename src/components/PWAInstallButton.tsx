import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'full'
            ? 'w-full h-11 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0'
            : 'h-9 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        Installer sur Android
      </button>
    );
  }

  if (isIOS || variant === 'full') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'full'
              ? 'w-full h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-sm font-medium text-zinc-100 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0'
              : 'h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Smartphone className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          Installer l'app
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-sm rounded-2xl bg-[#14151A] border border-white/[0.1] p-6 space-y-4">
              <h3 className="text-lg font-semibold text-white">Installer FocusPro sur votre appareil</h3>
              <div className="text-sm text-zinc-300 space-y-2 leading-relaxed">
                {isIOS ? (
                  <>
                    <p>1. Touchez le bouton <strong>Partager</strong> dans Safari.</p>
                    <p>2. Sélectionnez <strong>Sur l'écran d'accueil</strong>.</p>
                  </>
                ) : (
                  <>
                    <p>1. Ouvrez le menu <strong>⋮</strong> de Chrome sur Android.</p>
                    <p>2. Touchez <strong>Ajouter à l'écran d'accueil</strong> ou <strong>Installer l'application</strong> pour exécuter FocusPro hors ligne en plein écran.</p>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full h-11 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white transition-colors"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
