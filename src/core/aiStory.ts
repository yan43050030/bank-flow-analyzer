// AI 故事：DeepSeek 写的新故事（1~5 章，每章剧情 + 首领），检查后替换故事模式的章节
import { PARTNER_MAP } from '../data/partners';
import { RELIC_MAP } from '../data/relics';
import { isTrait } from '../data/bossTraits';
import type { Chapter, StoryLine } from '../data/story';
import type { Race, Star } from './types';

export interface AiStory {
  title: string;
  summary: string;
  chapters: Chapter[];
}

const RACES: Race[] = ['beast', 'dragon', 'mech', 'plant', 'spirit'];
/** 可用的章节背景 */
export const STORY_BGS = ['bg_ch1', 'bg_ch2', 'bg_ch3', 'bg_ch4', 'bg_ch5', 'bg_map', 'bg_battle', 'bg_event', 'bg_shop', 'bg_title'];
const str = (v: unknown, n: number, d = '') => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d);

function lines(raw: unknown, max = 8): StoryLine[] {
  return (Array.isArray(raw) ? raw : [])
    .map((l) => {
      const o = (l ?? {}) as { who?: unknown; text?: unknown };
      const who = str(o.who, 10, 'narrator');
      return { who: ['hero', 'boss', 'narrator'].includes(who) ? who : who.replace(/[<>"'&]/g, ''), text: str(o.text, 140) };
    })
    .filter((l) => l.text)
    .slice(0, max);
}

/** 检查并修正 AI 写的故事；imgOk 判断图片 id 是否存在 */
export function sanitizeStory(raw: unknown, imgOk: (id: string) => boolean = () => false): AiStory | null {
  const o = raw as { title?: unknown; summary?: unknown; chapters?: unknown } | null;
  if (!o || typeof o !== 'object' || !Array.isArray(o.chapters)) return null;
  const chapters: Chapter[] = [];
  o.chapters.slice(0, 5).forEach((c0, i) => {
    const c = (c0 ?? {}) as Record<string, unknown>;
    const b = (c.boss ?? {}) as Record<string, unknown>;
    const race = RACES.includes(c.race as Race) ? (c.race as Race) : RACES[i % RACES.length];
    const fixed = (Array.isArray(b.fixed) ? b.fixed : [])
      .map((x) => (Array.isArray(x) ? [String(x[0]), Number(x[1])] : [String((x as { id?: unknown })?.id ?? ''), Number((x as { star?: unknown })?.star ?? 1)]) as [string, number])
      .filter(([id]) => PARTNER_MAP[id] && !PARTNER_MAP[id].token)
      .slice(0, 4)
      .map(([id, s]) => [id, Math.max(1, Math.min(3, Math.round(s) || 1)) as Star] as [string, Star]);
    const intro = lines(c.intro);
    const bossIntro = lines(c.bossIntro, 6);
    if (!intro.length || !bossIntro.length) return;
    const img = typeof b.img === 'string' && /^[a-z0-9_]+$/.test(b.img) && imgOk(b.img) ? b.img : undefined;
    chapters.push({
      id: `ai${i + 1}`,
      name: str(c.name, 12, `第 ${i + 1} 章`),
      race,
      bg: STORY_BGS.includes(String(c.bg)) ? String(c.bg) : STORY_BGS[i % 5],
      scene: '',
      intro,
      bossIntro,
      outro: lines(c.outro, 6),
      boss: {
        id: `ai_boss${i + 1}`,
        name: str(b.name, 10, '无名首领'),
        title: str(b.title, 12, '章节首领'),
        icon: str(b.icon, 4, '👑'),
        art: 'crown',
        img,
        desc: '',
        fixed: fixed.length ? fixed : [],
        hpMul: Math.max(0.8, Math.min(1.6, Number(b.hpMul) || 1 + i * 0.1)),
        relics: (Array.isArray(b.relics) ? b.relics : []).map(String).filter((r) => RELIC_MAP[r]).slice(0, 3),
        traits: (Array.isArray(b.traits) ? b.traits : []).filter(isTrait).filter((x, k, a) => a.indexOf(x) === k).slice(0, 3),
      },
    });
  });
  if (!chapters.length) return null;
  return { title: str(o.title, 20, 'AI 故事'), summary: str(o.summary, 200), chapters };
}
