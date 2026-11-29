// 局内难度微调：让 DeepSeek 看当前阵容和战绩，给出敌人生命 / 效果的调整百分比
import type { Game } from '../core/run';
import { partnerDef } from '../data/partners';
import { askDeepseekChat } from './deepseek';
import { absorbRemember, memoryPrompt } from './aiMemory';

export async function askAdjust(key: string, g: Game, wish: string): Promise<{ hp: number; atk: number; reply: string }> {
  const s = g.s;
  const board = s.board.map((u) => `${partnerDef(u.defId).name}★${u.star}`).join('、');
  const state = [
    `模式：${s.mode}${g.isStory ? `（第 ${g.chapters.indexOf(g.chapter) + 1}/${g.chapters.length} 章）` : g.isTower ? `（第 ${g.floor} 层）` : `（奖杯 ${s.trophies}/7）`}，难度 ${s.difficulty}`,
    `主角等级 ${s.level}，生命 ${g.maxHp}，信心 ${s.confidence}，金币 ${s.gold}`,
    `战绩：胜 ${s.stats.wins} 负 ${s.stats.losses}`,
    `阵容（${s.board.length} 个）：${board}`,
    `秘宝 ${s.relics.length} 个`,
    `当前已有的调整：敌人生命 ${s.adjust?.hp ?? 0}%、效果 ${s.adjust?.atk ?? 0}%`,
  ].join('\n');
  const sys = `你在帮玩家调整一局自动战斗卡牌游戏（荒灯棋匣）剩余关卡的难度。可以调两个数：敌人生命 hp（百分比，-30 到 200）和敌人所有效果 atk（伤害、燃烧、剧毒、护甲、治疗都按比例，百分比，-30 到 200）。
参考：+10% 是轻微加强，+25% 明显变难，+50% 很难，+100% 以上是挑战级别；效果 +20% 大约相当于生命 +30%。结合玩家的阵容强度、战绩和要求给出合适的数值，不要一下调太猛。
只回复 JSON：{"hp":数字,"atk":数字,"reply":"一两句中文说明为什么这样调"}${memoryPrompt()}`;
  const text = await askDeepseekChat(key, [{ role: 'system', content: sys }, { role: 'user', content: `${state}\n\n玩家说：${wish}` }], 60000, 400);
  const m = text.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('DeepSeek 回复格式不对');
  const j = JSON.parse(m[0]) as { hp?: unknown; atk?: unknown; reply?: unknown };
  absorbRemember(j);
  const c = (v: unknown) => Math.max(-30, Math.min(200, Math.round(Number(v) || 0)));
  return { hp: c(j.hp), atk: c(j.atk), reply: String(j.reply ?? '').slice(0, 200) };
}
