import { Download, RefreshCw, Smartphone, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swInitialized = false;
const updateListeners = new Set<(available: boolean) => void>();
let updateAvailableFlag = false;

export function initServiceWorkerRegistration(): void {
  if (swInitialized || typeof window === 'undefined') return;
  swInitialized = true;
  try {
    updateSwFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        updateAvailableFlag = true;
        for (const cb of updateListeners) cb(true);
      },
      onOfflineReady() {
        // Silent; offline fallback ready
      },
    });
  } catch {
    // Ignore SW errors in unsupported contexts
  }
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return online;
}

export function useServiceWorkerUpdate() {
  const [available, setAvailable] = useState(updateAvailableFlag);

  useEffect(() => {
    initServiceWorkerRegistration();
    const cb = (val: boolean) => setAvailable(val);
    updateListeners.add(cb);
    return () => {
      updateListeners.delete(cb);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    if (updateSwFn) {
      await updateSwFn(true);
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  return { updateAvailable: available, applyUpdate };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });

  const isIosSafari =
    typeof navigator !== 'undefined' &&
    /iP(hone|ad|od)/.test(navigator.userAgent) &&
    !/CriOS|FxiOS/.test(navigator.userAgent);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstalled(true);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    canInstallPrompt: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    isIosSafari: isIosSafari && !isInstalled,
    promptInstall,
  };
}

export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-950/75 px-2.5 py-1 text-[11px] font-medium text-amber-200 backdrop-blur-md">
      <WifiOff className="h-3.5 w-3.5" />
      Offline Mode
    </span>
  );
}

export function PWAInstallButton() {
  const { canInstallPrompt, isIosSafari, promptInstall } = usePWAInstall();
  const [showIosTip, setShowIosTip] = useState(false);

  if (!canInstallPrompt && !isIosSafari) return null;

  if (canInstallPrompt) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30 transition-colors"
      >
        <Download className="h-3.5 w-3.5" />
        Install OPU App
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowIosTip((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-cyan-200 hover:border-cyan-400"
      >
        <Smartphone className="h-3.5 w-3.5" />
        Add to Home
      </button>
      {showIosTip && (
        <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-cyan-500/40 bg-slate-950/95 p-3 text-[11px] text-slate-200 shadow-xl z-50">
          Tap the Safari <strong className="text-cyan-300">Share</strong> icon, then choose{' '}
          <strong className="text-cyan-300">Add to Home Screen</strong> for fullscreen mode.
        </div>
      )}
    </div>
  );
}

export function ServiceWorkerUpdateBanner() {
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate();
  if (!updateAvailable) return null;
  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg border border-cyan-400/60 bg-slate-950/95 px-4 py-2 text-xs text-slate-100 shadow-lg backdrop-blur-md">
      <span>New version available</span>
      <button
        type="button"
        onClick={() => void applyUpdate()}
        className="inline-flex items-center gap-1 rounded bg-cyan-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-cyan-400"
      >
        <RefreshCw className="h-3 w-3" />
        Refresh
      </button>
    </div>
  );
}
