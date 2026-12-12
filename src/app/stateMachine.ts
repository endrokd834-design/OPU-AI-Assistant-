export type OpuAppState =
  | 'sleeping'
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'interrupted';

const ALLOWED_TRANSITIONS: Record<OpuAppState, readonly OpuAppState[]> = {
  sleeping: ['idle', 'listening', 'speaking'],
  idle: ['listening', 'thinking', 'speaking', 'sleeping'],
  listening: ['thinking', 'speaking', 'idle', 'interrupted', 'sleeping'],
  thinking: ['speaking', 'idle', 'interrupted', 'listening'],
  speaking: ['idle', 'interrupted', 'listening', 'thinking'],
  interrupted: ['listening', 'idle', 'thinking'],
};

export interface StateChangeEvent {
  from: OpuAppState;
  to: OpuAppState;
  reason?: string;
}

export class OpuStateMachine {
  private current: OpuAppState;
  private readonly listeners = new Set<(ev: StateChangeEvent) => void>();

  constructor(initial: OpuAppState = 'sleeping') {
    this.current = initial;
  }

  public getState(): OpuAppState {
    return this.current;
  }

  public canTransition(next: OpuAppState): boolean {
    if (this.current === next) return true;
    return ALLOWED_TRANSITIONS[this.current].includes(next);
  }

  public transition(next: OpuAppState, reason?: string): boolean {
    if (this.current === next) return true;
    if (!this.canTransition(next)) {
      console.warn(
        `[OPU FSM] Ignored illegal state transition: "${this.current}" -> "${next}"${reason ? ` (${reason})` : ''}`
      );
      return false;
    }
    const prev = this.current;
    this.current = next;
    const ev: StateChangeEvent = { from: prev, to: next, reason };
    for (const cb of this.listeners) {
      cb(ev);
    }
    return true;
  }

  public subscribe(cb: (ev: StateChangeEvent) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}
