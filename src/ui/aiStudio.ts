import { gameConfirm } from './dialog';
import { TRAITS, TRAIT_IDS } from '../data/bossTraits';
import { absorbRemember, clearMemory, forget, memoryNotes, memoryOn, memoryPrompt, remember, setMemoryOn, MEMORY_MAX } from './aiMemory';
// AI 工坊：DeepSeek 设计挑战关卡、对话修改游戏内容（伙伴 / 秘宝）
import { PARTNERS, PARTNER_MAP, RACE_INFO } from '../data/partners';
import { RELICS, RELIC_MAP, HEROES, HERO_MAP } from '../data/relics';
import { IMAGES } from '../data/images';
import { SPARE_ART, SPARE_PORTRAITS } from '../data/spareArt';
import { describe } from './describe';
import { genEnemy } from '../core/enemy';
import { Rng } from '../core/rng';
import { CONFIG } from '../core/config';
import { Battle } from '../core/battle';
import { arenaLoadout, sanitizeChallenge, type AiChallenge } from '../core/aiChallenge';
import { sanitizePartner, sanitizeRelic } from '../core/mods';
import type { PartnerDef, RelicDef } from '../core/types';
import { askDeepseekChat } from './deepseek';
import { applyAllContent, loadMod, saveMod, loadTune, saveTune } from './contentStore';
import { clearData } from './storage';
import { getPath, numericLeaves, setPath } from '../core/tuning';
import { ENCHANT_CFG } from '../core/enchant';
import { avatarHTML, esc } from './components';
import { sanitizeStory, STORY_BGS, type AiStory } from '../core/aiStory';
import { CHAPTERS } from '../data/story';
import { artOrIcon } from './icons';

// ───────── 预设 ─────────
export const PRESETS = [
  { id: 'free', name: '自由发挥', hint: '由 DeepSeek 自由设计一条有起伏的挑战' },
  { id: 'poison', name: '剧毒沼泽', hint: '对手大量使用剧毒和减速，考验治疗和速攻' },
  { id: 'mech', name: '机械军团', hint: '对手以机械族为主，护甲厚、有自毁爆炸' },
  { id: 'fire', name: '龙焰炼狱', hint: '龙族燃烧与引爆，后期爆发很高' },
  { id: 'rush', name: '速攻快打', hint: '对手冷却极快、血少，前期压力大' },
  { id: 'tank', name: '铁壁要塞', hint: '对手血厚护甲多，要靠剧毒或持续输出' },
  { id: 'boss', name: '首领连战', hint: '每座擂台都是有名字、有故事的首领' },
  { id: 'mixed', name: '百变流派', hint: '每座擂台换一种流派，考验应变' },
];
export const LEVELS: [string, string, number][] = [['easy', '轻松', 0.8], ['normal', '适中', 1], ['hard', '困难', 1.25], ['hell', '地狱', 1.55]];

const SIZE = { s: '小', m: '中', l: '大' } as Record<string, string>;

function partnerCatalog(): string {
  return PARTNERS.filter((p) => !p.token && !p.retired)
    .map((p) => `${p.id}|${p.name}|${RACE_INFO[p.race].name}|${SIZE[p.size]}|T${p.tier}|${p.cd !== undefined ? p.cd + 's' : '触发'}|${describe(p, 1).lines.join('；').slice(0, 70)}`)
    .join('\n');
}
/** 可调数值（经济、难度、附魔等）和当前值 */
function tunableList(): string {
  return [...numericLeaves(CONFIG, 'config'), ...numericLeaves(ENCHANT_CFG, 'enchant')].map((p) => `${p}=${getPath(p)}`).join('，');
}

const relicCatalog = () => RELICS.map((r) => `${r.id}|${r.name}|T${r.tier}|${r.desc}`).join('\n');

/** 标准（普通难度）第 k 座擂台对手的大致强度，给模型做参考 */
function referenceTable(): string {
  const rows: string[] = [];
  for (let k = 0; k < 7; k++) {
    const power = 1 + (k + 0.8) * 1.12 + 0.25;
    let units = 0, stars = 0, hp = 0;
    for (let i = 0; i < 4; i++) {
      const e = genEnemy(new Rng(500 + k * 31 + i), power, 'arena', CONFIG.difficulty.normal, PARTNERS.filter((p) => !p.token && !p.retired), {});
      units += e.loadout.board.length;
      stars += e.loadout.board.reduce((n, u) => n + u.star, 0);
      hp += e.loadout.maxHp / CONFIG.hpScale;
    }
    rows.push(`第${k + 1}座：约 ${Math.round(units / 4)} 个伙伴，星级总和约 ${Math.round(stars / 4)}，hp 约 ${Math.round(hp / 4)}，秘宝 ${Math.min(5, k)} 个左右`);
  }
  return rows.join('\n');
}

/** 设计的第 k 座擂台 vs 标准第 k 座：设计方的胜率（4 场） */
export function compareArena(spec: AiChallenge, k: number): number {
  const mine = arenaLoadout(spec.arenas[k], k).loadout;
  let wins = 0;
  for (let i = 0; i < 4; i++) {
    const std = genEnemy(new Rng(900 + k * 17 + i), 1 + (k + 0.8) * 1.12 + 0.25, 'arena', CONFIG.difficulty.normal, PARTNERS.filter((p) => !p.token && !p.retired), {}).loadout;
    if (new Battle(mine, std, 77 + i).runToEnd() === 0) wins++;
  }
  return wins / 4;
}

