import type { ChatTurnMessage } from './schema.ts';

const STORAGE_KEY_MEMORY = 'opu_chat_memory_v1';
const MAX_ACTIVE_TURNS = 20;

interface PersistedMemory {
  turns: ChatTurnMessage[];
  summary: string;
}

export class BrainMemory {
  private turns: ChatTurnMessage[] = [];
  private summary = '';
  private persistEnabled = true;

  constructor(persistEnabled = true) {
    this.persistEnabled = persistEnabled;
    if (persistEnabled) {
      this.load();
    }
  }

  public addTurn(msg: ChatTurnMessage): void {
    this.turns.push({
      role: msg.role,
      content: msg.content.trim(),
      lang: msg.lang,
      timestamp: msg.timestamp ?? Date.now(),
    });

    while (this.turns.length > MAX_ACTIVE_TURNS) {
      const oldest = this.turns.shift();
      if (oldest) {
        const prefix = oldest.role === 'user' ? 'User' : 'OPU';
        const snippet = oldest.content.slice(0, 90).replace(/\s+/g, ' ');
        this.summary = this.summary
          ? `${this.summary}; ${prefix}: ${snippet}`.slice(-750)
          : `${prefix}: ${snippet}`;
      }
    }

    if (this.persistEnabled) {
      this.save();
    }
  }

  public getMessages(): ChatTurnMessage[] {
    return this.turns.map((t) => ({ ...t }));
  }

  public getSummary(): string {
    return this.summary;
  }

  public getTurnCount(): number {
    return this.turns.length;
  }

  public clearMemory(): void {
    this.turns = [];
    this.summary = '';
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(STORAGE_KEY_MEMORY);
      }
    } catch {
      // Ignore storage error
    }
  }

  private load(): void {
    try {
      if (typeof window === 'undefined') return;
      const raw = window.localStorage.getItem(STORAGE_KEY_MEMORY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedMemory>;
      if (Array.isArray(parsed.turns)) {
        this.turns = parsed.turns
          .filter(
            (t): t is ChatTurnMessage =>
              Boolean(t) &&
              (t.role === 'user' || t.role === 'assistant') &&
              typeof t.content === 'string'
          )
          .slice(-MAX_ACTIVE_TURNS);
      }
      if (typeof parsed.summary === 'string') {
        this.summary = parsed.summary.slice(0, 800);
      }
    } catch {
      // Ignore corrupt persisted memory
    }
  }

  private save(): void {
    try {
      if (typeof window === 'undefined') return;
      const payload: PersistedMemory = {
        turns: this.turns,
        summary: this.summary,
      };
      window.localStorage.setItem(STORAGE_KEY_MEMORY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }
}
