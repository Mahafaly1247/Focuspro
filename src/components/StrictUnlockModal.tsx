import React, { useEffect, useMemo, useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { StrictSettings } from '../types';
import { formatDigitalClock } from '../utils/storage';

interface StrictUnlockModalProps {
  isOpen: boolean;
  title: string;
  reason: string;
  strict: StrictSettings;
  lockEndsAtMs?: number | null;
  onSuccessUnlock: () => void;
  onClose: () => void;
}

const CHALLENGE_PHRASES = [
  'Je choisis volontairement d interrompre ma concentration',
  'Je reprends ma session juste apres cette verification',
  'Je confirme desactiver la protection stricte maintenant',
];

export const StrictUnlockModal: React.FC<StrictUnlockModalProps> = ({
  isOpen,
  title,
  reason,
  strict,
  lockEndsAtMs,
  onSuccessUnlock,
  onClose,
}) => {
  const [typedText, setTypedText] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [cooldownLeft, setCooldownLeft] = useState(strict.cooldownSeconds || 15);
  const [nowMs, setNowMs] = useState(Date.now());

  const targetPhrase = useMemo(() => {
    const idx = Math.floor(Math.random() * CHALLENGE_PHRASES.length);
    return CHALLENGE_PHRASES[idx];
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setTypedText('');
    setPinInput('');
    setErrorMsg('');
    setCooldownLeft(strict.cooldownSeconds || 15);
    setNowMs(Date.now());

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, strict.cooldownSeconds]);

  if (!isOpen) return null;

  const isTimerLocked = strict.method === 'timer_lock' && lockEndsAtMs && lockEndsAtMs > nowMs;
  const remainingLockSec = lockEndsAtMs ? Math.max(0, Math.ceil((lockEndsAtMs - nowMs) / 1000)) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isTimerLocked) {
      setErrorMsg('Verrouillage temporel actif : impossible de contourner avant la fin du minuteur.');
      return;
    }

    if (strict.method === 'pin') {
      if (pinInput.trim() !== strict.pinCode) {
        setErrorMsg('Code PIN incorrect.');
        return;
      }
      onSuccessUnlock();
      return;
    }

    if (cooldownLeft > 0) {
      setErrorMsg(`Veuillez patienter encore ${cooldownLeft} secondes.`);
      return;
    }

    if (typedText.trim().toLowerCase() !== targetPhrase.toLowerCase()) {
      setErrorMsg('La phrase recopiée ne correspond pas exactement.');
      return;
    }

    onSuccessUnlock();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="strict-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#14151A] border border-rose-500/30 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 id="strict-modal-title" className="text-lg font-semibold text-white">
                {title}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">{reason}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isTimerLocked ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl bg-[#09090B] border border-white/[0.08] p-5 text-center">
              <Lock className="w-6 h-6 text-rose-400 mx-auto mb-2" />
              <p className="text-xs text-zinc-400">Mode strict verrouillé jusqu'à expiration</p>
              <p className="text-3xl font-mono-num font-semibold text-white mt-2">
                {formatDigitalClock(remainingLockSec)}
              </p>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Le verrouillage temporel irréversible est activé dans vos réglages. Aucune désactivation anticipée n'est autorisée avant la fin du décompte.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium text-white transition-colors"
            >
              Rester concentré
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {strict.method === 'pin' ? (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">
                  Saisissez votre code PIN strict (4 chiffres)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••"
                  autoFocus
                  className="w-full h-12 rounded-xl bg-[#09090B] border border-white/[0.1] px-4 text-center text-xl font-mono-num tracking-[0.4em] text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#09090B] border border-white/[0.08] p-3.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-1.5">
                    <span>Délai de réflexion</span>
                    <span className="font-mono-num text-rose-400">
                      {cooldownLeft > 0 ? `${cooldownLeft} s` : 'Prêt'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-100 select-none leading-snug">
                    {targetPhrase}
                  </p>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Recopiez exactement la phrase ci-dessus (collage désactivé)
                  </label>
                  <input
                    type="text"
                    value={typedText}
                    onPaste={(e) => e.preventDefault()}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder="Recopiez la phrase..."
                    className="w-full h-11 rounded-xl bg-[#09090B] border border-white/[0.1] px-3.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white transition-colors"
              >
                Annuler et continuer
              </button>
              <button
                type="submit"
                disabled={strict.method !== 'pin' && cooldownLeft > 0}
                className="flex-1 h-11 rounded-xl bg-zinc-800 hover:bg-rose-600 disabled:opacity-40 disabled:hover:bg-zinc-800 text-sm font-medium text-zinc-200 hover:text-white transition-colors"
              >
                Déverrouiller
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
