// 制作卡牌（2.0）：上传一张照片，选流派 / 体型 / 品质，自动配上平衡的数值，存成自制中立伙伴
import { applyMods, sanitizePartner } from '../core/mods';
import { applyTuning, refreshTuneBase } from '../core/tuning';
import { PARTNERS } from '../data/partners';
import type { ActionKind, PartnerDef, Size, Tier } from '../core/types';
import { detailHTML, esc } from './components';
import { loadMod, loadTune, saveMod } from './contentStore';
import { audio } from './audio';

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
export function buildCard(o: { id: string; name: string; kind: ActionKind; size: Size; tier: Tier; flavor?: string; seed?: number }): PartnerDef | null {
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
  return sanitizePartner(card);
}

/** 照片 → 居中裁成正方形、压缩成小图（webp，失败就 jpeg） */
export function photoToDataURL(file: File, size = 320): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = Math.min(size, s);
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      let url = c.toDataURL('image/webp', 0.82);
      if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
      res(url);
    };
    img.onerror = () => rej(new Error('图片读取失败'));
    img.src = URL.createObjectURL(file);
  });
}

export function mountCardMaker(root: HTMLElement, onBack: () => void) {
  const st = { name: '', kind: 'attack' as ActionKind, size: 's' as Size, tier: 1 as Tier, flavor: '', photo: '', seed: 0, msg: '', sounds: {} as Partial<Record<SoundKind, string>>, recording: '' as '' | SoundKind, recLeft: 0 };
  const fix = () => {
    const o = options(st.kind);
    if (!o.sizes.includes(st.size)) st.size = o.sizes[0];
    if (!o.has(st.size, st.tier)) st.tier = o.tiers.find((r) => o.has(st.size, r)) ?? o.tiers[0];
  };
  const PREVIEW_ID = 'mod_preview_card';

  const render = () => {
    fix();
    const o = options(st.kind);
    const mod = loadMod();
    const mine = mod.partners.filter((p) => p.id.startsWith('mod_'));
    const card = buildCard({ id: PREVIEW_ID, name: st.name || '我的伙伴', kind: st.kind, size: st.size, tier: st.tier, flavor: st.flavor, seed: st.seed });
    const chip = (k: string, v: string, on: boolean, label: string, dis = false) => `<button class="chip${on ? ' on' : ''}" data-cm="${k}" data-v="${v}"${dis ? ' disabled' : ''}>${esc(label)}</button>`;
    let preview = '<p class="muted small">这个组合暂时没有可参照的数值</p>';
    if (card) {
      // 预览：临时把卡挂进图鉴，渲染完就撤掉
      const prev = { partners: [...mod.partners, card], relics: mod.relics, images: { ...mod.images, ...(st.photo ? { [PREVIEW_ID]: st.photo } : {}) }, v: 1 as const };
      applyMods(prev);
      preview = detailHTML(PREVIEW_ID, 1);
      applyMods(mod);
      refreshTuneBase();
      applyTuning(loadTune());
    }
    root.innerHTML = `<div class="tuner card-maker">
      <div class="tn-head"><b>制作卡牌</b><span><button class="btn sm pri" data-cm="back">完成</button></span></div>
      <p class="muted small">用一张照片做一张自己的伙伴卡。数值会照着同流派、同体型、同品质的现有伙伴自动配好，不会破坏平衡；做好的卡算<b>中立</b>，开局时可以选择是否加入。</p>
      <div class="cm-photo">
        <label class="cm-pic">${st.photo ? `<img src="${st.photo}" alt="">` : '<span>📷<br>点这里<br>上传照片</span>'}<input type="file" accept="image/*" data-cm-photo hidden></label>
        <div class="cm-fields">
          <label class="tn-f"><span>名字（最多 8 个字）</span><input type="text" maxlength="8" data-cm-name value="${esc(st.name)}" placeholder="我的伙伴"></label>
          <label class="tn-f"><span>介绍（可不填）</span><input type="text" maxlength="60" data-cm-flavor value="${esc(st.flavor)}" placeholder="一句话背景故事"></label>
        </div>
      </div>
      <div class="hs-row"><span>流派</span>${CARD_STYLES.map(([k, n, ic]) => chip('kind', k, st.kind === k, `${ic} ${n}`)).join('')}</div>
      <div class="hs-row"><span>体型</span>${(['s', 'm', 'l'] as Size[]).map((s) => chip('size', s, st.size === s, SIZE_NAME[s], !o.sizes.includes(s))).join('')}</div>
      <div class="hs-row"><span>品质</span>${([1, 2, 3] as Tier[]).map((r) => chip('tier', String(r), st.tier === r, TIER_NAME[r], !o.has(st.size, r))).join('')}<button class="chip" data-cm="reroll">🎲 换一套数值</button></div>
      <div class="cm-preview">${preview}</div>
      <div class="cm-sounds"><b>🔊 声音（可不填）</b><small class="muted">点开卡牌、上场（开战亮相）时播放。可以自己录（最长 4 秒），也可以上传一段音频（200KB 以内）。不填就只有亮相特效。</small>
        ${(['open', 'deploy'] as SoundKind[]).map((k) => `<div class="hs-row"><span>${SOUND_NAME[k]}</span>${st.recording === k ? `<button class="chip on" disabled>🔴 录音中… ${Math.ceil(st.recLeft / 1000)}</button>` : `<button class="chip" data-cm="rec" data-v="${k}"${st.recording ? ' disabled' : ''}>🎙 录音</button>`}<label class="chip">📁 上传<input type="file" accept="audio/*" data-cm-sound="${k}" hidden></label>${st.sounds[k] ? `<button class="chip" data-cm="play" data-v="${k}">▶ 试听</button><button class="chip" data-cm="unsound" data-v="${k}">✕</button>` : '<small class="muted">未设置</small>'}</div>`).join('')}
      </div>
      <button class="btn pri big wide" data-cm="save"${card ? '' : ' disabled'}>保存这张卡</button>
      ${st.msg ? `<p class="good">${esc(st.msg)}</p>` : ''}
      <details open><summary>我做的卡（${mine.length}）</summary>
        ${mine.map((p) => `<div class="me-row">${mod.images[p.id] ? `<img class="pimg me-ava" src="${mod.images[p.id]}" alt="">` : `<span class="me-ava">${esc(p.icon)}</span>`}<div class="me-txt"><b>${esc(p.name)}</b><small>${TIER_NAME[p.tier]} · ${SIZE_NAME[p.size]}</small></div>${mod.sounds?.[p.id] ? `<button class="btn sm" data-cm="playmine" data-v="${p.id}">🔊</button>` : ''}<button class="btn sm danger" data-cm="del" data-v="${p.id}">删除</button></div>`).join('') || '<p class="muted small">还没有</p>'}
        <p class="muted small">想改得更细（触发效果、冷却、数值），去「设置 → 修改器」编辑；也能导出模组码分享给朋友。</p>
      </details>
    </div>`;
  };

  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('[data-cm]') as HTMLElement | null;
    if (!b || (b as HTMLButtonElement).disabled) return;
    const v = b.dataset.v ?? '';
    switch (b.dataset.cm) {
      case 'back':
        root.onclick = root.onchange = root.oninput = null;
        return onBack();
      case 'kind': st.kind = v as ActionKind; st.seed = 0; break;
      case 'size': st.size = v as Size; st.seed = 0; break;
      case 'tier': st.tier = Number(v) as Tier; st.seed = 0; break;
      case 'reroll': st.seed++; break;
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
        if (!confirm('删除这张卡？')) return;
        const mod = loadMod();
        mod.partners = mod.partners.filter((p) => p.id !== v);
        delete mod.images[v];
        delete mod.sounds?.[v];
        saveMod(mod);
        applyMods(mod);
        refreshTuneBase();
        applyTuning(loadTune());
        st.msg = '已删除';
        break;
      }
      case 'save': {
        const id = `mod_c${Date.now().toString(36)}`;
        const card = buildCard({ id, name: st.name || '我的伙伴', kind: st.kind, size: st.size, tier: st.tier, flavor: st.flavor, seed: st.seed });
        if (!card) return;
        const mod = loadMod();
        mod.partners.push(card);
        if (st.photo) mod.images[id] = st.photo;
        if (st.sounds.open || st.sounds.deploy) (mod.sounds ??= {})[id] = { ...st.sounds };
        if (!saveMod(mod)) { st.msg = '保存失败：本机存储空间不够，删掉几张卡再试'; break; }
        applyMods(mod);
        refreshTuneBase();
        applyTuning(loadTune());
        st.msg = `「${card.name}」已保存，新开一局就会出现在商店里`;
        st.name = ''; st.flavor = ''; st.photo = ''; st.seed = 0; st.sounds = {};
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
  };
  root.onchange = (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-cm-name],[data-cm-flavor]')) return render();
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
    photoToDataURL(f).then((u) => { st.photo = u; st.msg = ''; render(); }, () => { st.msg = '图片读取失败，换一张试试'; render(); });
  };
  render();
}