const GAME_BRIEF = `《荒灯棋匣》是自动战斗卡牌游戏：伙伴放在 3 行 × 5 列格子里（小型 1 格、中型 2 格、大型 3 格），按冷却秒数自动激活，效果有伤害、剧毒（叠层每秒掉血、无视护甲）、燃烧（叠层、护甲挡一半、不暴击）、护甲、治疗、恢复、加速 / 减速 / 冰冻、引爆。伙伴品质普通 / 精良 / 史诗（JSON 里 star 写 1 / 2 / 3），2 个同名同品质合成高一档（精良约 1.7 倍，史诗约 3.2 倍且冷却 -20%）。经典模式：玩家沿路线打野怪、逛商店养阵容，每 4 步一座"奖杯擂台"，共 7 座，赢满 7 座通关；输了扣信心（默认 5 点），扣完失败。玩家主角生命约 390 起，随等级上涨。`;

export function challengePrompt(): string {
  return `${GAME_BRIEF}

你是这个游戏的关卡设计师，要设计一局"AI 挑战"：7 座奖杯擂台的对手阵容和开局规则。要求：
- 难度逐座上升，有起伏和主题；每座擂台的阵容要有明确的打法（流派搭配、克制关系），名字和一句话简介要有趣。
- 只能使用下面伙伴表里的 id 和秘宝表里的 id；对手的伙伴数量和星级参考"标准强度"，按玩家要求的难度倍率调整（轻松 ×0.8、适中 ×1、困难 ×1.25、地狱 ×1.55，主要体现在伙伴数量、星级、hp、秘宝上）。
- img 可以从这些对手头像里选（不选也行）：${SPARE_PORTRAITS.join('、')}；也可以用伙伴 id 当头像。
- heroId 从这些主角里选：${HEROES.map((h) => `${h.id}（${h.name}）`).join('、')}。
- rules 可选：startGold（开局金币，默认 ${CONFIG.startGold}）、lives（信心 1~8）、races（玩家可用的种族，至少 2 个：beast/dragon/mech/plant/spirit）、goldMul（金币倍率 0.5~2）。

标准强度（普通难度擂台对手）：
${referenceTable()}

伙伴表（id|名字|种族|体型|品质|冷却|效果）：
${partnerCatalog()}

秘宝表（id|名字|品质|效果）：
${relicCatalog()}

只回复一个 JSON：
{"title":"挑战名","story":"一两句背景故事","heroId":"keeper","rules":{"startGold":12},"notes":"设计思路，一两句","arenas":[{"name":"对手名","img":"enemy_troll","hp":260,"relics":["whetstone"],"traits":[],"units":[{"id":"mantis","star":1}]}]}
后几座擂台可以给对手 1~2 个首领技能 traits（id）：${TRAIT_IDS.map((t) => `${t}=${TRAITS[t].name}（${TRAITS[t].desc}）`).join("；")}。经典模式默认第 5 座起带 1 个、最后两座带 2 个。`;
}

export function workshopPrompt(): string {
  return `${GAME_BRIEF}

你是这个游戏的内容设计助手，玩家会和你聊天，让你帮忙新增或修改伙伴、秘宝，或者设计挑战关卡。你的修改会以"模组"的形式交给玩家确认后应用（玩家可以在内容编辑器里随时撤销）。

伙伴格式（PartnerDef）：
{"id":"ai_xxx（新伙伴用 ai_ 开头；修改已有伙伴就用原 id）","name":"名字（12 字内）","icon":"一个 emoji","art":"图标名","img":"可选：复用已有图片 id","race":"beast|dragon|mech|plant|spirit|neutral","size":"s|m|l","orient":"h|v","tier":1|2|3,"price":可选,"cd":冷却秒数（没有就是触发型）,"crit":可选暴击率,"actions":[{"kind":"attack|poison|burn|heal|shield|regen|haste|slow|freeze|detonate","value":数值,"hits":可选连击,"sel":"加速/减速/冰冻的目标 adjacent|random|all|row|col","count":可选}],"triggers":[{"on":"battleStart|allyActivate|selfActivate|allyHasted|enemyFrozen|enemyHealed|allyDestroyed|buy|sell|starUp|arenaWin","from":"allyActivate 来源方位 adjacent|left|right|up|down|row|col|other","actions":[...],"buffs":[{"stat":"attack 等效果种类或 crit|critDmg|cdPct","amount":数值,"target":"self|adjacent|row|col|allAllies"}],"nth":可选每第 N 次}],"flavor":"一句背景"}
秘宝格式：{"id":"ai_xxx 或已有 id","name":"名字","icon":"emoji","art":"图标名","tier":1|2|3,"desc":"说明","effect":{"attackPlus":数值,...}}，effect 可用的键：attackPlus attackPct grievous ctrlDamage resPoison resBurn resCtrl cdPct startShield lifesteal triggerPct poisonPlus burnPlus healPct shieldPct startRegen hpPlus hpPct critPlus startEnemyPoison startEnemyBurn bigValuePct beastPct dragonPct mechPct plantPct spiritPct；传说（tier 3）专用：revive（复活时的最大生命 %） burnToPoison（燃烧转剧毒 %） critEvery（每第 N 次激活必暴击） startProg（开战冷却进度 %） allPct（所有伙伴数值 %）。最多带 2 件传说、4 件稀有。
数值平衡标准（每秒伤害当量 1 = 每秒 1 点伤害，按 20 秒战斗换算：剧毒 1 层 ≈ 10 伤害，燃烧 1 层 ≈ 2.5，护甲 1 ≈ 0.7，治疗 1 ≈ 0.8，加速 / 冰冻 / 减速 1 秒 ≈ 2）。不同流派抱团时价值不同，所以按流派给预算（★1 每 1 金的每秒伤害当量）：攻击 ≈ 0.9、燃烧 ≈ 0.33、剧毒 ≈ 0.57、护甲恢复 ≈ 0.6、节奏 ≈ 0.43。例：普通小型攻击伙伴 3 金 ≈ 每秒 2.7 点伤害；普通小型燃烧伙伴 3 金 ≈ 每 5 秒施加 4 层燃烧。战斗内成长型按约 85%、跨战斗成长型约 70%、要搭配的联动型约 80% 设计。燃烧超过 8 层后每跳掉 12%。
可用的图标名（art）：${SPARE_ART.join('、')}，也可以用已有伙伴的图标。可复用的图片（img）：已有伙伴 id，或 ${SPARE_PORTRAITS.join('、')}。

已有伙伴（id|名字|种族|体型|品质|冷却|效果）：
${partnerCatalog()}

已有秘宝（id|名字|品质|效果）：
${relicCatalog()}

还可以调整游戏数值（和"数值调整"工具相同，影响所有模式）："tune":{"路径":新数值}，可用路径和当前值：
${tunableList()}

如果玩家想要挑战关卡，按这个格式给 challenge：{"title","story","heroId","rules":{},"arenas":[7 座 {"name","img","hp","relics":[],"traits":[],"units":[{"id","star"}]}]}（traits 是首领技能 id，可选 0~3 个，后几座可以用：${TRAIT_IDS.map((t) => `${t}=${TRAITS[t].name}（${TRAITS[t].desc}）`).join("；")}）（hp 参考：普通难度第 1 座约 230，第 7 座约 610；伙伴从约 3 个到 10 个）。

每次只回复一个 JSON：{"reply":"用中文和玩家说的话（说明你做了什么、为什么）","mod":{"partners":[...],"relics":[...]} 或 null,"tune":{"路径":数值} 或 null,"challenge":{...} 或 null}。没有要改的就只给 reply。`;
}

