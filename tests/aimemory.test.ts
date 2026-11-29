import { describe, expect, it, beforeEach } from 'vitest';
// 简单的 localStorage（测试环境没有浏览器）
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0 } as Storage;
import { absorbRemember, clearMemory, forget, memoryNotes, memoryPrompt, remember, setMemoryOn, MEMORY_MAX } from '../src/ui/aiMemory';

describe('AI memory', () => {
  beforeEach(() => localStorage.clear());
  it('remembers, dedups, caps, forgets, clears and can be turned off', () => {
    localStorage.setItem('hdqx-ai-memo-v1', JSON.stringify(['普通难度时说过：太难了']));
    expect(memoryNotes().length).toBe(1); // 旧版反馈搬过来
    remember('我喜欢燃烧流', 'user');
    remember('我喜欢燃烧流', 'user');
    expect(memoryNotes().length).toBe(2);
    absorbRemember({ remember: ['玩家觉得第 5 座太强', 42, '不喜欢冰冻'] });
    expect(memoryNotes().map((n) => n.src)).toEqual(['auto', 'user', 'ai', 'ai']);
    expect(memoryPrompt()).toContain('我喜欢燃烧流');
    setMemoryOn(false);
    expect(memoryPrompt()).toBe('');
    setMemoryOn(true);
    for (let i = 0; i < MEMORY_MAX + 5; i++) remember('自动 ' + i);
    expect(memoryNotes().length).toBe(MEMORY_MAX);
    expect(memoryNotes().some((n) => n.t === '我喜欢燃烧流')).toBe(true); // 手写的不会被挤掉
    forget(0);
    expect(memoryNotes().length).toBe(MEMORY_MAX - 1);
    clearMemory();
    expect(memoryNotes().length).toBe(0);
    expect(memoryPrompt()).toBe('');
  });
});
