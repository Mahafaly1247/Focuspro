import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Code2, Download, HardDrive, Lock, Shield, Smartphone, Trash2 } from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { FocusProState, StrictUnlockMethod } from '../types';
import { ANDROID_KOTLIN_BUNDLE, ANDROID_MANIFEST_SNIPPET } from '../utils/androidNativeCode';
import {
  getNotificationPermissionStatus,
  requestSystemNotificationsPermission,
  sendSystemNotification,
} from '../utils/notifications';

interface SettingsScreenProps {
  state: FocusProState;
  onUpdateSettings: (partial: Partial<FocusProState['settings']>) => void;
  onUpdateStrictSettings: (partial: Partial<FocusProState['strict']>) => void;
  onResetAllData: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  state,
  onUpdateSettings,
  onUpdateStrictSettings,
  onResetAllData,
}) => {
  const [notifStatus, setNotifStatus] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionStatus()
  );
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [showAndroidCode, setShowAndroidCode] = useState(false);

  useEffect(() => {
    if (navigator.storage?.persisted) {
      navigator.storage.persisted().then(setStoragePersisted).catch(() => {});
    }
  }, []);

  const handleRequestNotifications = async () => {
    const res = await requestSystemNotificationsPermission();
    setNotifStatus(res);
    onUpdateSettings({ notificationsPermissionAsked: true });
    if (res === 'granted') {
      sendSystemNotification(
        'FocusPro — Notifications actives',
        'Vous serez averti dès qu\'une limite d\'application est atteinte.',
        'focuspro-test'
      );
    }
  };

  const handleRequestPersistentStorage = async () => {
    if (navigator.storage?.persist) {
      const granted = await navigator.storage.persist();
      setStoragePersisted(granted);
    }
  };

  const handleDownloadAndroidBridge = () => {
    const content = `${ANDROID_MANIFEST_SNIPPET}\n\n/* ========================================= */\n\n${ANDROID_KOTLIN_BUNDLE}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FocusPro-Android-Native-Bridge.kt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Daily Goal & Alerts */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-white">Objectifs & Alertes</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Définissez votre objectif quotidien et la manière dont FocusPro réagit aux dépassements.
          </p>
        </div>

        <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-white">Objectif quotidien maximum</span>
            <span className="font-mono-num font-semibold text-violet-400">
              {Math.floor(state.settings.dailyGoalMinutes / 60)} h{' '}
              {String(state.settings.dailyGoalMinutes % 60).padStart(2, '0')} min
            </span>
          </div>
          <input
            type="range"
            min={60}
            max={480}
            step={15}
            value={state.settings.dailyGoalMinutes}
            onChange={(e) => onUpdateSettings({ dailyGoalMinutes: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </div>

        <div className="divide-y divide-white/[0.06]">
          {[
            {
              key: 'notifyAt80Percent' as const,
              title: 'Alerte préventive à 80 % de la limite',
              desc: 'Envoie une notification avant de bloquer une application.',
              val: state.settings.notifyAt80Percent,
            },
            {
              key: 'notifyAtLimit' as const,
              title: 'Notification quand la limite est atteinte',
              desc: 'Signale le dépassement exact du quota quotidien.',
              val: state.settings.notifyAtLimit,
            },
            {
              key: 'autoBlockOnLimit' as const,
              title: 'Blocage automatique dès la limite atteinte',
              desc: 'Verrouille l\'application jusqu\'à minuit lorsque son quota est épuisé.',
              val: state.settings.autoBlockOnLimit,
            },
            {
              key: 'soundAlertsEnabled' as const,
              title: 'Signaux sonores discrets',
              desc: 'Joue une tonalité douce à la fin des sessions et aux limites.',
              val: state.settings.soundAlertsEnabled,
            },
          ].map((item) => (
            <label
              key={item.key}
              className="py-3.5 flex items-center justify-between gap-4 cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-white">{item.title}</p>
                <p className="text-xs text-zinc-400 mt-0.5">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={item.val}
                onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                className="w-5 h-5 accent-violet-500 shrink-0"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Strict Mode Preferences */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-rose-400" />
          <h3 className="text-base sm:text-lg font-semibold text-white">Méthode de vérification du Mode Strict</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: 'challenge_phrase',
                title: 'Phrase + délai',
                desc: 'Attente obligatoire et recopie manuelle.',
              },
              {
                id: 'pin',
                title: 'Code PIN',
                desc: 'Code à 4 chiffres configuré localement.',
              },
              {
                id: 'timer_lock',
                title: 'Verrouillage strict',
                desc: 'Impossible à annuler avant la fin.',
              },
            ] as Array<{ id: StrictUnlockMethod; title: string; desc: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateStrictSettings({ method: opt.id })}
              className={`p-4 rounded-2xl border text-left transition-colors ${
                state.strict.method === opt.id
                  ? 'bg-rose-600/15 border-rose-500/50 text-white'
                  : 'bg-[#09090B] border-white/[0.08] text-zinc-400 hover:text-white'
              }`}
            >
              <p className="text-sm font-semibold">{opt.title}</p>
              <p className="text-xs text-zinc-400 mt-1">{opt.desc}</p>
            </button>
          ))}
        </div>

        {state.strict.method === 'pin' && (
          <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex items-center justify-between gap-4">
            <span className="text-xs text-zinc-300">Code PIN strict (4 à 6 chiffres)</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={state.strict.pinCode}
              onChange={(e) =>
                onUpdateStrictSettings({ pinCode: e.target.value.replace(/\D/g, '') })
              }
              className="w-28 h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-center font-mono-num text-white"
            />
          </div>
        )}
      </section>

      {/* Permissions & Android System Integration */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-white inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-violet-400" />
            Autorisations & Compatibilité Android
          </h3>
          <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
            FocusPro fonctionne hors ligne avec stockage local persistant (IndexedDB) et peut être installé sur votre écran d'accueil Android.
          </p>
        </div>

        <div className="space-y-3">
          {/* Web / PWA Notifications Permission */}
          <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Bell className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-white">Notifications système (POST_NOTIFICATIONS)</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Statut :{' '}
                  {notifStatus === 'granted'
                    ? 'Accordée'
                    : notifStatus === 'denied'
                      ? 'Refusée dans le navigateur'
                      : notifStatus === 'unsupported'
                        ? 'Non supportée sur ce navigateur'
                        : 'En attente d\'autorisation'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              {notifStatus === 'granted' ? 'Tester une alerte' : 'Autoriser'}
            </button>
          </div>

          {/* Persistent Storage */}
          <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <HardDrive className="w-4 h-4 text-zinc-300 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-white">Stockage local persistant hors ligne</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Empêche Android/Chrome d'effacer vos limites et sessions après redémarrage ·{' '}
                  {storagePersisted ? 'Protégé' : 'Standard'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRequestPersistentStorage}
              className="h-10 px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              {storagePersisted ? 'Vérifié' : 'Protéger le stockage'}
            </button>
          </div>

          {/* Install on Android PWA */}
          <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">Installation autonome sur Android (PWA)</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Exécute FocusPro comme une application Android sans barre de navigateur et hors ligne.
              </p>
            </div>
            <PWAInstallButton />
          </div>

          {/* Android Native System Permissions Checklist + Kotlin Export */}
          <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-white">Pont natif Android (UsageStats & Accessibilité)</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Permissions système requises lors de la compilation en APK natif (Android Studio / Capacitor).
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAndroidCode((v) => !v)}
                  className="h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5"
                >
                  <Code2 className="w-3.5 h-3.5 text-violet-400" />
                  {showAndroidCode ? 'Masquer code' : 'Voir code Kotlin'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAndroidBridge}
                  className="h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-rose-400" />
                  Exporter .kt
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                {
                  key: 'usageAccessGrantedSim' as const,
                  label: 'Accès aux données d\'utilisation (PACKAGE_USAGE_STATS)',
                  val: state.settings.usageAccessGrantedSim,
                },
                {
                  key: 'accessibilityServiceGrantedSim' as const,
                  label: 'Service d\'accessibilité (BIND_ACCESSIBILITY_SERVICE)',
                  val: state.settings.accessibilityServiceGrantedSim,
                },
                {
                  key: 'overlayPermissionGrantedSim' as const,
                  label: 'Superposition d\'écran (SYSTEM_ALERT_WINDOW)',
                  val: state.settings.overlayPermissionGrantedSim,
                },
                {
                  key: 'bootPersistenceVerified' as const,
                  label: 'Restauration au démarrage (RECEIVE_BOOT_COMPLETED)',
                  val: state.settings.bootPersistenceVerified,
                },
              ].map((perm) => (
                <button
                  key={perm.key}
                  type="button"
                  onClick={() => onUpdateSettings({ [perm.key]: !perm.val })}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#131419] border border-white/[0.06] text-left"
                >
                  <span className="text-zinc-300 truncate">{perm.label}</span>
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${perm.val ? 'text-violet-400' : 'text-zinc-600'}`}
                  />
                </button>
              ))}
            </div>

            {showAndroidCode && (
              <pre className="mt-2 p-3.5 rounded-xl bg-black border border-white/[0.08] text-[11px] font-mono-num text-zinc-300 overflow-x-auto max-h-72">
                {`${ANDROID_MANIFEST_SNIPPET}\n\n${ANDROID_KOTLIN_BUNDLE}`}
              </pre>
            )}
          </div>
        </div>
      </section>

      {/* Privacy & 100% Free Guarantee + Reset */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-white">100 % gratuit, local et confidentiel</p>
            <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
              Aucun abonnement, aucun achat intégré, aucune publicité et aucune collecte de données. Toutes vos statistiques restent exclusivement sur votre appareil.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onResetAllData}
          className="h-10 px-4 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-xs font-semibold text-rose-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Réinitialiser
        </button>
      </section>
    </div>
  );
};
