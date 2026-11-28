// DeepSeek 大模型对手：把局面整理成文字发给 DeepSeek，让它决定这一回合怎么备战
import type { AiAction, Game } from '../core/run';
import { shopItemName, VS_LAMP, VS_PREP_SECONDS, vsDamage } from '../core/run';
import { partnerDef, RACE_INFO } from '../data/partners';
import { RELIC_MAP } from '../data/relics';
import { describe } from './describe';
import { enchantDesc, enchantName, enchantsOf } from '../core/enchant';
import { ITEM_MAP, type ItemId } from '../data/items';
import { CONFIG } from '../core/config';
import type { EnchantKind } from '../core/types';

const API = 'https://api.deepseek.com/chat/completions';
export const DEEPSEEK_MODEL = 'deepseek-chat';

/** 内置提示词：告诉大模型游戏规则、它能做什么、要怎么回复 */
export const SYSTEM_PROMPT = `你在玩一款叫《荒灯棋匣》的自动战斗卡牌游戏的"灯火对决"模式，扮演一位主角，和人类玩家对战。你的目标是赢。

【对决规则】
- 双方各有 ${VS_LAMP} 点灯火。每回合：先备战（买卖伙伴等），然后双方阵容自动对战。输的一方扣灯火 = 1 + 回合数的一半 + 胜方存活伙伴数的一半（向上取整，最多 15）。先扣完的输。
- 每回合重新发金币：第 1 回合 4 金，之后每回合 +1，最多 10。**没花完的金币下回合不保留**，所以尽量花完。
- 每 3 回合先从 3 个秘宝里选 1 个（免费）。

【战斗规则】
- 伙伴放在 3 行 × 5 列的格子里，小型占 1 格、中型占 2 格、大型占 3 格（横排或竖排）。可用格子数随等级增加（每回合自动加经验，买"修行手册"能多加经验，升级多开格子）。阵上放不下的伙伴进仓库，不参战。站位由系统自动安排。
- 伙伴按冷却时间（秒）自动激活。主要效果：伤害（打对方主角，护甲能挡）、剧毒（叠层，每秒掉层数的血，无视护甲）、燃烧（叠层，护甲挡一半）、护甲、治疗、恢复、加速（让己方伙伴冷却变快）、减速/冰冻（拖慢对方伙伴）、引爆（消耗对方燃烧层数打出大伤害）。
- 很多伙伴有"相邻 / 同行 / 同列伙伴激活时触发"之类的联动，同种族伙伴之间常有加成。
- 同名同星的伙伴凑齐 3 个会自动合成升一星（★2 约 1.8 倍、★3 约 3 倍数值），附魔会保留。所以买已经有 1～2 个的伙伴往往很划算。
- 秘宝是被动加成。附魔买下后要指定给阵上的一个伙伴（每颗星一个附魔槽）。生命药剂永久增加主角最大生命。
- 主角技能有冷却（按回合计）。

【你能做的操作】（按顺序执行，不合法的会被跳过）
- {"do":"buy","item":商品序号}
- {"do":"sell","unit":伙伴编号}   出售返还部分金币，可以腾地方或凑钱
- {"do":"enchant","unit":伙伴编号}   买下附魔后马上指定给阵上伙伴（没指定会自动给星级最高的）
- {"do":"skill"}   使用主角技能（可用时）
- {"do":"relic","pick":0到2}   本回合有秘宝三选一时选哪个
注意：买东西按价格扣钱，钱不够的那一步会失败；商品序号指本回合商店里的序号，买走后其他商品序号不变。

【策略建议】
- 优先：凑三连升星 > 同种族/同流派的强卡 > 高品质卡。前期多买伙伴把格子填满，中后期再买秘宝、附魔、修行手册。
- 留意对手上一回合的阵容：对手剧毒多就要治疗/恢复，对手护甲多就用剧毒，对手冷却快就用减速/冰冻。
- 弱的 ★1 伙伴可以卖掉给强卡腾位置。

【回复格式】只回复一个 JSON 对象，不要任何其他文字：
{"actions":[...操作...],"say":"对人类玩家说的一句话（20 字以内，可以嘲讽、自信或懊恼，符合你扮演的主角）"}`;

const partnerLine = (defId: string, star: number) => {
  const d = partnerDef(defId);
  const ds = describe(d, star as 1 | 2 | 3);
  return `${d.name}★${star}（${RACE_INFO[d.race].name}，${({ s: '小', m: '中', l: '大' } as Record<string, string>)[d.size]}型，${ds.cd !== undefined ? `冷却 ${ds.cd}s` : '触发型'}）：${ds.lines.join('；')}`;
};

