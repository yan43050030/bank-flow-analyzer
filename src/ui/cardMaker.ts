// 制作卡牌（2.0）：上传一张照片，选流派 / 体型 / 品质，自动配上平衡的数值，存成自制中立伙伴
import { gameConfirm } from './dialog';
import { applyMods, CARD_FRAMES, sanitizePartner } from '../core/mods';
import { applyTuning, refreshTuneBase } from '../core/tuning';
import { PARTNERS } from '../data/partners';
import type { ActionKind, PartnerDef, Race, Size, Tier } from '../core/types';
import { detailHTML, esc, tileHTML } from './components';
import { loadMod, loadTune, saveMod } from './contentStore';
import { audio } from './audio';
import { budgetCheck } from '../core/balance';
import { KIND_NAME } from './describe';

type SoundKind = 'open' | 'deploy';
const SOUND_NAME: Record<SoundKind, string> = { open: '点开卡牌时', deploy: '上场时' };
const MAX_SOUND = 300_000; // data URL 长度上限（约 220KB 的音频）
const REC_MS = 4000;

/** 录一段声音（最长 4 秒），返回 data URL */
async function recordClip(onTick: (left: number) => void): Promise<string> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(parts, { type: rec.mimeType || 'audio/webm' }))));
  rec.start();
  const t0 = Date.now();
  const iv = setInterval(() => onTick(Math.max(0, REC_MS - (Date.now() - t0))), 200);
  await new Promise((r) => setTimeout(r, REC_MS));
  clearInterval(iv);
  rec.stop();
  stream.getTracks().forEach((t) => t.stop());
  return blobToURL(await done);
}
function blobToURL(b: Blob): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
}

/** 可以选的流派：按主动效果分 */
export const CARD_STYLES: [ActionKind, string, string][] = [
  ['attack', '攻击', '⚔️'], ['poison', '剧毒', '☠️'], ['burn', '燃烧', '🔥'], ['heal', '治疗', '💚'], ['shield', '护甲', '🛡️'],
  ['regen', '恢复', '🌿'], ['freeze', '冰冻', '❄️'], ['slow', '减速', '🐌'], ['haste', '加速队友', '💨'],
];
const SIZE_NAME: Record<Size, string> = { s: '小型（1 格）', m: '中型（2 格）', l: '大型（4 格）' };
const TIER_NAME: Record<Tier, string> = { 1: '普通', 2: '稀有', 3: '史诗' };
export const CARD_RACES: [Race, string][] = [['neutral', '中立'], ['beast', '野兽'], ['dragon', '龙'], ['mech', '机械'], ['plant', '植物'], ['spirit', '精怪']];
/** 节奏：快攻（冷却短、每次弱）/ 标准 / 蓄力重击（冷却长、每次强） */
export const CARD_TEMPO: [string, string, number, number][] = [['fast', '⚡ 快攻', 0.7, 0.72], ['std', '标准', 1, 1], ['heavy', '🔨 蓄力重击', 1.5, 1.55]];
/** 成长：固定（数值满额）或打赢升级（开局弱一点、越打越强） */
export const CARD_GROWTH: [number, string, number, number][] = [[0, '固定等级', 0, 1], [3, '成长 3 级（每级 +10%）', 10, 0.9], [5, '成长 5 级（每级 +8%）', 8, 0.85], [10, '成长 10 级（每级 +6%）', 6, 0.8]];
/** 特技：多一个能力，主效果数值相应打折 */
export const CARD_PERKS: [string, string, number][] = [['none', '无', 1], ['crit', '💥 暴击 +20%', 0.85], ['combo', '🗡 连击（次数 ×2，每下减半）', 0.5], ['lifesteal', '🩸 吸血 15%', 0.88], ['grievous', '✂️ 重伤 30%', 0.92], ['resist', '🧿 抗毒 / 抗火 / 抗控 +30', 0.9]];
export interface MakerOpts { kind: ActionKind; kinds?: ActionKind[]; custom?: { cd?: number; vals?: number[] }; size: Size; tier: Tier; seed: number; race?: Race; frame?: string; tempo?: string; growth?: number; perk?: string; line?: string }

