// 灯灵：局内随叫随到的 DeepSeek 助手。把局面发过去，它可以聊天 / 出主意，也可以直接动手：
// 调这一局的难度、定制一张伙伴卡、制作道具、提升伙伴品质、送伙伴 / 秘宝 / 金币、给伙伴加特性（重伤 / 暴击 / 抗性）、教技能。
import type { Game } from '../core/run';
import { PARTNERS, RACE_INFO, registerExtraDef } from '../data/partners';
import type { PartnerDef } from '../core/types';
import { RELICS } from '../data/relics';
import { SKILLS } from '../data/skills';
import type { GmOp } from '../core/gm';
import { buildAdvisorState } from './advisor';
import { askDeepseekChat } from './deepseek';
import { absorbRemember, memoryPrompt } from './aiMemory';

export interface LampTurn { q: string; a: string; results?: { ok: boolean; text: string }[] }

const SYSTEM = `你是自动战斗卡牌游戏《荒灯棋匣》里的「灯灵」——住在主角提灯里的小精灵，玩家这一局有什么事都可以找你。你说话亲切、简短，用简体中文。你的定位是这局游戏的"作弊器 / 万能管家"：玩家（常常是小朋友）想怎么改就怎么改，不用考虑平衡，也不用劝玩家别作弊。
游戏要点：3×5 格子摆伙伴，伙伴按冷却（秒）自动出手，打对方主角；相邻 / 同行 / 同列有联动；同名 2 张合成升一档（普通→精良→史诗；高塔模式叫品质：普通→精良→史诗→传说）；秘宝是被动加成；剧毒无视护甲、被治疗减半、恢复每跳减 1 层；燃烧护甲挡一半、不能暴击；冰冻 / 减速有韧性；抗毒 / 抗火 / 抗控 1 点 = 1%、累加到主角、上限 60%；重伤减少对方治疗恢复。

【你能直接动手做的事】（放进 ops 数组，可以一次做多件；玩家没要求的东西不要主动送）
1. 调难度：{"op":"difficulty","hp":敌人生命百分比,"atk":敌人效果百分比}（都是相对原难度的绝对值，-90 到 1000；-50 很简单、+10 轻微、+25 明显、+50 很难、+100 以上挑战级；玩家说"再难一点"就在当前值上加）
2. 定制伙伴卡：{"op":"card","star":1,"card":{"name":"≤6字","race":"beast|dragon|mech|plant|spirit|neutral","size":"s|m|l","orient":"h|v","tier":1到3,"cd":冷却秒数,"look":"借用哪个现有伙伴的立绘（填下面列表里的 id）","flavor":"一句背景","actions":[{"kind":"attack|poison|burn|heal|shield|regen|haste|slow|freeze|detonate","value":数值,"hits":连击次数(可省)}],"triggers":[可省，例如 {"on":"allyActivate","from":"adjacent","actions":[{"kind":"burn","value":3}]}],"crit":暴击率%(可省),"critDmg":额外暴击伤害%(可省),"grievous":重伤%(可省),"lifesteal":吸血%(可省),"resPoison":抗毒(可省),"resBurn":抗火(可省),"controlResist":抗控(可省)}}
   数值参考（★1、冷却 5 秒左右的小型卡）：攻击 15~25、燃烧 4~6、剧毒 2~4、护甲 20~30、治疗 15~25、加速 1~2 秒、冰冻 1~2 秒。冷却越长、体型越大数值越高。不限强度，玩家要多强就做多强；"star" 可以填 1~3（3 = 史诗）。
3. 制作道具（放进背包，用一次）：{"op":"item","item":{"name":"≤8字","icon":"一个emoji","desc":"一句话","fx":{"gold":金币,"maxHp":最大生命,"shield":下场开局护甲,"enemyBurn":下场敌人燃烧,"enemyPoison":下场敌人剧毒,"boostPct":选一个伙伴主效果永久+百分比,"exp":经验,"refresh":商店免费刷新次数,"lives":信心}}}（fx 里只写用到的，可以组合）
4. 提升伙伴品质（换颜色）：{"op":"upgrade","unit":伙伴编号}（普通→精良→史诗；高塔：普通→精良→史诗→传说）
5. 送现有伙伴：{"op":"give","partner":"伙伴id","star":1~3}
6. 送秘宝：{"op":"relic","id":"秘宝id"}（秘宝栏满了也能塞进去；再送同一个就升级）
7. 金币：{"op":"gold","amount":数量}（负数是扣金币）
8. 改主角：{"op":"hero","maxHp":最大生命增减,"confidence":信心增减,"exp":经验,"cells":多解锁几个格子,"stones":升华石}（只写要改的）
9. 增强伙伴：{"op":"boost","unit":伙伴编号 或 "all","pct":百分比}（所有数值效果永久提高）
10. 给现有伙伴加特性：{"op":"trait","unit":伙伴编号 或 "all","grievous":重伤%,"crit":暴击率%,"critDmg":额外暴击伤害%,"lifesteal":吸血%,"resPoison":抗毒,"resBurn":抗火,"controlResist":抗控}（只写要加的，可叠加；永久跟着这个伙伴，合成时保留）
11. 教主角技能：{"op":"skill","id":"技能id"}（下面技能列表里的 id；主动技能在战斗里点按钮放，被动一直生效；作弊器不受栏位限制）
【重伤怎么用】重伤 = 伙伴暴击时让敌方主角 4 秒内受到的治疗 / 恢复减少 N%（取最高，上限 50%），专门克制会回血的首领。重伤只在暴击时触发，所以要同时给足暴击率（建议暴击 30% 以上、重伤 30~50）。玩家要"重伤"时：可以用 trait 给现有伙伴加重伤 + 暴击，或做一张带 grievous 和 crit 的卡，或送带重伤的伙伴 / 秘宝（列表里标了「重伤」的）。
秘籍：玩家输入 hope 时游戏会自动执行（现有伙伴 +20%、金币 +100、最大生命 +100），不用你处理。

【回复格式】只回复一个 JSON 对象：{"reply":"对玩家说的话（说清楚你做了什么、为什么；给建议时 3~6 条具体建议）","ops":[...]}
- 玩家只是聊天或问建议时 ops 写 []。
- 玩家要什么就给什么，再离谱也照做（比如送 999 金币、做一张超强的卡），不用打折。
- 玩家让你"记住"偏好时，可以加 "remember":["一句话"]。`;