// ───────── 生成挑战 ─────────
export async function generateChallenge(key: string, preset: string, level: string, wish: string, prev?: AiChallenge, feedback?: string, memo: string[] = []): Promise<AiChallenge> {
  const p = PRESETS.find((x) => x.id === preset) ?? PRESETS[0];
  const lv = LEVELS.find((x) => x[0] === level) ?? LEVELS[1];
  const ask = [`主题：${p.name}（${p.hint}）`, `难度：${lv[1]}（倍率 ×${lv[2]}）`];
  if (wish.trim()) ask.push(`玩家的要求：${wish.trim()}`);
  void memo;
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [{ role: 'system', content: challengePrompt() + memoryPrompt() }];
  if (prev && feedback) {
    messages.push({ role: 'user', content: ask.join('\n') });
    messages.push({ role: 'assistant', content: JSON.stringify(prev) });
    messages.push({ role: 'user', content: `玩家的反馈：${feedback}。请在上面这个挑战的基础上修改，保持主题，回复完整的新 JSON。` });
  } else messages.push({ role: 'user', content: ask.join('\n') });
  const text = await askDeepseekChat(key, messages, 120000, 3500);
  const m = text.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
  const parsed = m ? JSON.parse(m[0]) : null;
  absorbRemember(parsed);
  const spec = parsed ? sanitizeChallenge(parsed) : null;
  if (!spec) throw new Error('DeepSeek 给的挑战格式不对，再试一次');
  return spec;
}

// ───────── AI 故事 ─────────
export function storyPrompt(): string {
  const portraits = [...SPARE_PORTRAITS, ...CHAPTERS.map((c) => 'boss_' + c.boss.id)].filter((id) => IMAGES[id]);
  return `${GAME_BRIEF}
故事模式：玩家选一个主角，按章节冒险，每章 3 段旅程（野怪、商店、奇遇等），章末和首领决战。内置故事是 5 章（迷雾森林 → 熔岩峡谷 → 齿轮废都 → 枯萎花园 → 星陨高塔），首领依次是灰鬃狼王、炎母赤焰、机械总督、腐根女王、熄灯者。

你是剧情设计师，要写一个全新的故事，替换内置故事来玩。要求：
- 章节数按玩家要求（默认 5 章，最少 1 章）；每章有主题种族 race（beast 野兽 / dragon 龙 / mech 机械 / plant 植物 / spirit 灵族，这一章的野怪和首领多用这个种族），背景 bg 从这里选：${STORY_BGS.join('、')}。
- intro（开场对话 3~6 句）、bossIntro（首领登场 2~4 句）、outro（打赢后 2~4 句），每句 {"who","text"}：who 用 "hero"（玩家主角）、"boss"（本章首领）、"narrator"（旁白）或其他配角的名字（10 字内）；text 每句 60 字以内，口语、有画面感，章节之间剧情连贯，最后一章收尾。
- 首领 boss：name（10 字内）、title（称号）、icon（一个 emoji）、img（头像，从这里选：${portraits.join('、')}，也可以用伙伴 id）、fixed（招牌伙伴 2~4 个 [id, 星级]，越往后星级越高）、hpMul（0.9~1.5，越往后越高）、relics（0~3 个秘宝 id）、traits（首领技能 1~3 个，越往后越多，第一个是招牌技能）。
- 首领技能 id：${TRAIT_IDS.map((t) => `${t}=${TRAITS[t].name}（${TRAITS[t].desc}）`).join('；')}。
- 只能用下面表里的伙伴 id 和秘宝 id。

已有伙伴（id|名字|种族|体型|品质|冷却|效果）：
${partnerCatalog()}

已有秘宝（id|名字|品质|效果）：
${relicCatalog()}

只回复一个 JSON（不要别的文字）：
{"title":"故事名","summary":"一两句简介","chapters":[{"name":"章名","race":"beast","bg":"bg_ch1","intro":[{"who":"narrator","text":"..."}],"bossIntro":[{"who":"boss","text":"..."}],"outro":[{"who":"hero","text":"..."}],"boss":{"name":"...","title":"...","icon":"🐺","img":"enemy_troll","fixed":[["iron_wolf",2]],"hpMul":1,"relics":[],"traits":["enrage"]}}]}`;
}