/** 把这一回合的局面整理成文字 */
export function buildState(g: Game): string {
  const vs = g.s.vs!;
  const ai = g.aiGame();
  const ph = ai.s.phase;
  const lines: string[] = [];
  lines.push(`第 ${vs.round} 回合。灯火：你 ${vs.lamp[1]}，对手（人类）${vs.lamp[0]}。本回合输了大约扣 ${vsDamage(vs.round, 3)} 点。`);
  lines.push(`你的主角：${ai.hero.name}（生命 ${ai.maxHp}）。被动：${ai.hero.desc}。技能「${ai.skill.name}」：${ai.skill.desc}，${ai.skillBlock() ? '现在不可用（' + ai.skillBlock() + '）' : '现在可用'}。`);
  lines.push(`金币 ${ai.s.gold}，等级 ${ai.s.level}，可用格子 ${ai.cellCount} 个（已用 ${ai.s.board.reduce((n, u) => n + (partnerDef(u.defId).size === 's' ? 1 : partnerDef(u.defId).size === 'm' ? 2 : 3), 0)} 格）。`);
  lines.push('你的阵上伙伴：');
  for (const u of ai.s.board) lines.push(`  #${u.uid} ${partnerLine(u.defId, u.star)}${enchantsOf(u).length ? '，附魔：' + enchantsOf(u).map((e) => enchantName(e.k, e.lv)).join('、') : ''}`);
  if (!ai.s.board.length) lines.push('  （空）');
  if (ai.s.bench.length) {
    lines.push('你的仓库（不参战）：');
    for (const u of ai.s.bench) lines.push(`  #${u.uid} ${partnerLine(u.defId, u.star)}`);
  }
  lines.push('你的秘宝：' + (ai.s.relics.length ? ai.s.relics.map((id) => `${RELIC_MAP[id]?.name}（${RELIC_MAP[id]?.desc}）`).join('；') : '无') + `（秘宝栏 ${ai.relicSlots} 格）`);
  if (ph.kind === 'treasure') {
    lines.push('本回合秘宝三选一：');
    ph.relics.forEach((id, i) => lines.push(`  pick ${i}：${RELIC_MAP[id]?.name}：${RELIC_MAP[id]?.desc}`));
    lines.push('（这一步只选秘宝：actions 里给出 relic，也可以加 skill。选完后会再把商店发给你。）');
  } else if (ph.kind === 'shop') {
    lines.push('商店（序号：商品，价格）：');
    ph.items.forEach((it, i) => {
      const price = ai.priceOf(it);
      let desc = '';
      if (it.type === 'partner') desc = partnerLine(it.id, it.star ?? 1);
      else if (it.type === 'relic') desc = `秘宝：${RELIC_MAP[it.id]?.desc}`;
      else if (it.type === 'enchant') desc = `附魔：${enchantDesc(it.id as EnchantKind, it.lv)}`;
      else if (it.type === 'mystery') desc = '神秘附魔：随机效果和档次';
      else if (it.type === 'potion') desc = `最大生命永久 +${CONFIG.potionHp}`;
      else if (it.type === 'exp') desc = '获得 4 点经验（升级多开格子）';
      else if (it.type === 'item') desc = ITEM_MAP[it.id as ItemId]?.desc ?? '';
      const owned = it.type === 'partner' ? ai.allUnits().filter((u) => u.defId === it.id && u.star === (it.star ?? 1)).length : 0;
      lines.push(`  ${i}：${shopItemName(it)}，${price} 金${owned ? `（你已有 ${owned} 个同名同星）` : ''} —— ${desc}`);
    });
  }
  const human = g.s.board;
  if (vs.round > 1) {
    lines.push(`人类玩家（${g.hero.name}）上一回合的阵容：`);
    for (const u of human) lines.push(`  ${partnerLine(u.defId, u.star)}`);
    lines.push('人类玩家的秘宝：' + (g.s.relics.map((id) => RELIC_MAP[id]?.name).join('、') || '无'));
  } else lines.push(`人类玩家的主角：${g.hero.name}。还没交过手。`);
  lines.push(`备战限时 ${VS_PREP_SECONDS} 秒，请直接给出 JSON。`);
  return lines.join('\n');
}

/** 从模型回复里取出操作（容错：去掉代码块、取第一个 {...}） */
export function parsePlan(text: string): { actions: AiAction[]; say?: string } | null {
  try {
    const t = text.replace(/```(?:json)?/g, '');
    const m = t.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const j = JSON.parse(m[0]) as { actions?: unknown[]; say?: unknown };
    const actions: AiAction[] = [];
    for (const a of Array.isArray(j.actions) ? j.actions : []) {
      const o = a as Record<string, unknown>;
      const n = (k: string) => Number(o[k]);
      if (o.do === 'buy' && Number.isInteger(n('item'))) actions.push({ do: 'buy', item: n('item') });
      else if (o.do === 'sell' && Number.isInteger(n('unit'))) actions.push({ do: 'sell', unit: n('unit') });
      else if (o.do === 'enchant' && Number.isInteger(n('unit'))) actions.push({ do: 'enchant', unit: n('unit') });
      else if (o.do === 'skill') actions.push({ do: 'skill' });
      else if (o.do === 'relic' && Number.isInteger(n('pick'))) actions.push({ do: 'relic', pick: n('pick') });
    }
    return { actions, say: typeof j.say === 'string' ? j.say : undefined };
  } catch {
    return null;
  }
}

/** 调用 DeepSeek（超时或出错抛异常） */
export async function askDeepseek(key: string, user: string, timeoutMs = 45000): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(API, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: user }],
        response_format: { type: 'json_object' },
        temperature: 0.7,
        max_tokens: 600,
      }),
    });
    if (r.status === 401) throw new Error('API Key 不对（401）');
    if (r.status === 402) throw new Error('DeepSeek 账户余额不足（402）');
    if (!r.ok) throw new Error(`DeepSeek 返回错误 ${r.status}`);
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    return j.choices?.[0]?.message?.content ?? '';
  } finally {
    clearTimeout(timer);
  }
}

/** 测试 Key 是否可用 */
export async function testKey(key: string): Promise<string> {
  const text = await askDeepseek(key, '这是连通性测试。请回复 {"actions":[],"say":"准备好了"}', 20000);
  return parsePlan(text)?.say ?? text.slice(0, 40);
}