/** 能当模板的内置伙伴：主动型、没有自毁 / 亡语 / 孵化这些特殊机制 */
function templates(kind: ActionKind): PartnerDef[] {
  return PARTNERS.filter((p) => !p.id.startsWith('mod_') && !p.token && !p.retired && !p.legend && p.cd && !p.durability && !p.expire && !p.deathSpawn && !p.deathActions && p.actions[0]?.kind === kind);
}
/** 这个流派有哪些体型 / 品质可选 */
export function options(kind: ActionKind) {
  const t = templates(kind);
  return { sizes: [...new Set(t.map((p) => p.size))].sort() as Size[], tiers: [...new Set(t.map((p) => p.tier))].sort() as Tier[], has: (s: Size, r: Tier) => t.some((p) => p.size === s && p.tier === r) };
}

/** 按选择生成一张平衡的卡：直接沿用同流派、同体型、同品质的内置伙伴数值（没有触发效果的优先） */
export function buildCard(o: { id: string; name: string; flavor?: string } & Partial<MakerOpts> & { kind: ActionKind; size: Size; tier: Tier }): PartnerDef | null {
  const all = templates(o.kind);
  let pool = all.filter((p) => p.size === o.size && p.tier === o.tier);
  if (!pool.length) pool = all.filter((p) => p.tier === o.tier);
  if (!pool.length) pool = all;
  if (!pool.length) return null;
  const plain = pool.filter((p) => !p.triggers?.length && !p.reflectPer10Shield);
  const list = plain.length ? plain : pool;
  const t = list[Math.abs(o.seed ?? 0) % list.length];
  const style = CARD_STYLES.find((s) => s[0] === o.kind);
  const card: PartnerDef = {
    id: o.id, name: o.name.trim().slice(0, 8) || '我的伙伴', icon: style?.[2] ?? '✨', art: '', race: 'neutral',
    size: t.size, orient: t.orient, tier: t.tier, cd: t.cd, actions: JSON.parse(JSON.stringify(t.actions)),
    ...(t.crit ? { crit: t.crit } : {}), ...(t.critDmg ? { critDmg: t.critDmg } : {}), ...(t.starMult ? { starMult: [...t.starMult] as [number, number, number] } : {}),
    ...(t.price ? { price: t.price } : {}), ...(t.lifesteal ? { lifesteal: t.lifesteal } : {}),
    flavor: (o.flavor?.trim() || `自制卡牌 · 数值参照「${t.name}」`).slice(0, 200),
  };
  // 自定义：种族、边框、台词、节奏、成长、特技（数值按选择打折，保持平衡）
  card.race = o.race ?? 'neutral';
  if (o.frame) card.frame = o.frame;
  if (o.line?.trim()) card.line = o.line.trim().slice(0, 30);
  const tempo = CARD_TEMPO.find((x) => x[0] === o.tempo) ?? CARD_TEMPO[1];
  const growth = CARD_GROWTH.find((x) => x[0] === (o.growth ?? 0)) ?? CARD_GROWTH[0];
  const perk = CARD_PERKS.find((x) => x[0] === o.perk) ?? CARD_PERKS[0];
  if (card.cd) card.cd = Math.round(card.cd * tempo[2] * 10) / 10;
  // 多个效果：每个效果分到 1/n 的预算（按"每秒价值"折算到这张卡的冷却），合起来和单效果卡一样强
  const kinds = [...new Set([o.kind, ...(o.kinds ?? [])])].slice(0, 3);
  if (kinds.length > 1 && card.cd) {
    const n = kinds.length;
    // 模板自带的次要效果去掉，换成玩家选的附加效果（最多 4 个效果）
    const main = card.actions.filter((a) => a.kind === o.kind);
    card.actions = (main.length ? main : card.actions.slice(0, 1)).map((a) => ({ ...a, value: a.value / n }));
    for (const k of kinds.slice(1)) {
      const ts = templates(k);
      const tp = ts.find((p) => p.size === t.size && p.tier === t.tier) ?? ts.find((p) => p.tier === t.tier) ?? ts[0];
      const a0 = tp?.actions[0];
      if (!tp?.cd || !a0) continue;
      // 体型不同按格子数换算（模板是小型、这张是中型就 ×2）
      const cellsK = ({ s: 1, m: 2, l: 4 } as Record<Size, number>)[t.size] / ({ s: 1, m: 2, l: 4 } as Record<Size, number>)[tp.size];
      card.actions.push({ ...JSON.parse(JSON.stringify(a0)), value: (a0.value / tp.cd) * card.cd * cellsK / n });
    }
  }
  const f = tempo[3] * growth[3] * perk[2];
  card.actions = card.actions.map((a, i) => ({ ...a, value: Math.max(1, Math.round(a.value * f)), ...(perk[0] === 'combo' && i === 0 ? { hits: (a.hits ?? 1) * 2 } : {}) }));
  if (growth[0]) card.levelUp = { max: growth[0], pct: growth[2] };
  if (perk[0] === 'crit') card.crit = (card.crit ?? 0) + 20;
  if (perk[0] === 'lifesteal') card.lifesteal = (card.lifesteal ?? 0) + 15;
  if (perk[0] === 'grievous') card.grievous = 30;
  if (perk[0] === 'resist') Object.assign(card, { resPoison: 30, resBurn: 30, controlResist: 30 });
  // 手动改过的数值（冷却 / 每个效果）最后覆盖上去
  const cu = o.custom;
  if (cu?.cd && card.cd) card.cd = Math.max(0.5, Math.min(30, Math.round(cu.cd * 10) / 10));
  cu?.vals?.forEach((v, i) => { if (card.actions[i] && Number.isFinite(v) && v > 0) card.actions[i].value = Math.round(v); });
  (card as PartnerDef & { mk?: MakerOpts }).mk = { kind: o.kind, kinds: kinds.length > 1 ? kinds : undefined, custom: cu && (cu.cd || cu.vals?.some((v) => v > 0)) ? cu : undefined, size: o.size, tier: o.tier, seed: o.seed ?? 0, race: card.race, frame: o.frame, tempo: tempo[0], growth: growth[0], perk: perk[0], line: card.line };
  return sanitizePartner(card);
}