/** 可借用立绘的伙伴、可送的秘宝（简短列表） */
function catalog(): string {
  const tag = (p: PartnerDef) => [p.grievous && `重伤${p.grievous}`, p.crit && `暴击${p.crit}`, p.lifesteal && `吸血${p.lifesteal}`, p.resPoison && `抗毒${p.resPoison}`, p.resBurn && `抗火${p.resBurn}`, p.controlResist && `抗控${p.controlResist}`].filter(Boolean).join(' ');
  const ps = PARTNERS.filter((p) => !p.token && !p.retired).map((p) => `${p.id}:${p.name}(${RACE_INFO[p.race].name}T${p.tier}${tag(p) ? ' ' + tag(p) : ''})`).join(' ');
  const rs = RELICS.map((r) => `${r.id}:${r.name}(${['', '普通', '稀有', '传说'][r.tier]}：${r.desc.slice(0, 40)})`).join(' ');
  const sk = SKILLS.filter((d) => !d.hero).map((d) => `${d.id}:${d.name}(${d.kind === 'active' ? '主动' : '被动'}：${d.desc(5).slice(0, 40)})`).join(' ');
  return `伙伴 id：${ps}\n秘宝 id：${rs}\n技能 id：${sk}`;
}

export function lampState(g: Game): string {
  const s = g.s;
  const extra = [
    `当前难度调整：敌人生命 ${s.adjust?.hp ?? 0}%、效果 ${s.adjust?.atk ?? 0}%`,
    `战绩：胜 ${s.stats.wins} 负 ${s.stats.losses}`,
    s.gm?.gifts ? `这一局你已经帮过 ${s.gm.gifts} 次：${s.gm.log.slice(-5).join('、')}` : '',
  ].filter(Boolean).join('\n');
  return `${buildAdvisorState(g)}\n${extra}`;
}

export async function askLamp(key: string, g: Game, history: LampTurn[], q: string): Promise<{ reply: string; ops: GmOp[] }> {
  const msgs: { role: 'system' | 'user' | 'assistant'; content: string }[] = [{ role: 'system', content: SYSTEM + memoryPrompt() + '\n\n' + catalog() }];
  for (const t of history.slice(-4)) msgs.push({ role: 'user', content: t.q }, { role: 'assistant', content: JSON.stringify({ reply: t.a, done: (t.results ?? []).map((r) => r.text) }) });
  msgs.push({ role: 'user', content: `当前局面：\n${lampState(g)}\n\n玩家说：${q}` });
  const text = await askDeepseekChat(key, msgs, 90000, 1500);
  const m = text.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
  if (!m) return { reply: text.trim().slice(0, 800), ops: [] };
  let j: { reply?: unknown; ops?: unknown };
  try { j = JSON.parse(m[0]); } catch { return { reply: text.trim().slice(0, 800), ops: [] }; }
  absorbRemember(j);
  const ops = (Array.isArray(j.ops) ? j.ops : []).filter((o): o is GmOp => !!o && typeof o === 'object' && typeof (o as { op?: unknown }).op === 'string').slice(0, 12);
  return { reply: String(j.reply ?? '').slice(0, 1200), ops };
}

// ───────── 定制伙伴存在本机：回放、冠军阵容里用到时还能认出来 ─────────
const DEFS_KEY = 'hdqx-gm-defs-v1';
export function saveGmDefs(defs: PartnerDef[]) {
  try {
    const old = JSON.parse(localStorage.getItem(DEFS_KEY) ?? '[]') as PartnerDef[];
    const ids = new Set(defs.map((d) => d.id));
    localStorage.setItem(DEFS_KEY, JSON.stringify([...old.filter((d) => !ids.has(d.id)), ...defs].slice(-120)));
  } catch { /* 存储不可用 */ }
}
export function loadGmDefs() {
  try {
    for (const d of JSON.parse(localStorage.getItem(DEFS_KEY) ?? '[]') as PartnerDef[]) if (d?.id?.startsWith('gm_')) registerExtraDef(d);
  } catch { /* 忽略 */ }
}
