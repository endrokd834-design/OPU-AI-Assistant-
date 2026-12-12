interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
}

/**
 * Keeps mobile screen awake during holographic conversation using Screen Wake Lock API,
 * re-acquiring smoothly when the tab returns from background.
 */
export class WakeLockManager {
  private sentinel: WakeLockSentinelLike | null = null;
  private shouldHold = false;
  private listenerAttached = false;

  private readonly onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && this.shouldHold) {
      void this.acquire();
    }
  };

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  }

  public async setActive(hold: boolean): Promise<void> {
    this.shouldHold = hold;
    if (hold) {
      if (!this.listenerAttached && typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibility);
        this.listenerAttached = true;
      }
      await this.acquire();
    } else {
      await this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    if (this.sentinel && !this.sentinel.released) return;
    try {
      const wl = (navigator as unknown as { wakeLock: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }).wakeLock;
      this.sentinel = await wl.request('screen');
    } catch {
      // Silently ignore when battery saver blocks wake lock
    }
  }

  private async release(): Promise<void> {
    if (this.sentinel) {
      try {
        await this.sentinel.release();
      } catch {
        // Ignore release error
      }
      this.sentinel = null;
    }
  }

  public destroy(): void {
    this.shouldHold = false;
    if (this.listenerAttached && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
      this.listenerAttached = false;
    }
    void this.release();
  }
}

export async function requestFullscreenSafe(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
      return true;
    }
  } catch {
    // Fullscreen may be disallowed in embedded preview iframe — ignore gracefully
  }
  return false;
}

export async function exitFullscreenSafe(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore
  }
}
