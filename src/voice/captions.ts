import type { OpuLang } from './langDetect.ts';

export interface CaptionState {
  opuText: string;
  opuLang: OpuLang;
  interimUserText: string;
  enabled: boolean;
  missingVoiceNotice: string | null;
}

export class CaptionManager {
  private state: CaptionState = {
    opuText: '',
    opuLang: 'en',
    interimUserText: '',
    enabled: false,
    missingVoiceNotice: null,
  };
  private userOverrideEnabled: boolean | null = null;
  private clearTimer: number | null = null;
  private readonly listeners = new Set<(s: CaptionState) => void>();

  public getState(): CaptionState {
    return { ...this.state };
  }

  public setUserEnabled(on: boolean): void {
    this.userOverrideEnabled = on;
    this.state.enabled = on;
    this.emit();
  }

  public syncAutoDefault(hasMatchingVoice: boolean): void {
    if (this.userOverrideEnabled === null) {
      this.state.enabled = !hasMatchingVoice;
      this.emit();
    }
  }

  public showMissingVoiceNotice(msg: string | null): void {
    this.state.missingVoiceNotice = msg;
    this.emit();
  }

  public setOpuCaption(text: string, lang: OpuLang, autoHideMs = 4500): void {
    if (this.clearTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
    this.state.opuText = text;
    this.state.opuLang = lang;
    this.emit();

    if (autoHideMs > 0 && text && typeof window !== 'undefined') {
      this.clearTimer = window.setTimeout(() => {
        this.state.opuText = '';
        this.emit();
      }, autoHideMs);
    }
  }

  public setUserInterim(text: string): void {
    this.state.interimUserText = text;
    this.emit();
  }

  public clearAll(): void {
    if (this.clearTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
    this.state.opuText = '';
    this.state.interimUserText = '';
    this.emit();
  }

  public subscribe(cb: (s: CaptionState) => void): () => void {
    this.listeners.add(cb);
    cb(this.getState());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    const snap = this.getState();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }
}
