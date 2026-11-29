// AI 记忆：DeepSeek 每次接入都会读到这份记忆（玩家的偏好、做过的改动、反馈），省得每次重复说。
// 只存在本机，可以查看、删除单条、手动添加、全部清除，或者暂时关闭。
export interface MemoryNote {
  t: string;
  /** user = 玩家手动写的，auto = 游戏自动记的（反馈、应用的修改），ai = DeepSeek 自己要求记住的 */
  src: 'user' | 'auto' | 'ai';
  at: number;
}
interface MemoryData {
  on: boolean;
  notes: MemoryNote[];
}

const KEY = 'hdqx-ai-memory-v1';
const OLD_MEMO = 'hdqx-ai-memo-v1';
export const MEMORY_MAX = 40;

function load(): MemoryData {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as MemoryData | null;
    if (d && Array.isArray(d.notes)) return d;
    // 旧版只记挑战反馈：搬过来
    const old = JSON.parse(localStorage.getItem(OLD_MEMO) ?? '[]') as string[];
    return { on: true, notes: (Array.isArray(old) ? old : []).map((t) => ({ t: String(t), src: 'auto' as const, at: Date.now() })) };
  } catch {
    return { on: true, notes: [] };
  }
}
function save(d: MemoryData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    localStorage.removeItem(OLD_MEMO);
  } catch {
    /* 存储不可用 */
  }
}

export const memoryNotes = () => load().notes;
export const memoryOn = () => load().on;
export function setMemoryOn(on: boolean) {
  const d = load();
  d.on = on;
  save(d);
}

/** 记一条（同样的内容不重复记，超过上限时丢掉最旧的自动记录） */
export function remember(t: string, src: MemoryNote['src'] = 'auto') {
  const text = t.replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!text) return;
  const d = load();
  d.notes = d.notes.filter((n) => n.t !== text);
  d.notes.push({ t: text, src, at: Date.now() });
  while (d.notes.length > MEMORY_MAX) {
    const i = d.notes.findIndex((n) => n.src !== 'user');
    d.notes.splice(i < 0 ? 0 : i, 1);
  }
  save(d);
}
export function forget(i: number) {
  const d = load();
  d.notes.splice(i, 1);
  save(d);
}
export function clearMemory() {
  save({ on: load().on, notes: [] });
}

/** 加在每次发给 DeepSeek 的系统提示词后面 */
export function memoryPrompt(): string {
  const d = load();
  if (!d.on || !d.notes.length) return '';
  const tag = { user: '玩家', auto: '记录', ai: '你记下的' } as const;
  return `\n\n## 长期记忆（之前和这位玩家合作时记下的，请参考，不用再问）\n${d.notes.map((n) => `- [${tag[n.src]}] ${n.t}`).join('\n')}\n如果这次对话里有值得以后记住的新信息（玩家的偏好、难度感受、不喜欢的东西），在 JSON 里加 "remember":["一句话", ...]（最多 3 条，每条 40 字内）。`;
}

/** 从模型回复的 JSON 里取出要记住的内容 */
export function absorbRemember(j: unknown) {
  const r = (j as { remember?: unknown } | null)?.remember;
  if (!Array.isArray(r)) return;
  for (const x of r.slice(0, 3)) if (typeof x === 'string') remember(x.slice(0, 60), 'ai');
}