export async function generateStory(key: string, wish: string, chapters: number, prev?: AiStory, feedback?: string): Promise<AiStory> {
  const ask = `章节数：${chapters}${wish.trim() ? `\n玩家想要的故事：${wish.trim()}` : ''}`;
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [{ role: 'system', content: storyPrompt() + memoryPrompt() }, { role: 'user', content: ask }];
  if (prev && feedback) {
    messages.push({ role: 'assistant', content: JSON.stringify({ title: prev.title, summary: prev.summary, chapters: prev.chapters.map((c) => ({ name: c.name, race: c.race, bg: c.bg, intro: c.intro, bossIntro: c.bossIntro, outro: c.outro, boss: { name: c.boss.name, title: c.boss.title, icon: c.boss.icon, img: c.boss.img, fixed: c.boss.fixed, hpMul: c.boss.hpMul, relics: c.boss.relics, traits: c.boss.traits } })) }) });
    messages.push({ role: 'user', content: `玩家的意见：${feedback}。请在这个故事的基础上修改，回复完整的新 JSON。` });
  }
  const text = await askDeepseekChat(key, messages, 180000, 6000);
  const m = text.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
  const parsedStory = m ? JSON.parse(m[0]) : null;
  absorbRemember(parsedStory);
  const story = parsedStory ? sanitizeStory(parsedStory, (id) => !!IMAGES[id] || !!PARTNER_MAP[id]) : null;
  if (!story) throw new Error('DeepSeek 给的故事格式不对，再试一次');
  return story;
}

// ───────── 工坊对话：把模型给的模组合并进本机模组 ─────────
export interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  mod?: { partners: PartnerDef[]; relics: RelicDef[]; images: Record<string, string> };
  challenge?: AiChallenge;
  tune?: Record<string, number>;
  applied?: boolean;
  tuneApplied?: boolean;
}

export function parseWorkshopReply(text: string): ChatMsg {
  const m = text.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
  if (!m) return { role: 'assistant', text: text.slice(0, 800) };
  try {
    const j0 = JSON.parse(m[0]);
    absorbRemember(j0);
    const j = j0 as { reply?: string; mod?: { partners?: unknown[]; relics?: unknown[] } | null; tune?: Record<string, unknown> | null; challenge?: unknown };
    const images: Record<string, string> = {};
    const partners = (j.mod?.partners ?? []).map((raw) => {
      const r = raw as PartnerDef & { img?: string };
      const p = sanitizePartner({ ...r, art: r.art ?? '', icon: r.icon ?? '✨', orient: r.orient ?? 'h' } as PartnerDef);
      if (p && r.img && IMAGES[r.img]) images[p.id] = IMAGES[r.img];
      return p;
    }).filter((p): p is PartnerDef => !!p);
    const relics = (j.mod?.relics ?? []).map((raw) => sanitizeRelic({ ...(raw as RelicDef), art: (raw as RelicDef).art ?? '', icon: (raw as RelicDef).icon ?? '💎', effect: (raw as RelicDef).effect ?? {} })).filter((r): r is RelicDef => !!r);
    const challenge = j.challenge ? sanitizeChallenge(j.challenge) ?? undefined : undefined;
    // 数值调整：只接受已有的数值路径，新值限制在原值的 0.2~5 倍
    const tune: Record<string, number> = {};
    for (const [k, v] of Object.entries(j.tune ?? {})) {
      const old = getPath(k);
      const n = Number(v);
      if (typeof old === 'number' && Number.isFinite(n) && /^(config|enchant)\./.test(k)) tune[k] = old === 0 ? n : Math.max(Math.min(old * 0.2, old * 5), Math.min(Math.max(old * 0.2, old * 5), n));
    }
    return { role: 'assistant', text: String(j.reply ?? '').slice(0, 1200) || '（没有说明）', mod: partners.length || relics.length ? { partners, relics, images } : undefined, tune: Object.keys(tune).length ? tune : undefined, challenge };
  } catch {
    return { role: 'assistant', text: text.slice(0, 800) };
  }
}

export function applyWorkshopTune(tune: Record<string, number>): string {
  const t = loadTune();
  for (const [k, v] of Object.entries(tune)) setPath(t, k, v);
  saveTune(t);
  applyAllContent();
  return `已调整 ${Object.keys(tune).length} 项数值（可在 设置 → 数值调整 里查看或恢复默认）`;
}

