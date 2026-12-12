import { describe, expect, it, vi } from 'vitest';
import { OpuStateMachine } from '../stateMachine.ts';

describe('OPU Application State Machine', () => {
  it('allows valid lifecycle transitions and emits notifications', () => {
    const fsm = new OpuStateMachine('sleeping');
    const seen: string[] = [];
    fsm.subscribe((ev) => seen.push(`${ev.from}->${ev.to}`));

    expect(fsm.transition('idle')).toBe(true);
    expect(fsm.transition('listening')).toBe(true);
    expect(fsm.transition('thinking')).toBe(true);
    expect(fsm.transition('speaking')).toBe(true);
    expect(fsm.transition('interrupted')).toBe(true);
    expect(fsm.transition('listening')).toBe(true);
    expect(fsm.transition('idle')).toBe(true);

    expect(seen).toEqual([
      'sleeping->idle',
      'idle->listening',
      'listening->thinking',
      'thinking->speaking',
      'speaking->interrupted',
      'interrupted->listening',
      'listening->idle',
    ]);
  });

  it('rejects illegal transitions cleanly without throwing', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fsm = new OpuStateMachine('sleeping');

    expect(fsm.canTransition('thinking')).toBe(false);
    expect(fsm.transition('thinking')).toBe(false);
    expect(fsm.getState()).toBe('sleeping');

    fsm.transition('idle');
    expect(fsm.transition('interrupted')).toBe(false);
    expect(fsm.getState()).toBe('idle');

    warnSpy.mockRestore();
  });
});