/** 照片 → 居中裁成正方形、压缩成小图（webp，失败就 jpeg） */
export function photoToDataURL(file: File, size = 320, ratio = 1): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      // ratio = 宽 / 高：头像 1（正方形），全身像 0.75（竖版 3:4）
      const sw = Math.min(img.width, img.height * ratio), sh = sw / ratio;
      const c = document.createElement('canvas');
      c.width = Math.round(Math.min(size, sw));
      c.height = Math.round(c.width / ratio);
      c.getContext('2d')!.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      let url = c.toDataURL('image/webp', 0.82);
      if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
      res(url);
    };
    img.onerror = () => rej(new Error('图片读取失败'));
    img.src = URL.createObjectURL(file);
  });
}

const GM_KEY = 'hdqx-gm-defs-v1';
/** 灯灵在局里定制过的卡（存在本机，供回放 / 冠军阵容认卡） */
function loadGmCards(): PartnerDef[] {
  try { return (JSON.parse(localStorage.getItem(GM_KEY) ?? '[]') as PartnerDef[]).filter((d) => d?.id?.startsWith('gm_')); } catch { return []; }
}
function deleteGmCard(id: string) {
  try { localStorage.setItem(GM_KEY, JSON.stringify(loadGmCards().filter((d) => d.id !== id))); } catch { /* 忽略 */ }
}