export function applyWorkshopMod(mod: NonNullable<ChatMsg['mod']>): string {
  const pack = loadMod();
  pack.partners = [...pack.partners.filter((p) => !mod.partners.some((q) => q.id === p.id)), ...mod.partners];
  pack.relics = [...pack.relics.filter((r) => !mod.relics.some((q) => q.id === r.id)), ...mod.relics];
  pack.images = { ...pack.images, ...mod.images };
  saveMod(pack);
  applyAllContent();
  return `已应用：${mod.partners.map((p) => p.name).concat(mod.relics.map((r) => r.name)).join('、')}（可在 设置 → 内容编辑器 里修改或撤销）`;
}

// ───────── 本机记录 ─────────
const CHAT_KEY = 'hdqx-ai-chat-v1';
const CH_KEY = 'hdqx-ai-challenge-v1';
const STORY_KEY = 'hdqx-ai-story-v1';
const read = <T>(k: string, d: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 存储不可用 */
  }
};
/** 兼容旧调用：反馈记进 AI 记忆 */
export const addMemo = (t: string) => remember(t, 'auto');

// ───────── 页面 ─────────
export interface StudioHooks {
  key?: string;
  onStart: (spec: AiChallenge) => void;
  onStartStory: (story: AiStory, heroId: string, difficulty: string) => void;
  onBack: () => void;
  onNeedKey: () => void;
  toast: (msg: string, bad?: boolean) => void;
}

