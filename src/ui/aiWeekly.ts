// AI 本周挑战：用玩家自己的 DeepSeek Key 每周生成一份规则（只在这台设备上，和别人的不一样）。
// 规则只能从每周效果库（WeeklyFx）里组合，数值会被限制在安全范围内，保证游戏做得到、不会离谱。
import { HEROES } from '../data/relics';
import { RACE_INFO } from '../data/partners';
import { clampFx, fxText, type WeeklyFx } from '../data/weekly';
import { askDeepseekWith } from './deepseek';

export interface AiWeekly {
  week: string;
  name: string;
  story: string;
  fx: WeeklyFx;
  heroId: string;
  seed: number;
  trophies: number;
  won: boolean;
  tries: number;
}

const SYSTEM = `你是卡牌自走棋游戏「荒灯棋匣」的关卡设计师。每周给玩家设计一条有主题的特殊规则（经典模式、普通难度，一局要拿 7 个奖杯通关）。
只能用下面这些效果组合（不写的就是不改），数值必须在范围内：
- goldMul：所有金币倍率 0.5~2
- enemyHp / enemyAtk：敌人生命 / 效果增减百分比 -50~100
- heroHp：主角最大生命增减百分比 -50~100
- startGold：开局金币 -10~30；startExp：开局经验 0~20
- confidence：信心（能输几次）1~8，默认 5
- relics：开局随机秘宝数 0~3；stones 升华石、lanterns 引魂灯、freeUps 工坊免费升级、cells 多解锁格子：各 0~3
- races："hero" 只出主角种族 / "two" 随机两族 / "three" 随机三族
要求：好处和代价要平衡（有加强就要有削弱），用 2~4 个效果，名字 2~6 个字有画面感，story 是一两句奇幻小故事解释这条规则。
只输出 JSON：{"name":"规则名","story":"一两句故事","hero":"主角名（可选）","fx":{...}}`;

/** 生成本周的 AI 规则 */
export async function genAiWeekly(key: string, week: string, avoid?: string): Promise<AiWeekly> {
  const heroes = HEROES.map((h) => `${h.name}（${h.race ? RACE_INFO[h.race].name : '无种族'}）`).join('、');
  const user = `本周是 ${week}。可选主角：${heroes}。${avoid ? `不要和「${avoid}」雷同。` : ''}请设计一条新规则。`;
  const text = await askDeepseekWith(key, SYSTEM, user, 60000);
  const m = text.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('DeepSeek 没有按格式回答，再试一次');
  const j = JSON.parse(m[0]) as { name?: unknown; story?: unknown; hero?: unknown; fx?: unknown };
  const fx = clampFx(j.fx);
  if (!Object.keys(fx).length) throw new Error('生成的规则没有可用的效果，再试一次');
  const hero = HEROES.find((h) => h.name === String(j.hero ?? '') || h.id === String(j.hero ?? ''));
  let seed = 2166136261;
  for (const ch of 'hdqx-aiweekly-' + week + Date.now()) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  return {
    week,
    name: String(j.name ?? 'AI 规则').slice(0, 12),
    story: String(j.story ?? '').slice(0, 120),
    fx,
    heroId: (hero ?? HEROES[seed % HEROES.length]).id,
    seed,
    trophies: 0,
    won: false,
    tries: 0,
  };
}

export const aiWeeklyDesc = (a: AiWeekly) => fxText(a.fx);
