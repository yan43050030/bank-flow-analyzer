// AI 参谋：把当前局面整理成文字发给 DeepSeek，让它给出买卖、站位、秘宝、器物、升华和长期路线建议（只给建议，不替你操作）
import { TRAIT_NAME } from '../core/types';
import { SKILL_MAP, heroSignature } from '../data/skills';
import type { Game } from '../core/run';
import { shopItemName, TROPHIES_TO_WIN } from '../core/run';
import { partnerDef, RACE_INFO } from '../data/partners';
import { RELIC_MAP, relicDescAt } from '../data/relics';
import { CONFIG } from '../core/config';
import { enchantName, enchantsOf } from '../core/enchant';
import { AFFIX_CFG, QUALITY_NAME } from '../core/affix';
import { gearLines, gearName } from '../core/gear';
import { TRAITS, isTrait } from '../data/bossTraits';
import { cellKey, cellsAt } from '../core/grid';
import { partnerLine } from './deepseek';
import { zoneOf } from '../data/towerZones';
import { itemDef } from '../data/items';

export const ADVISOR_PROMPT = `你是自动战斗卡牌游戏《荒灯棋匣》的资深玩家，现在当玩家的参谋。玩家会把当前局面发给你，你用简体中文给出具体、可执行的建议。
游戏要点：3×5 格子摆伙伴，伙伴按冷却自动出手，伤害打对方主角；相邻 / 同行 / 同列有联动；同名 2 张普通合成精良，2 张精良 + 1 块升华石合成史诗（高塔模式没有星级，2 张同名同品质合成升一档，最高传说，器物装在伙伴身上）；秘宝分普通 / 稀有 / 传说，传说最多 2 件、稀有最多 4 件；剧毒无视护甲、被治疗减半、恢复每跳减 1 层；燃烧每跳减层、护甲挡一半、不能暴击；冰冻 / 减速有韧性（刚被控过的更短），中大型伙伴自带抗控；抗毒 / 抗火 / 抗控 1 点 = 1%、累加到主角、上限 60%；部分攻击伙伴暴击附带重伤（减对方治疗恢复）；40 秒后疲劳。
回答要求：
1. 先一句话判断局势（阵容强在哪、缺什么、下一场危险吗）。
2. 再给 3~6 条具体建议，每条一行，直接点名伙伴 / 商品序号 / 秘宝 / 器物，例如「买 2 号商品毒囊蟾蜍，凑第二张升精良」「把 #12 移到 #7 左边吃相邻加成」。
3. 最后一行给长期路线（主打什么流派、接下来找什么牌）。
不要客套，不要重复规则，总共不超过 300 字。`;