export function mountAiStudio(root: HTMLElement, h: StudioHooks, tab: 'challenge' | 'chat' | 'story' | 'memory' = 'challenge') {
  let cur: 'challenge' | 'chat' | 'story' | 'memory' = tab;
  let preset = 'free';
  let level = 'normal';
  let busy = false;
  let spec: AiChallenge | null = read<AiChallenge | null>(CH_KEY, null);
  let strength: number[] | null = null;
  let chat: ChatMsg[] = read<ChatMsg[]>(CHAT_KEY, []);
  let story: AiStory | null = read<AiStory | null>(STORY_KEY, null);
  let storyN = 5;
  let storyHero = 'keeper';
  let storyDiff = 'normal';

  const levelName = (lv: string) => LEVELS.find((x) => x[0] === lv)?.[1] ?? '';
  const arenaHTML = (a: AiChallenge['arenas'][number], i: number) => {
    const s = strength?.[i];
    return `<div class="ai-arena"><span class="ai-n">${i + 1}</span>${a.img && IMAGES[a.img] ? `<img class="ai-ava" src="${IMAGES[a.img]}" alt="">` : avatarHTML('', '👤', 'ai-ava')}<div><b>${esc(a.name)}</b><small>生命 ${Math.round(a.hp * CONFIG.hpScale)} · ${a.units.map((u) => `${esc(PARTNER_MAP[u.id]?.name ?? u.id)}${u.star > 1 ? '★' + u.star : ''}`).join('、')}${a.relics.length ? ` · 秘宝 ${a.relics.map((r) => esc(RELIC_MAP[r]?.name ?? r)).join('、')}` : ''}${a.traits?.length ? ` · 技能 ${a.traits.map((t) => esc(TRAITS[t as keyof typeof TRAITS]?.name ?? t)).join('、')}` : ''}</small></div>${s === undefined ? '' : `<span class="ai-str ${s >= 0.75 ? 'hi' : s <= 0.25 ? 'lo' : ''}">${s >= 0.75 ? '偏强' : s <= 0.25 ? '偏弱' : '标准'}</span>`}</div>`;
  };

  function challengeHTML(): string {
    return `
      <p class="muted small">选一个主题和难度，也可以写下你的要求（例如"多来点会冰冻的对手"），DeepSeek 会设计一局 7 座擂台的挑战。玩过之后可以告诉它太难还是太简单，它会照着改。</p>
      <div class="ai-chips">${PRESETS.map((p) => `<button class="chip-opt${preset === p.id ? ' on' : ''}" data-ai-preset="${p.id}" title="${esc(p.hint)}">${p.name}</button>`).join('')}</div>
      <div class="ai-chips">${LEVELS.map(([id, name]) => `<button class="chip-opt${level === id ? ' on' : ''}" data-ai-level="${id}">${name}</button>`).join('')}</div>
      <textarea class="ai-wish" rows="2" placeholder="你的要求（可选）"></textarea>
      <button class="btn pri wide" data-ai-gen ${busy ? 'disabled' : ''}>${busy ? 'DeepSeek 设计中…（约 20~60 秒）' : spec ? '重新设计一个' : '生成挑战'}</button>
      ${spec ? `<div class="ai-spec">
        <h3>${esc(spec.title)}</h3>
        <p class="small">${esc(spec.story)}</p>
        <p class="small">主角：<b>${esc(HERO_MAP[spec.heroId]?.name ?? spec.heroId)}</b>${spec.rules.startGold !== undefined ? ` · 开局 ${spec.rules.startGold} 金` : ''}${spec.rules.lives !== undefined ? ` · 信心 ${spec.rules.lives}` : ''}${spec.rules.races ? ` · 种族 ${spec.rules.races.map((r) => RACE_INFO[r].name).join('、')}` : ''}${spec.rules.goldMul ? ` · 金币 ×${spec.rules.goldMul}` : ''}</p>
        ${spec.notes ? `<p class="muted small">设计思路：${esc(spec.notes)}</p>` : ''}
        <div class="ai-arenas">${spec.arenas.map(arenaHTML).join('')}</div>
        ${strength ? '<p class="muted small">"偏强 / 标准 / 偏弱"是和普通难度同一座擂台的对手对打 4 场的结果。</p>' : '<button class="btn sm" data-ai-check>测一下每座擂台的强度</button>'}
        <div class="sv-btns"><button class="btn pri" data-ai-start>开始挑战</button></div>
        <div class="sv-btns"><button class="btn sm" data-ai-fb="太难了，降低难度">太难了</button><button class="btn sm" data-ai-fb="太简单了，提高难度">太简单了</button><button class="btn sm" data-ai-fb="换一批完全不同的对手">换一批对手</button></div>
        <div class="ai-row"><input class="ai-fbtext" placeholder="其他意见，例如：第 5 座太强了"><button class="btn sm" data-ai-fbtext>按意见修改</button></div>
      </div>` : ''}`;
  }

  function storyHTML(): string {
    const RN: Record<string, string> = { beast: '野兽', dragon: '龙', mech: '机械', plant: '植物', spirit: '灵族' };
    return `
      <p class="muted small">让 DeepSeek 写一个全新的故事：章节、对话、首领和首领技能都由它设计，玩法和故事模式一样。不满意可以提意见让它改。</p>
      <textarea class="ai-wish" rows="2" placeholder="想要什么样的故事？例如：海边渔村被深海怪物袭击，主角一路追查真相"></textarea>
      <div class="ai-chips">${[1, 3, 5].map((n) => `<button class="chip-opt${storyN === n ? ' on' : ''}" data-ai-sn="${n}">${n} 章</button>`).join('')}</div>
      <button class="btn pri wide" data-ai-sgen ${busy ? 'disabled' : ''}>${busy ? 'DeepSeek 写作中…（约 30~90 秒）' : story ? '重新写一个' : '生成故事'}</button>
      ${story ? `<div class="ai-spec">
        <h3>${esc(story.title)}</h3>
        <p class="small">${esc(story.summary)}</p>
        <div class="ai-arenas">${story.chapters.map((c, i) => `<div class="ai-arena"><span class="ai-n">${i + 1}</span>${c.boss.img && IMAGES[c.boss.img] ? `<img class="ai-ava" src="${IMAGES[c.boss.img]}" alt="">` : c.boss.img && PARTNER_MAP[c.boss.img] ? artOrIcon(c.boss.img, PARTNER_MAP[c.boss.img].art, 'ai-ava', PARTNER_MAP[c.boss.img].icon) : avatarHTML('', c.boss.icon, 'ai-ava')}<div><b>${esc(c.name)} · ${esc(c.boss.title)}「${esc(c.boss.name)}」</b><small>${RN[c.race]} · 生命 ×${c.boss.hpMul.toFixed(2)} · ${c.boss.fixed.map(([id, st]) => `${esc(PARTNER_MAP[id]?.name ?? id)}${st > 1 ? '★' + st : ''}`).join('、') || '随机阵容'}${c.boss.traits?.length ? ` · 技能 ${c.boss.traits.map((t) => esc(TRAITS[t as keyof typeof TRAITS]?.name ?? t)).join('、')}` : ''}</small><small class="muted">${esc(c.intro[0]?.text ?? '')}</small></div></div>`).join('')}</div>
        <p class="small">主角：</p><div class="ai-chips">${HEROES.map((x) => `<button class="chip-opt${storyHero === x.id ? ' on' : ''}" data-ai-shero="${x.id}">${esc(x.name)}</button>`).join('')}</div>
        <p class="small">难度：</p><div class="ai-chips">${[['easy', '简单'], ['normal', '普通'], ['hard', '困难'], ['nightmare', '噩梦'], ['hell', '地狱']].map(([id, n]) => `<button class="chip-opt${storyDiff === id ? ' on' : ''}" data-ai-sdiff="${id}">${n}</button>`).join('')}</div>
        <div class="sv-btns"><button class="btn pri" data-ai-sstart>开始这个故事</button></div>
        <div class="ai-row"><input class="ai-sfb" placeholder="意见，例如：第二章首领再强一点、对话更幽默"><button class="btn sm" data-ai-sfb>按意见修改</button></div>
      </div>` : ''}`;
  }

  async function genStory(feedback?: string) {
    if (!h.key) return h.onNeedKey();
    const wish = (root.querySelector('.ai-wish') as HTMLTextAreaElement | null)?.value ?? '';
    busy = true;
    render();
    try {
      story = await generateStory(h.key, wish, storyN, feedback ? story ?? undefined : undefined, feedback);
      if (feedback) remember(`对 AI 故事的意见：${feedback}`);
      else if (wish.trim()) remember(`想要的故事：${wish.trim()}`);
      write(STORY_KEY, story);
    } catch (e) {
      h.toast(`生成失败：${(e as Error).message}`, true);
    }
    busy = false;
    render();
  }

  function memoryHTML(): string {
    const notes = memoryNotes();
    const tag = { user: '我写的', auto: '自动', ai: 'AI 记的' } as const;
    return `
      <p class="muted small">DeepSeek 每次接入（设计挑战、写故事、对话改内容）都会读这份记忆，省得每次重复说。里面有你的反馈、应用过的修改，以及 AI 自己觉得值得记住的偏好。只保存在这台设备上，最多 ${MEMORY_MAX} 条，满了先丢最旧的自动记录。</p>
      <div class="sv-btns"><button class="btn sm ${memoryOn() ? 'pri' : ''}" data-ai-memon>${memoryOn() ? '记忆：开启中' : '记忆：已关闭'}</button>${notes.length ? '<button class="btn sm warn" data-ai-memclear>清除全部记忆</button>' : ''}</div>
      <div class="ai-row"><input class="ai-memadd" maxlength="120" placeholder="写一条让 AI 记住的，例如：我喜欢燃烧流，不喜欢冰冻"><button class="btn sm pri" data-ai-memadd>记住</button></div>
      <div class="ai-mem">${notes.map((n, i) => `<div class="ai-memrow"><span class="ai-memtag ${n.src}">${tag[n.src]}</span><span class="ai-memt">${esc(n.t)}</span><button class="btn sm ghost" data-ai-memdel="${i}" aria-label="删除">✕</button></div>`).reverse().join('') || '<p class="muted small center">还没有记忆</p>'}</div>`;
  }

  function chatHTML(): string {
    return `
      <p class="muted small">和 DeepSeek 聊天：让它新增或修改伙伴、秘宝（例如"加一个会给相邻伙伴加速的植物"、"林间鹿太强了，削弱一点"），或设计挑战关卡。它给出的修改要你点"应用"才会生效，之后可在 设置 → 内容编辑器 里改回。</p>
      <div class="ai-chat">${chat.map((m, i) => `<div class="ai-msg ${m.role}"><p>${esc(m.text).replace(/\n/g, '<br>')}</p>
        ${m.mod ? `<div class="ai-mod">${m.mod.partners.map((p) => `<span>${artOrIcon(p.id, p.art, 'ai-mi', p.icon)}${esc(p.name)}<small>${PARTNER_MAP[p.id] && !p.id.startsWith('ai_') ? '修改' : '新增'}</small></span>`).join('')}${m.mod.relics.map((r) => `<span>💎${esc(r.name)}<small>秘宝</small></span>`).join('')}
          <button class="btn sm ${m.applied ? '' : 'pri'}" data-ai-apply="${i}" ${m.applied ? 'disabled' : ''}>${m.applied ? '已应用' : '应用到游戏'}</button></div>` : ''}
        ${m.tune ? `<div class="ai-mod">${Object.entries(m.tune).map(([k, v]) => `<span>${esc(k.replace(/^config\.|^enchant\./, ''))}：${getPath(k)} → <b>${v}</b></span>`).join('')}
          <button class="btn sm ${m.tuneApplied ? '' : 'pri'}" data-ai-tune="${i}" ${m.tuneApplied ? 'disabled' : ''}>${m.tuneApplied ? '已应用' : '应用数值'}</button></div>` : ''}
        ${m.challenge ? `<div class="ai-mod"><span>🏆 ${esc(m.challenge.title)}</span><button class="btn sm pri" data-ai-chstart="${i}">用这个挑战开始</button></div>` : ''}</div>`).join('') || '<p class="muted small center">还没有对话</p>'}
        ${busy ? '<div class="ai-msg assistant"><p>DeepSeek 正在思考…</p></div>' : ''}</div>
      <div class="ai-row"><textarea class="ai-input" rows="2" placeholder="对 DeepSeek 说…"></textarea><button class="btn pri" data-ai-send ${busy ? 'disabled' : ''}>发送</button></div>
      ${chat.length ? '<button class="btn sm ghost" data-ai-clear>清空对话</button>' : ''}
      <details class="ai-reset"><summary>恢复默认</summary>
        <p class="muted small">把 AI 或你自己做过的修改恢复成游戏原样（存档和进度不受影响）：</p>
        <div class="sv-btns"><button class="btn sm" data-ai-reset="tune">恢复默认数值<small>经济、难度、附魔、爬塔等</small></button><button class="btn sm" data-ai-reset="mods">恢复默认伙伴和秘宝<small>删掉所有新增 / 修改</small></button><button class="btn sm warn" data-ai-reset="all">全部恢复默认</button></div>
      </details>`;
  }

  function render() {
    root.innerHTML = `<div class="tuner ai-studio">
      <div class="tn-head"><b>AI 工坊 · DeepSeek</b><button class="btn sm" data-ai-back>‹ 返回</button></div>
      ${h.key ? '' : '<p class="me-msg">还没有设置 DeepSeek API Key。<button class="btn sm" data-ai-key>去设置</button></p>'}
      <div class="ai-tabs"><button class="st-tab${cur === 'challenge' ? ' on' : ''}" data-ai-tab="challenge">AI 挑战</button><button class="st-tab${cur === 'story' ? ' on' : ''}" data-ai-tab="story">AI 故事</button><button class="st-tab${cur === 'chat' ? ' on' : ''}" data-ai-tab="chat">对话改内容</button><button class="st-tab${cur === 'memory' ? ' on' : ''}" data-ai-tab="memory">记忆 ${memoryNotes().length}</button></div>
      ${cur === 'challenge' ? challengeHTML() : cur === 'story' ? storyHTML() : cur === 'memory' ? memoryHTML() : chatHTML()}
      <div class="toast"></div>
    </div>`;
    const box = root.querySelector('.ai-chat');
    if (box) box.scrollTop = box.scrollHeight;
  }

  async function gen(feedback?: string) {
    if (!h.key) return h.onNeedKey();
    busy = true;
    render();
    try {
      const wish = (root.querySelector('.ai-wish') as HTMLTextAreaElement | null)?.value ?? '';
      spec = await generateChallenge(h.key, preset, level, wish, feedback ? spec ?? undefined : undefined, feedback);
      if (feedback) addMemo(`${levelName(level)}难度时说过：${feedback}`);
      strength = null;
      write(CH_KEY, spec);
    } catch (e) {
      h.toast(`生成失败：${(e as Error).message}`, true);
    }
    busy = false;
    render();
  }

  async function send() {
    if (!h.key) return h.onNeedKey();
    const ta = root.querySelector('.ai-input') as HTMLTextAreaElement | null;
    const text = ta?.value.trim();
    if (!text) return;
    chat.push({ role: 'user', text });
    busy = true;
    render();
    try {
      const history = chat.slice(-10).map((m) => ({ role: m.role, content: m.role === 'user' ? m.text : JSON.stringify({ reply: m.text, mod: m.mod ? { partners: m.mod.partners, relics: m.mod.relics } : null }).slice(0, 4000) }));
      const reply = await askDeepseekChat(h.key, [{ role: 'system', content: workshopPrompt() + memoryPrompt() }, ...history], 120000, 3000);
      chat.push(parseWorkshopReply(reply));
    } catch (e) {
      chat.push({ role: 'assistant', text: `（出错了：${(e as Error).message}）` });
    }
    chat = chat.slice(-30);
    write(CHAT_KEY, chat);
    busy = false;
    render();
  }

  root.onclick = (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    const d = t.dataset;
    if (d.aiBack !== undefined) { root.onclick = null; return h.onBack(); }
    if (d.aiKey !== undefined) return h.onNeedKey();
    if (d.aiTab) { cur = d.aiTab as 'challenge' | 'chat' | 'story' | 'memory'; return render(); }
    if (d.aiMemon !== undefined) { setMemoryOn(!memoryOn()); return render(); }
    if (d.aiMemclear !== undefined) { if (gameConfirm('清除全部 AI 记忆？之后 DeepSeek 会像第一次见面一样。')) { clearMemory(); h.toast('记忆已清除'); } return render(); }
    if (d.aiMemdel) { forget(Number(d.aiMemdel)); return render(); }
    if (d.aiMemadd !== undefined) {
      const v = (root.querySelector('.ai-memadd') as HTMLInputElement).value.trim();
      if (v) { remember(v, 'user'); h.toast('记住了'); }
      return render();
    }
    if (d.aiSn) { storyN = Number(d.aiSn); return render(); }
    if (d.aiShero) { storyHero = d.aiShero; return render(); }
    if (d.aiSdiff) { storyDiff = d.aiSdiff; return render(); }
    if (d.aiSgen !== undefined && !busy) return void genStory();
    if (d.aiSfb !== undefined && !busy) {
      const v = (root.querySelector('.ai-sfb') as HTMLInputElement).value.trim();
      if (v) return void genStory(v);
      return;
    }
    if (d.aiSstart !== undefined && story) { root.onclick = null; return h.onStartStory(story, storyHero, storyDiff); }
    if (d.aiPreset) { preset = d.aiPreset; return render(); }
    if (d.aiLevel) { level = d.aiLevel; return render(); }
    if (d.aiGen !== undefined && !busy) return void gen();
    if (d.aiFb && !busy) return void gen(d.aiFb);
    if (d.aiFbtext !== undefined && !busy) {
      const v = (root.querySelector('.ai-fbtext') as HTMLInputElement).value.trim();
      if (v) return void gen(v);
      return;
    }
    if (d.aiCheck !== undefined && spec) {
      strength = spec.arenas.map((_, i) => compareArena(spec!, i));
      return render();
    }
    if (d.aiStart !== undefined && spec) { root.onclick = null; return h.onStart(spec); }
    if (d.aiSend !== undefined && !busy) return void send();
    if (d.aiClear !== undefined) { chat = []; write(CHAT_KEY, chat); return render(); }
    if (d.aiReset) {
      const what = d.aiReset === 'tune' ? '所有数值调整' : d.aiReset === 'mods' ? '所有新增 / 修改的伙伴和秘宝' : '所有数值调整和伙伴 / 秘宝修改';
      if (!gameConfirm(`恢复默认：清除${what}？`)) return;
      if (d.aiReset !== 'mods') clearData('tune');
      if (d.aiReset !== 'tune') clearData('mods');
      applyAllContent();
      remember(`玩家把${what}恢复成了默认`);
      for (const m of chat) { if (d.aiReset !== 'tune') m.applied = false; if (d.aiReset !== 'mods') m.tuneApplied = false; }
      write(CHAT_KEY, chat);
      h.toast('已恢复默认');
      return render();
    }
    if (d.aiApply) {
      const m = chat[Number(d.aiApply)];
      if (m?.mod) {
        h.toast(applyWorkshopMod(m.mod));
        remember(`应用了修改：${[...m.mod.partners.map((p) => '伙伴' + p.name), ...m.mod.relics.map((r) => '秘宝' + r.name)].join('、')}`);
        m.applied = true;
        write(CHAT_KEY, chat);
        render();
      }
      return;
    }
    if (d.aiTune) {
      const m = chat[Number(d.aiTune)];
      if (m?.tune) {
        h.toast(applyWorkshopTune(m.tune));
        remember(`调整了数值：${Object.entries(m.tune).map(([k, v]) => `${k.replace(/^config\./, '')}=${v}`).join('，')}`);
        m.tuneApplied = true;
        write(CHAT_KEY, chat);
        render();
      }
      return;
    }
    if (d.aiChstart) {
      const m = chat[Number(d.aiChstart)];
      if (m?.challenge) { root.onclick = null; h.onStart(m.challenge); }
    }
  };
  render();
}