export function mountCardMaker(root: HTMLElement, onBack: () => void) {
  const blank = () => ({ name: '', kind: 'attack' as ActionKind, kinds: [] as ActionKind[], custom: {} as { cd?: number; vals?: number[] }, size: 's' as Size, tier: 1 as Tier, flavor: '', line: '', photo: '', full: '', seed: 0, race: 'neutral' as Race, frame: '', tempo: 'std', growth: 0, perk: 'none', editing: '' });
  const st = { ...blank(), msg: '', sounds: {} as Partial<Record<SoundKind, string>>, recording: '' as '' | SoundKind, recLeft: 0 };
  const fix = () => {
    const o = options(st.kind);
    if (!o.sizes.includes(st.size)) st.size = o.sizes[0];
    if (!o.has(st.size, st.tier)) st.tier = o.tiers.find((r) => o.has(st.size, r)) ?? o.tiers[0];
  };
  const PREVIEW_ID = 'mod_preview_card';
  const opts = () => ({ name: st.name || '我的伙伴', kind: st.kind, kinds: [st.kind, ...st.kinds.filter((k) => k !== st.kind)], custom: st.custom, size: st.size, tier: st.tier, flavor: st.flavor, seed: st.seed, race: st.race, frame: st.frame || undefined, tempo: st.tempo, growth: st.growth, perk: st.perk, line: st.line });
  const reapply = (mod = loadMod()) => { applyMods(mod); refreshTuneBase(); applyTuning(loadTune()); };

  const previewHTML = (mod = loadMod()) => {
    const card = buildCard({ id: PREVIEW_ID, ...opts() });
    if (!card) return { card, html: '<p class="muted small">这个组合暂时没有可参照的数值</p>' };
    // 预览：临时把卡挂进图鉴，渲染完就撤掉
    const imgs: Record<string, string> = { ...mod.images };
    if (st.photo) imgs[PREVIEW_ID] = st.photo;
    if (st.full) imgs[PREVIEW_ID + '_full'] = st.full;
    applyMods({ partners: [...mod.partners, card], relics: mod.relics, images: imgs, v: 1 as const });
    const bc = budgetCheck(PREVIEW_ID);
    const html = `<div class="cm-tilebox">${tileHTML({ uid: -1, defId: PREVIEW_ID, star: 1 })}</div>` + strengthHTML(bc.ratio) + detailHTML(PREVIEW_ID, 1);
    reapply(mod);
    return { card, html };
  };
  const strengthHTML = (r: number | null) => {
    if (r === null) return '';
    const tag = r > 1.3 ? '<b class="bad">偏强</b>' : r < 0.75 ? '<b class="muted">偏弱</b>' : '<b class="good">平衡</b>';
    return `<p class="cm-power small">强度：标准的 <b>${r}</b> 倍 ${tag}<span class="muted">（1.0 = 和同品质同体型的自带伙伴一样强；0.8～1.2 都正常）</span></p>`;
  };
  /** 手动改数值：冷却 + 每个效果 */
  const customHTML = (card: PartnerDef | null) => {
    if (!card) return '';
    const UNIT: Partial<Record<ActionKind, string>> = { attack: '点伤害', heal: '点治疗', shield: '点护甲', poison: '层剧毒', burn: '层燃烧', regen: '层恢复', haste: '秒加速', slow: '秒减速', freeze: '秒冰冻' };
    const changed = !!(st.custom.cd || st.custom.vals?.some((v) => v > 0));
    return `<details class="cm-custom"${changed ? ' open' : ''}><summary>✏️ 手动改数值${changed ? '（已改）' : ''}</summary>
      <p class="muted small">上面的选项会自动算出平衡的数值；想自己定就在这里改，下面的强度会实时提示是否超标。</p>
      <div class="tn-grid">
        ${card.cd ? `<label class="tn-f${st.custom.cd ? ' changed' : ''}"><span>冷却（秒，越小出手越快）</span><input type="number" step="0.1" min="0.5" max="30" data-cm-cu="cd" value="${card.cd}"></label>` : ''}
        ${card.actions.map((a, i) => `<label class="tn-f${st.custom.vals?.[i] ? ' changed' : ''}"><span>${KIND_NAME[a.kind] ?? a.kind}${a.hits && a.hits > 1 ? `（×${a.hits} 下）` : ''}（每次几${UNIT[a.kind] ?? '点'}）</span><input type="number" step="1" min="1" max="999" data-cm-cu="${i}" value="${a.value}"></label>`).join('')}
      </div>
      ${changed ? '<button class="chip" data-cm="uncustom">↺ 恢复自动数值</button>' : ''}
    </details>`;
  };
  const render = () => {
    fix();
    const o = options(st.kind);
    const mod = loadMod();
    const mine = mod.partners.filter((p) => p.id.startsWith('mod_'));
    const gm = loadGmCards();
    const { card, html: preview } = previewHTML(mod);
    // 重画时保留滚动位置和展开状态（否则每点一下都跳回顶部）
    const prevScroll = root.querySelector('.tuner')?.scrollTop ?? 0;
    const prevOpen = [...root.querySelectorAll('.tuner details')].map((d) => (d as HTMLDetailsElement).open);
    const chip = (k: string, v: string, on: boolean, label: string, dis = false, pre = '') => `<button class="chip${on ? ' on' : ''}" data-cm="${k}" data-v="${v}"${dis ? ' disabled' : ''}>${pre}${esc(label)}</button>`;
    const ava = (id: string, icon: string, imgs: Record<string, string>) => (imgs[id] ? `<img class="pimg me-ava" src="${imgs[id]}" alt="">` : `<span class="me-ava">${esc(icon)}</span>`);
    root.innerHTML = `<div class="tuner card-maker">
      <div class="tn-head"><b>${st.editing ? '修改卡牌' : '制作卡牌'}</b><span><button class="btn sm pri" data-cm="back">完成</button></span></div>
      <p class="muted small">用照片做一张自己的伙伴卡。基础数值照着同流派、同体型、同品质的现有伙伴配好；节奏、成长、特技会把数值相应打折或加强，不会破坏平衡。开局时可以选择是否加入。</p>
      <div class="cm-photo">
        <div class="cm-pics">
          <div><label class="cm-pic">${st.photo ? `<img src="${st.photo}" alt="">` : '<span>📷<br>头像<br>（方形）</span>'}<input type="file" accept="image/*" data-cm-photo="ava" hidden></label><small>头像${st.photo ? ' <a data-cm="unphoto" data-v="ava">✕</a>' : ''}</small></div>
          <div><label class="cm-pic full">${st.full ? `<img src="${st.full}" alt="">` : '<span>🖼<br>全身像<br>（竖版）</span>'}<input type="file" accept="image/*" data-cm-photo="full" hidden></label><small>全身像${st.full ? ' <a data-cm="unphoto" data-v="full">✕</a>' : ''}</small></div>
        </div>
        <div class="cm-fields">
          <label class="tn-f"><span>名字（最多 8 个字）</span><input type="text" maxlength="8" data-cm-name value="${esc(st.name)}" placeholder="我的伙伴"></label>
          <label class="tn-f"><span>介绍（可不填）</span><input type="text" maxlength="60" data-cm-flavor value="${esc(st.flavor)}" placeholder="一句话背景故事"></label>
          <label class="tn-f"><span>台词（点开 / 上场时朗读）</span><input type="text" maxlength="30" data-cm-line value="${esc(st.line)}" placeholder="例如：看我的厉害！"></label>
        </div>
      </div>
      <div class="hs-row"><span>主效果</span>${CARD_STYLES.map(([k, n, ic]) => chip('kind', k, st.kind === k, `${ic} ${n}`)).join('')}</div>
      <div class="hs-row"><span>附加效果</span>${CARD_STYLES.filter(([k]) => k !== st.kind).map(([k, n, ic]) => chip('kind2', k, st.kinds.includes(k), `${ic} ${n}`, !st.kinds.includes(k) && st.kinds.filter((x) => x !== st.kind).length >= 2)).join('')}</div>
      <p class="muted small">附加效果最多选 2 个（例如攻击 + 治疗 + 燃烧）。每次出手会把几个效果都放一遍，效果越多、每个越弱，总强度不变。</p>
      <div class="hs-row"><span>体型</span>${(['s', 'm', 'l'] as Size[]).map((x) => chip('size', x, st.size === x, SIZE_NAME[x], !o.sizes.includes(x))).join('')}</div>
      <div class="hs-row"><span>稀有</span>${([1, 2, 3] as Tier[]).map((r) => chip('tier', String(r), st.tier === r, TIER_NAME[r], !o.has(st.size, r))).join('')}<button class="chip" data-cm="reroll">🎲 换一套数值</button></div>
      <div class="hs-row"><span>种族</span>${CARD_RACES.map(([k, n]) => chip('race', k, st.race === k, n)).join('')}</div>
      <div class="hs-row"><span>节奏</span>${CARD_TEMPO.map(([k, n]) => chip('tempo', k, st.tempo === k, n)).join('')}</div>
      <div class="hs-row"><span>成长</span>${CARD_GROWTH.map(([k, n]) => chip('growth', String(k), st.growth === k, n)).join('')}</div>
      <div class="hs-row"><span>特技</span>${CARD_PERKS.map(([k, n]) => chip('perk', k, st.perk === k, n)).join('')}</div>
      <div class="hs-row"><span>边框</span>${chip('frame', '', !st.frame, '按稀有度')}${CARD_FRAMES.map(([k, n]) => chip('frame', k, st.frame === k, n, false, `<i class="fr-swatch fr-${k}"></i>`)).join('')}</div>
      <p class="muted small">节奏：快攻冷却 ×0.7、数值 ×0.72；蓄力重击冷却 ×1.5、数值 ×1.55。成长卡开局数值打 9 / 8.5 / 8 折，在阵上每打赢一场升 1 级，满级比固定卡强。特技会让主效果打折。</p>
      ${customHTML(card)}
      <div class="cm-preview">${preview}</div>
      <div class="cm-sounds"><b>🔊 声音（可不填）</b><small class="muted">点开卡牌、上场（开战亮相）时播放。可以自己录（最长 4 秒），也可以上传一段音频（200KB 以内）。没有录音时会用系统语音朗读上面的台词。</small>
        ${(['open', 'deploy'] as SoundKind[]).map((k) => `<div class="hs-row"><span>${SOUND_NAME[k]}</span>${st.recording === k ? `<button class="chip on" disabled>🔴 录音中… ${Math.ceil(st.recLeft / 1000)}</button>` : `<button class="chip" data-cm="rec" data-v="${k}"${st.recording ? ' disabled' : ''}>🎙 录音</button>`}<label class="chip">📁 上传<input type="file" accept="audio/*" data-cm-sound="${k}" hidden></label>${st.sounds[k] ? `<button class="chip" data-cm="play" data-v="${k}">▶ 试听</button><button class="chip" data-cm="unsound" data-v="${k}">✕</button>` : '<small class="muted">未设置</small>'}</div>`).join('')}
      </div>
      <button class="btn pri big wide" data-cm="save"${card ? '' : ' disabled'}>${st.editing ? '保存修改' : '保存这张卡'}</button>
      ${st.editing ? '<button class="btn ghost wide" data-cm="cancel">取消修改，做一张新的</button>' : ''}
      ${st.msg ? `<p class="good">${esc(st.msg)}</p>` : ''}
      <details open><summary>我做的卡（${mine.length}）</summary>
        ${mine.map((p) => `<div class="me-row">${ava(p.id, p.icon, mod.images)}<div class="me-txt"><b>${esc(p.name)}</b><small>${TIER_NAME[p.tier]} · ${SIZE_NAME[p.size]}${p.levelUp ? ` · 成长 ${p.levelUp.max} 级` : ''}</small></div>${mod.sounds?.[p.id] ? `<button class="btn sm" data-cm="playmine" data-v="${p.id}">🔊</button>` : ''}${(p as PartnerDef & { mk?: MakerOpts }).mk ? `<button class="btn sm" data-cm="edit" data-v="${p.id}">修改</button>` : ''}<button class="btn sm danger" data-cm="del" data-v="${p.id}">删除</button></div>`).join('') || '<p class="muted small">还没有</p>'}
        <p class="muted small">想改得更细（触发效果、冷却、数值），去「设置 → 修改器」编辑；也能导出模组码分享给朋友。</p>
      </details>
      ${gm.length ? `<details><summary>灯灵定制过的卡（${gm.length}）</summary>
        ${gm.map((p) => `<div class="me-row">${ava(p.id, p.icon, mod.images)}<div class="me-txt"><b>${esc(p.name)}</b><small>${TIER_NAME[p.tier as Tier] ?? ''} · ${SIZE_NAME[p.size] ?? ''}</small></div><button class="btn sm danger" data-cm="delgm" data-v="${p.id}">删除</button></div>`).join('')}
        <p class="muted small">灯灵在局里定制的卡只在那一局有效，这里记着是为了回放和冠军阵容能认出来；删掉后，用到它的旧回放会显示成未知伙伴。</p>
      </details>` : ''}
    </div>`;
    const tn = root.querySelector('.tuner');
    if (prevOpen.length) root.querySelectorAll('.tuner details').forEach((d, i) => { if (prevOpen[i] !== undefined) (d as HTMLDetailsElement).open = prevOpen[i]; });
    if (tn) tn.scrollTop = prevScroll;
  };

  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('[data-cm]') as HTMLElement | null;
    if (!b || (b as HTMLButtonElement).disabled) return;
    const v = b.dataset.v ?? '';
    switch (b.dataset.cm) {
      case 'back':
        root.onclick = root.onchange = root.oninput = null;
        return onBack();
      case 'kind': st.kind = v as ActionKind; st.kinds = st.kinds.filter((k) => k !== st.kind); st.seed = 0; st.custom = {}; break;
      case 'kind2': st.kinds = st.kinds.includes(v as ActionKind) ? st.kinds.filter((k) => k !== v) : [...st.kinds, v as ActionKind].slice(0, 2); st.custom = {}; break;
      case 'uncustom': st.custom = {}; break;
      case 'size': st.size = v as Size; st.seed = 0; st.custom = {}; break;
      case 'tier': st.tier = Number(v) as Tier; st.seed = 0; st.custom = {}; break;
      case 'race': st.race = v as Race; break;
      case 'tempo': st.tempo = v; break;
      case 'growth': st.growth = Number(v); break;
      case 'perk': st.perk = v; break;
      case 'frame': st.frame = v; break;
      case 'reroll': st.seed++; st.custom = {}; break;
      case 'unphoto': if (v === 'full') st.full = ''; else st.photo = ''; break;
      case 'cancel': Object.assign(st, blank(), { sounds: {}, msg: '' }); break;
      case 'edit': {
        const mod = loadMod();
        const p = mod.partners.find((x) => x.id === v) as (PartnerDef & { mk?: MakerOpts }) | undefined;
        if (!p?.mk) return;
        Object.assign(st, blank(), { name: p.name, flavor: p.flavor?.startsWith('自制卡牌 · ') ? '' : p.flavor ?? '', line: p.line ?? '', photo: mod.images[p.id] ?? '', full: mod.images[p.id + '_full'] ?? '', kind: p.mk.kind, kinds: (p.mk.kinds ?? []).filter((k) => k !== p.mk!.kind), custom: p.mk.custom ?? {}, size: p.mk.size, tier: p.mk.tier, seed: p.mk.seed, race: p.mk.race ?? 'neutral', frame: p.mk.frame ?? '', tempo: p.mk.tempo ?? 'std', growth: p.mk.growth ?? 0, perk: p.mk.perk ?? 'none', editing: p.id });
        st.sounds = { ...(mod.sounds?.[p.id] ?? {}) };
        st.msg = `正在修改「${p.name}」`;
        requestAnimationFrame(() => { const tn = root.querySelector('.tuner'); if (tn) tn.scrollTop = 0; });
        break;
      }
      case 'play': if (st.sounds[v as SoundKind]) new Audio(st.sounds[v as SoundKind]!).play().catch(() => undefined); return;
      case 'playmine': { const so = loadMod().sounds?.[v]; const src = so?.deploy ?? so?.open; if (src) new Audio(src).play().catch(() => undefined); return; }
      case 'unsound': delete st.sounds[v as SoundKind]; break;
      case 'rec': {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { st.msg = '这个设备不支持录音，可以用「上传」'; break; }
        const k = v as SoundKind;
        st.recording = k; st.recLeft = REC_MS; st.msg = '';
        audio.stopVoice();
        recordClip((left) => { st.recLeft = left; render(); })
          .then((url) => { if (url.length > MAX_SOUND) st.msg = '录得太长了，再录短一点'; else st.sounds[k] = url; })
          .catch(() => { st.msg = '没法录音：请允许使用麦克风（手机安装版可能要更新安装包），或者用「上传」'; })
          .finally(() => { st.recording = ''; render(); });
        break;
      }
      case 'del': {
        if (!gameConfirm('删除这张卡？')) return;
        const mod = loadMod();
        mod.partners = mod.partners.filter((p) => p.id !== v);
        delete mod.images[v];
        delete mod.images[v + '_full'];
        delete mod.sounds?.[v];
        saveMod(mod);
        reapply(mod);
        if (st.editing === v) Object.assign(st, blank());
        st.msg = '已删除';
        break;
      }
      case 'delgm': {
        if (!gameConfirm('删除这张灯灵定制的卡？')) return;
        deleteGmCard(v);
        st.msg = '已删除';
        break;
      }
      case 'save': {
        const id = st.editing || `mod_c${Date.now().toString(36)}`;
        const card = buildCard({ id, ...opts() });
        if (!card) return;
        const mod = loadMod();
        mod.partners = [...mod.partners.filter((p) => p.id !== id), card];
        for (const [k, img] of [[id, st.photo], [id + '_full', st.full]] as const) { if (img) mod.images[k] = img; else delete mod.images[k]; }
        if (st.sounds.open || st.sounds.deploy) (mod.sounds ??= {})[id] = { ...st.sounds };
        else delete mod.sounds?.[id];
        if (!saveMod(mod)) { st.msg = '保存失败：本机存储空间不够，删掉几张卡或去掉全身像再试'; break; }
        reapply(mod);
        st.msg = st.editing ? `「${card.name}」已修改` : `「${card.name}」已保存，新开一局就会出现在商店里`;
        Object.assign(st, blank(), { sounds: {} });
        break;
      }
      default: return;
    }
    render();
  };
  root.oninput = (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-cm-name]')) st.name = t.value;
    if (t.matches('[data-cm-flavor]')) st.flavor = t.value;
    if (t.matches('[data-cm-line]')) st.line = t.value;
  };
  root.onchange = (e) => {
    const t = e.target as HTMLInputElement;
    // 文字框改完只刷新预览，不重画整页（否则正在点的下一个输入框会被清掉）
    if (t.matches('[data-cm-cu]')) {
      const k = t.dataset.cmCu!;
      const v = Number(t.value);
      if (k === 'cd') st.custom.cd = Number.isFinite(v) && v > 0 ? v : undefined;
      else { st.custom.vals = [...(st.custom.vals ?? [])]; st.custom.vals[Number(k)] = Number.isFinite(v) && v > 0 ? v : 0; }
      render();
      return;
    }
    if (t.matches('[data-cm-name],[data-cm-flavor],[data-cm-line]')) { const box = root.querySelector('.cm-preview'); if (box) box.innerHTML = previewHTML().html; return; }
    if (t.matches('[data-cm-sound]')) {
      const k = t.dataset.cmSound as SoundKind;
      const f = t.files?.[0];
      if (!f) return;
      blobToURL(f).then((u) => {
        if (!u.startsWith('data:audio/')) st.msg = '这不是音频文件';
        else if (u.length > MAX_SOUND) st.msg = '音频太大了（200KB 以内），剪短一点再传';
        else { st.sounds[k] = u; st.msg = ''; }
        render();
      }, () => { st.msg = '读取失败，换一个文件试试'; render(); });
      return;
    }
    if (!t.matches('[data-cm-photo]')) return;
    const f = t.files?.[0];
    if (!f) return;
    const full = t.dataset.cmPhoto === 'full';
    photoToDataURL(f, full ? 420 : 320, full ? 0.75 : 1).then((u) => { if (full) st.full = u; else st.photo = u; st.msg = ''; render(); }, () => { st.msg = '图片读取失败，换一张试试'; render(); });
  };
  render();
}