/** 整理局面（尽量短，但关键信息齐全） */
export function buildAdvisorState(g: Game): string {
  const s = g.s;
  const L: string[] = [];
  const mode = g.isTower ? `高塔远征第 ${g.floor} 层（${zoneOf(g.floor).name}）` : g.isStory ? `故事模式 ${g.chapter.name}（第 ${g.chapters.indexOf(g.chapter) + 1}/${g.chapters.length} 章）` : `经典模式（奖杯 ${s.trophies}/${TROPHIES_TO_WIN}）`;
  L.push(`${mode}，难度 ${CONFIG.difficulty[s.difficulty].name}，信心 ${s.confidence}/${g.maxConf}。`);
  L.push(`主角 ${g.hero.name} Lv${s.level}（生命 ${g.maxHp}）：${g.hero.desc}；${g.hero.lv5}。地图技能「${g.skill.name}」：${g.skill.desc}${s.skillCd > 0 ? `（冷却中 ${s.skillCd}）` : '（可用）'}。`);
  { const sg = heroSignature(g.hero.id); if (sg) L.push(`战斗主动技能（招牌）「${sg.name}」：${sg.desc(s.level)}。战斗中点头像旁按钮施放，开场 1 个技能点、第 6 秒再攒 1 个；施放演出约半秒，演出时整场战斗暂停计时。`); }
  if (s.learnA?.length || s.learnP?.length) L.push('已学技能：' + [...(s.learnA ?? []), ...(s.learnP ?? [])].map((id) => SKILL_MAP[id] ? `${SKILL_MAP[id].name}（${SKILL_MAP[id].kind === 'active' ? '主动' : '被动'}：${SKILL_MAP[id].desc(s.level)}）` : id).join('、') + '。');
  L.push(`金币 ${s.gold}，格子 ${g.cellCount}/15${g.needStone ? `，升华石 ${s.stones ?? 0} 块` : ''}${g.newFlow ? `，引魂灯 ${s.lanterns ?? 0} 盏，工坊免费升级 ${s.freeUps ?? 0} 次` : ''}，本局种族：${s.races.map((r) => RACE_INFO[r].name).join('、')}。`);
  const occ = new Map<string, number>();
  for (const u of s.board) for (const [r, c] of cellsAt(partnerDef(u.defId), u.r, u.c)) occ.set(`${r},${c}`, u.uid);
  L.push('格子图（. 空，x 未解锁，数字是伙伴编号）：');
  for (let r = 0; r < 3; r++) L.push('  ' + [0, 1, 2, 3, 4].map((c) => (occ.has(`${r},${c}`) ? String(occ.get(`${r},${c}`)) : g.unlocked.has(cellKey(r, c)) ? '.' : 'x').padStart(3)).join(''));
  const unitLine = (u: (typeof s.board)[number]) => {
    const extra: string[] = [];
    if (g.isTower) {
      extra.push(`${QUALITY_NAME[u.qual ?? 0]}品质 Lv${u.lv ?? 1}`);
      if (u.affixes?.length) extra.push('词条：' + u.affixes.map((a) => AFFIX_CFG[a.k].fmt(a.v)).join('、'));
    }
    if (u.gear?.length) extra.push('器物：' + u.gear.map((x) => `${gearName(x)}（${gearLines(x).join('，')}）`).join('；'));
    if (u.tr) extra.push('灯灵特性：' + Object.entries(u.tr).map(([k, v]) => `${TRAIT_NAME[k as keyof typeof TRAIT_NAME]} +${v}`).join('、'));
    if (enchantsOf(u).length) extra.push('附魔：' + enchantsOf(u).map((e) => enchantName(e.k, e.lv)).join('、'));
    return `  #${u.uid}（${u.r} 行 ${u.c} 列）${partnerLine(u.defId, u.star)}${extra.length ? ' | ' + extra.join(' | ') : ''}`;
  };
  L.push('阵上伙伴：');
  for (const u of s.board) L.push(unitLine(u));
  if (!s.board.length) L.push('  （空）');
  if (s.bench.length) { L.push('仓库：'); for (const u of s.bench) L.push(unitLine(u)); }
  L.push(`秘宝（${s.relics.length}/${g.relicSlots}）：` + (s.relics.map((id) => `${RELIC_MAP[id]?.name}（${relicDescAt(RELIC_MAP[id], g.relicLevel(id))}）`).join('；') || '无'));
  if (s.items?.length) L.push('背包道具：' + s.items.map((id) => { const d = itemDef(id); return `${d.name}（${d.desc}）`; }).join('；'));
  if (s.gearBag?.length) L.push('器物背包：' + s.gearBag.map((x) => `${gearName(x)}（${gearLines(x).join('，')}）`).join('；'));
  if (g.needStone && g.ascendable().length) L.push('可以升华成史诗的：' + g.ascendable().map((id) => partnerDef(id).name).join('、'));
  const ph = s.phase;
  if (ph.kind === 'shop') {
    L.push('当前商店（序号：商品，价格）：');
    ph.items.forEach((it, i) => { if (!it.sold) L.push(`  ${i}：${shopItemName(it)}，${g.priceOf(it)} 金${it.type === 'partner' ? ' —— ' + partnerLine(it.id, it.star ?? 1) + (it.qual !== undefined ? `（${QUALITY_NAME[it.qual]}${it.affixes?.length ? '，' + it.affixes.map((a) => AFFIX_CFG[a.k].fmt(a.v)).join('、') : ''}）` : '') : ''}`); });
  } else if (ph.kind === 'reward' || ph.kind === 'treasure') {
    if (ph.relics.length) L.push('可选秘宝：' + ph.relics.map((id, i) => `${i}：${RELIC_MAP[id]?.name}（${RELIC_MAP[id]?.desc}，${['', '普通', '稀有', '传说'][RELIC_MAP[id]?.tier ?? 1]}）`).join('；'));
    if (ph.kind === 'reward' && ph.capture.length) L.push('可收编伙伴：' + ph.capture.map((id) => partnerDef(id).name).join('、'));
  } else if (ph.kind === 'map') {
    L.push('现在在地图上选下一站：' + s.options.join('、'));
  }
  if (g.isTower) {
    const b = g.towerBoss().loadout;
    L.push(`本层塔主「${b.name}」：生命 ${b.maxHp}，阵容 ${b.board.map((u) => partnerDef(u.defId).name + (u.qual ? QUALITY_NAME[u.qual] : '')).join('、')}${(b.traits ?? []).filter(isTrait).length ? '，技能：' + (b.traits ?? []).filter(isTrait).map((t) => TRAITS[t].name + '（' + TRAITS[t].desc + '）').join('；') : ''}${b.phase2 ? '，有第二形态' : ''}。`);
  }
  return L.join('\n');
}
