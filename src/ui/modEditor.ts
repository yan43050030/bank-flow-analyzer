// 内容编辑器（修改器）：新增 / 修改伙伴和秘宝，换图片，导入导出模组码。保存在本机，立即生效
import { applyMods, decodeMod, emptyMod, encodeMod, isBuiltin, originalPartner, originalRelic, sanitizePartner, sanitizeRelic, type ModPack } from '../core/mods';
import { applyTuning, refreshTuneBase } from '../core/tuning';
import { PARTNERS, PARTNER_MAP, RACE_INFO } from '../data/partners';
import { RELICS, RELIC_MAP } from '../data/relics';
import type { Action, ActionKind, PartnerDef, RelicDef } from '../core/types';
import { KIND_NAME } from './describe';
import { detailHTML, esc } from './components';
import { artOrIcon } from './icons';
import { budgetCheck } from '../core/balance';
import { loadTune } from './tuner';

const MOD_KEY = 'hdqx-mod-v1';

export function loadMod(): ModPack {
  try {
    return decodeMod(localStorage.getItem(MOD_KEY) ?? '') ?? emptyMod();
  } catch {
    return emptyMod();
  }
}

export function saveMod(m: ModPack): boolean {
  try {
    localStorage.setItem(MOD_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false; // 多半是图片太多、存储满了
  }
}

/** 启动时调用：模组 → 数值调整 */
export function applyAllContent() {
  applyMods(loadMod());
  refreshTuneBase();
  applyTuning(loadTune());
}

const KINDS: ActionKind[] = ['attack', 'poison', 'burn', 'heal', 'shield', 'regen', 'haste', 'slow', 'freeze', 'detonate', 'shieldBash', 'maxhp'];
const SELS: [string, string][] = [['random', '随机'], ['adjacent', '相邻'], ['all', '全部'], ['self', '自己'], ['left', '左边'], ['right', '右边'], ['up', '上方'], ['down', '下方'], ['row', '同一行'], ['col', '同一列']];
const UNIT_KINDS = new Set(['haste', 'slow', 'freeze']);

/** 秘宝可用效果（主角专属的也能用） */
const FX: [string, string][] = [
  ['attackPlus', '所有直接伤害 +N'], ['cdPct', '所有伙伴冷却 -N%'], ['startShield', '开战护甲 +N'], ['lifesteal', '直接伤害 N% 吸血'], ['triggerPct', '触发型伙伴数值 +N%'],
  ['vertCd', '竖排伙伴冷却 -N 秒'], ['poisonPlus', '每次剧毒额外 +N 层'], ['burnPlus', '每次燃烧额外 +N 层'], ['healPct', '治疗恢复 +N%'], ['shieldPct', '护甲效果 +N%'],
  ['startRegen', '开战恢复 N 层'], ['freezePlus', '冰冻 +N 秒'], ['hastePlus', '加速 +N 秒'], ['slowPlus', '减速 +N 秒'], ['hpPlus', '主角生命 +N'], ['hpPct', '主角最大生命 +N%'], ['revive', '首次倒下以 N% 生命复活'], ['burnToPoison', '燃烧同时施加 N% 层剧毒'], ['critEvery', '每第 N 次激活必暴击'], ['startProg', '开战冷却进度 +N%'], ['allPct', '所有伙伴数值 +N%'], ['critPlus', '暴击率 +N%'],
  ['startEnemyPoison', '开战敌方剧毒 N 层'], ['startEnemyBurn', '开战敌方燃烧 N 层'], ['smallCdPct', '小型伙伴冷却 -N%'], ['bigValuePct', '大型伙伴数值 +N%'],
  ['beastPct', '野兽数值 +N%'], ['dragonPct', '龙族数值 +N%'], ['mechPct', '机械数值 +N%'], ['plantPct', '植物数值 +N%'], ['spiritPct', '灵族数值 +N%'],
  ['beastCdPct', '野兽冷却 -N%'], ['mechDurability', '机械耐久 +N'], ['deathPct', '自毁效果 +N%'], ['tokenStar', '亡语生成星级 +N'], ['burnPct', '燃烧伤害 +N%'],
  ['hastePct', '加速效果 +N%'], ['overhealShield', '溢出治疗 N% 转护甲'], ['beastCrit', '野兽暴击率 +N%'], ['startFreezeAll', '开战冻结敌方全部 N 秒'], ['dragonDetonate', '龙族激活引爆 N% 燃烧'],
];
const FX_NAME = Object.fromEntries(FX);

type View = { kind: 'list' } | { kind: 'partner'; id: string } | { kind: 'relic'; id: string };

export function mountModEditor(root: HTMLElement, onBack: () => void) {
  let mod = loadMod();
  let view: View = { kind: 'list' };
  let msg = '';
  let code = '';
  let draftP: PartnerDef | null = null;
  let draftR: RelicDef | null = null;

  const commit = (text: string) => {
    if (!saveMod(mod)) {
      msg = '保存失败：本机存储空间不够（图片太多？可以删掉几张图片再试）';
      return render();
    }
    applyMods(mod);
    refreshTuneBase();
    applyTuning(loadTune());
    msg = text;
    render();
  };

  const opt = (v: string, label: string, cur: unknown) => `<option value="${v}"${String(cur) === v ? ' selected' : ''}>${esc(label)}</option>`;
  const partnerOptions = () => PARTNERS.filter((p) => !p.token).map((p) => opt(p.id, `${p.name}（${RACE_INFO[p.race].name} T${p.tier} ${({ s: '小', m: '中', l: '大' })[p.size]}）`, '')).join('');
  const relicOptions = () => RELICS.map((r) => opt(r.id, `${r.name}（T${r.tier}）${r.desc}`, '')).join('');

  const listView = () => {
    const mp = mod.partners;
    const mr = mod.relics;
    const row = (type: 'partner' | 'relic', id: string, name: string, art: string, icon: string, sub: string) =>
      `<div class="me-row">${artOrIcon(id, art, 'me-ava', icon)}<div class="me-txt"><b>${esc(name)}</b><small>${esc(sub)}</small></div>
        <button class="btn sm" data-edit-${type}="${id}">编辑</button><button class="btn sm danger" data-del-${type}="${id}">${isBuiltin(id) ? '恢复' : '删除'}</button></div>`;
    return `
      <p class="muted small">在这里可以<b>新增伙伴 / 秘宝</b>，或者<b>修改游戏自带的</b>（名字、种族、体型、冷却、效果数值、图片……）。改完立即生效，新伙伴会出现在商店和敌人里。内容保存在本机，可以导出成"模组码"发给别人或备份。</p>
      <details open><summary>伙伴（${mp.length}）</summary>
        ${mp.map((p) => row('partner', p.id, p.name, p.art, p.icon, `${isBuiltin(p.id) ? '修改自带' : '新增'} · ${RACE_INFO[p.race]?.name ?? ''} · T${p.tier}`)).join('') || '<p class="muted small">还没有</p>'}
        <div class="me-new"><select data-tpl-partner>${partnerOptions()}</select>
          <button class="btn sm pri" data-new-partner>以它为模板新建</button><button class="btn sm" data-mod-partner>直接修改它</button></div>
      </details>
      <details open><summary>秘宝（${mr.length}）</summary>
        ${mr.map((r) => row('relic', r.id, r.name, r.art, r.icon, `${isBuiltin(r.id) ? '修改自带' : '新增'} · T${r.tier} · ${r.desc}`)).join('') || '<p class="muted small">还没有</p>'}
        <div class="me-new"><select data-tpl-relic>${relicOptions()}</select>
          <button class="btn sm pri" data-new-relic>以它为模板新建</button><button class="btn sm" data-mod-relic>直接修改它</button></div>
      </details>
      <details><summary>模组码：导出 / 导入</summary>
        <div class="tn-tools"><button class="btn sm" data-export>导出模组码</button><button class="btn sm" data-import>导入（合并）</button><button class="btn sm" data-import-replace>导入（替换全部）</button><button class="btn sm danger" data-clear>清空全部模组</button></div>
        <textarea class="me-code" rows="5" placeholder="导出后在这里复制；导入时把模组码粘贴到这里">${esc(code)}</textarea>
      </details>`;
  };

  const actionRow = (a: Action, i: number) => `<div class="me-act" data-i="${i}">
      <select data-a="kind">${KINDS.map((k) => opt(k, KIND_NAME[k], a.kind)).join('')}</select>
      <label>数值<input type="number" data-a="value" value="${a.value}" step="any"></label>
      <label>连击<input type="number" data-a="hits" value="${a.hits ?? 1}" min="1" max="10"></label>
      ${UNIT_KINDS.has(a.kind) ? `<label>目标<select data-a="sel">${SELS.map(([v, l]) => opt(v, l, a.sel ?? 'random')).join('')}</select></label><label>个数<input type="number" data-a="count" value="${a.count ?? 1}" min="1" max="10"></label>` : ''}
      <button class="btn sm danger" data-del-act="${i}">✕</button></div>`;

  const partnerView = (p: PartnerDef) => {
    const extra = [p.triggers?.length ? `${p.triggers.length} 条触发效果` : '', p.deathActions?.length || p.deathSpawn ? '亡语 / 自毁效果' : '', p.expire ? `${p.expire} 秒后消失` : ''].filter(Boolean);
    const img = mod.images[p.id];
    const f = (key: string, label: string, v: unknown, type = 'number', attrs = '') => `<label class="tn-f"><span>${label}</span><input type="${type}" data-f="${key}" value="${esc(String(v ?? ''))}" ${attrs}></label>`;
    return `<div class="me-form">
      <div class="me-pic">${artOrIcon(p.id, p.art, 'me-big', p.icon)}<div><label class="btn sm">换图片<input type="file" accept="image/*" data-img hidden></label>${img ? '<button class="btn sm" data-img-del>去掉图片</button>' : ''}<small class="muted">建议正方形，会自动压缩</small></div></div>
      <div class="tn-grid">
        ${f('name', '名字', p.name, 'text', 'maxlength="12"')}
        ${f('icon', '备用图标（emoji）', p.icon, 'text', 'maxlength="4"')}
        <label class="tn-f"><span>种族</span><select data-f="race">${Object.entries(RACE_INFO).map(([k, v]) => opt(k, v.name, p.race)).join('')}</select></label>
        <label class="tn-f"><span>体型</span><select data-f="size">${opt('s', '小（1 格）', p.size)}${opt('m', '中（2 格）', p.size)}${opt('l', '大（3 格）', p.size)}</select></label>
        <label class="tn-f"><span>中型朝向</span><select data-f="orient">${opt('h', '横', p.orient)}${opt('v', '竖', p.orient)}</select></label>
        <label class="tn-f"><span>品质</span><select data-f="tier">${opt('1', '普通 T1', p.tier)}${opt('2', '稀有 T2', p.tier)}${opt('3', '史诗 T3', p.tier)}</select></label>
        ${f('price', '价格（空 = 自动）', p.price, 'number', 'min="1" max="30"')}
        ${f('cd', '冷却秒数（空 = 触发型）', p.cd, 'number', 'step="0.5" min="0.5" max="30"')}
        ${f('crit', '暴击率 %', p.crit, 'number', 'min="0" max="100"')}
        ${f('durability', '耐久（激活 N 次后自毁，空 = 无）', p.durability, 'number', 'min="1" max="50"')}
      </div>
      <h4>效果（每次激活）</h4>
      ${p.actions.map(actionRow).join('') || '<p class="muted small">没有效果</p>'}
      ${p.actions.length < 4 ? '<button class="btn sm" data-add-act>＋ 添加效果</button>' : ''}
      ${extra.length ? `<label class="me-chk"><input type="checkbox" data-f="keepExtra" checked> 保留模板自带的特殊效果：${esc(extra.join('、'))}</label>` : ''}
      <label class="tn-f"><span>背景介绍</span><textarea data-f="flavor" rows="2" maxlength="200">${esc(p.flavor ?? '')}</textarea></label>
      <div class="tn-tools"><button class="btn pri" data-save>保存并生效</button><button class="btn" data-cancel>返回列表</button></div>
      ${PARTNER_MAP[p.id] ? strength(p.id) : ''}
      ${PARTNER_MAP[p.id] ? `<h4>预览（已保存的版本，普通品质）</h4><div class="me-preview">${detailHTML(p.id, 1)}</div>` : ''}
    </div>`;
  };

  const strength = (id: string) => {
    const bc = budgetCheck(id);
    if (bc.ratio === null) return '<p class="muted small">强度参考：触发型伙伴无法自动估算，建议实际打几场试试。</p>';
    const tag = bc.ratio > 1.3 ? '<b class="bad">偏强</b>' : bc.ratio < 0.75 ? '<b class="muted">偏弱</b>' : '<b class="good">合理</b>';
    return `<p class="small">强度参考：${bc.ratio} 倍预算 ${tag}<br><span class="muted">按"每秒效果 ÷ 同品质同体型的标准"估算，1.0 = 和自带伙伴持平，0.8～1.2 都算正常（触发效果、特殊能力不计入）。</span></p>`;
  };

  const DEF_VAL: Record<string, number> = { attack: 10, poison: 3, burn: 4, heal: 10, shield: 12, regen: 3, haste: 1, slow: 1, freeze: 1, detonate: 1 };

  const relicView = (r: RelicDef) => {
    const fx = Object.entries(r.effect ?? {});
    return `<div class="me-form">
      <div class="tn-grid">
        <label class="tn-f"><span>名字</span><input type="text" data-f="name" value="${esc(r.name)}" maxlength="12"></label>
        <label class="tn-f"><span>图标（emoji）</span><input type="text" data-f="icon" value="${esc(r.icon)}" maxlength="4"></label>
        <label class="tn-f"><span>品质</span><select data-f="tier">${opt('1', 'T1', r.tier)}${opt('2', 'T2', r.tier)}${opt('3', 'T3', r.tier)}</select></label>
      </div>
      <h4>效果</h4>
      ${fx.map(([k, v], i) => `<div class="me-act" data-i="${i}"><select data-x="key">${FX.map(([key, l]) => opt(key, l, k)).join('')}</select><label>N<input type="number" data-x="val" value="${v}" step="any"></label><button class="btn sm danger" data-del-fx="${i}">✕</button></div>`).join('')}
      <button class="btn sm" data-add-fx>＋ 添加效果</button>
      <label class="tn-f"><span>说明文字（空 = 按效果自动生成）</span><input type="text" data-f="desc" value="${esc(r.desc)}" maxlength="120"></label>
      <div class="tn-tools"><button class="btn pri" data-save>保存并生效</button><button class="btn" data-cancel>返回列表</button></div>
    </div>`;
  };

  function render() {
    const title = view.kind === 'list' ? '内容编辑器' : view.kind === 'partner' ? `编辑伙伴 · ${draftP?.name ?? ''}` : `编辑秘宝 · ${draftR?.name ?? ''}`;
    root.innerHTML = `<div class="tuner mod-editor">
      <div class="tn-head"><b>${esc(title)}</b><button class="btn sm" data-back>${view.kind === 'list' ? '‹ 返回' : '‹ 列表'}</button></div>
      ${msg ? `<p class="me-msg">${esc(msg)}</p>` : ''}
      ${view.kind === 'list' ? listView() : view.kind === 'partner' && draftP ? partnerView(draftP) : draftR ? relicView(draftR) : ''}
    </div>`;
  }

  /** 把表单里的内容读回草稿 */
  function readForm() {
    const el = root.querySelector('.me-form');
    if (!el) return;
    const val = (k: string) => (el.querySelector(`[data-f="${k}"]`) as HTMLInputElement | null)?.value ?? '';
    const numOrU = (k: string) => (val(k).trim() === '' ? undefined : Number(val(k)));
    if (view.kind === 'partner' && draftP) {
      const p = draftP;
      p.name = val('name').trim() || p.name;
      p.icon = val('icon').trim() || p.icon;
      p.race = val('race') as PartnerDef['race'];
      p.size = val('size') as PartnerDef['size'];
      p.orient = val('orient') as PartnerDef['orient'];
      p.tier = Number(val('tier')) as PartnerDef['tier'];
      p.price = numOrU('price');
      p.cd = numOrU('cd');
      p.crit = numOrU('crit');
      p.durability = numOrU('durability');
      p.flavor = val('flavor').trim() || undefined;
      const keep = el.querySelector('[data-f="keepExtra"]') as HTMLInputElement | null;
      if (keep && !keep.checked) {
        delete p.triggers;
        delete p.deathActions;
        delete p.deathSpawn;
        delete p.spawnCount;
        delete p.expire;
      }
      p.actions = [...el.querySelectorAll<HTMLElement>('.me-act')].map((row) => {
        const g = (k: string) => (row.querySelector(`[data-a="${k}"]`) as HTMLInputElement | null)?.value;
        const kind = g('kind') as ActionKind;
        const a: Action = { kind, value: Number(g('value')) || 0 };
        const hits = Number(g('hits'));
        if (hits > 1) a.hits = hits;
        if (UNIT_KINDS.has(kind)) {
          a.sel = (g('sel') ?? 'random') as Action['sel'];
          const c = Number(g('count') ?? 1);
          if (c > 1) a.count = c;
        }
        return a;
      });
      for (const k of ['price', 'cd', 'crit', 'durability', 'flavor'] as const) if (p[k] === undefined) delete p[k];
    } else if (view.kind === 'relic' && draftR) {
      const r = draftR;
      r.name = val('name').trim() || r.name;
      r.icon = val('icon').trim() || r.icon;
      r.tier = Number(val('tier')) as RelicDef['tier'];
      const fx: Record<string, number> = {};
      el.querySelectorAll<HTMLElement>('.me-act').forEach((row) => {
        const k = (row.querySelector('[data-x="key"]') as HTMLSelectElement).value;
        fx[k] = (fx[k] ?? 0) + (Number((row.querySelector('[data-x="val"]') as HTMLInputElement).value) || 0);
      });
      r.effect = fx;
      r.desc = val('desc').trim() || Object.entries(fx).map(([k, v]) => (FX_NAME[k] ?? k).replace('N', String(v))).join('；');
    }
  }

  const newId = (pre: string) => `mod_${pre}${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`;
  const editPartner = (src: PartnerDef, id = src.id) => {
    draftP = JSON.parse(JSON.stringify(src)) as PartnerDef;
    draftP.id = id;
    delete draftP.token;
    view = { kind: 'partner', id };
    msg = '';
    render();
  };
  const editRelic = (src: RelicDef, id = src.id) => {
    draftR = JSON.parse(JSON.stringify(src)) as RelicDef;
    draftR.id = id;
    view = { kind: 'relic', id };
    msg = '';
    render();
  };

  root.onclick = (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, label.btn');
    if (!t) return;
    const d = t.dataset;
    const sel = (k: string) => (root.querySelector(`[data-tpl-${k}]`) as HTMLSelectElement).value;
    if (d.back !== undefined) {
      if (view.kind === 'list') {
        root.onclick = null;
        root.onchange = null;
        return onBack();
      }
      view = { kind: 'list' };
      msg = '';
      return render();
    }
    if (d.cancel !== undefined) {
      view = { kind: 'list' };
      msg = '';
      return render();
    }
    if (d.newPartner !== undefined) {
      const src = PARTNER_MAP[sel('partner')];
      return editPartner({ ...src, name: src.name + '·改', flavor: undefined } as PartnerDef, newId('p'));
    }
    if (d.modPartner !== undefined) return editPartner(PARTNER_MAP[sel('partner')]);
    if (d.newRelic !== undefined) {
      const src = RELIC_MAP[sel('relic')];
      return editRelic({ ...src, name: src.name + '·改' }, newId('r'));
    }
    if (d.modRelic !== undefined) return editRelic(RELIC_MAP[sel('relic')]);
    if (d.editPartner) return editPartner(mod.partners.find((p) => p.id === d.editPartner)!);
    if (d.editRelic) return editRelic(mod.relics.find((r) => r.id === d.editRelic)!);
    if (d.delPartner) {
      const name = mod.partners.find((p) => p.id === d.delPartner)?.name ?? '';
      if (!confirm(isBuiltin(d.delPartner) ? `把「${name}」恢复成游戏自带的样子？` : `删除新伙伴「${name}」？（正在进行的冒险里如果有它，读档会失败）`)) return;
      mod.partners = mod.partners.filter((p) => p.id !== d.delPartner);
      delete mod.images[d.delPartner];
      return commit(isBuiltin(d.delPartner) ? `已恢复「${originalPartner(d.delPartner)?.name ?? name}」` : `已删除「${name}」`);
    }
    if (d.delRelic) {
      const name = mod.relics.find((r) => r.id === d.delRelic)?.name ?? '';
      if (!confirm(isBuiltin(d.delRelic) ? `把「${name}」恢复成游戏自带的样子？` : `删除新秘宝「${name}」？`)) return;
      mod.relics = mod.relics.filter((r) => r.id !== d.delRelic);
      delete mod.images[d.delRelic];
      return commit(isBuiltin(d.delRelic) ? `已恢复「${originalRelic(d.delRelic)?.name ?? name}」` : `已删除「${name}」`);
    }
    if (d.addAct !== undefined && draftP) {
      readForm();
      draftP.actions.push({ kind: 'attack', value: 10 });
      return render();
    }
    if (d.delAct !== undefined && draftP) {
      readForm();
      draftP.actions.splice(Number(d.delAct), 1);
      return render();
    }
    if (d.addFx !== undefined && draftR) {
      readForm();
      const free = FX.find(([k]) => !(k in draftR!.effect));
      if (free) draftR.effect = { ...draftR.effect, [free[0]]: 1 };
      return render();
    }
    if (d.delFx !== undefined && draftR) {
      readForm();
      const keys = Object.keys(draftR.effect);
      delete (draftR.effect as Record<string, number>)[keys[Number(d.delFx)]];
      draftR.desc = '';
      return render();
    }
    if (d.imgDel !== undefined && draftP) {
      readForm();
      delete mod.images[draftP.id];
      return commit('已去掉图片');
    }
    if (d.save !== undefined) {
      readForm();
      if (view.kind === 'partner' && draftP) {
        const p = sanitizePartner(draftP);
        if (!p) return;
        if (!p.actions.length && !p.triggers?.length) {
          msg = '至少要有一个效果';
          return render();
        }
        if (p.cd === undefined && !p.triggers?.length) {
          msg = '没有冷却也没有触发效果，这个伙伴永远不会行动：请填冷却秒数';
          return render();
        }
        mod.partners = [...mod.partners.filter((x) => x.id !== p.id), p];
        draftP = p;
        return commit(`已保存「${p.name}」，已生效`);
      }
      if (view.kind === 'relic' && draftR) {
        const r = sanitizeRelic(draftR);
        if (!r) return;
        mod.relics = [...mod.relics.filter((x) => x.id !== r.id), r];
        draftR = r;
        return commit(`已保存「${r.name}」，已生效`);
      }
    }
    if (d.export !== undefined) {
      code = encodeMod(mod);
      msg = `模组码已生成（${Math.round(code.length / 1024)} KB），复制下面的文字即可`;
      render();
      const ta = root.querySelector('.me-code') as HTMLTextAreaElement;
      ta.closest('details')!.open = true;
      ta.select();
      navigator.clipboard?.writeText(code).catch(() => {});
      return;
    }
    if (d.import !== undefined || d.importReplace !== undefined) {
      const text = (root.querySelector('.me-code') as HTMLTextAreaElement).value;
      const m = decodeMod(text);
      if (!m) {
        msg = '模组码无法识别';
        return render();
      }
      if (d.importReplace !== undefined) mod = m;
      else {
        mod.partners = [...mod.partners.filter((p) => !m.partners.some((q) => q.id === p.id)), ...m.partners];
        mod.relics = [...mod.relics.filter((r) => !m.relics.some((q) => q.id === r.id)), ...m.relics];
        mod.images = { ...mod.images, ...m.images };
      }
      code = '';
      return commit(`已导入：${m.partners.length} 个伙伴、${m.relics.length} 个秘宝`);
    }
    if (d.clear !== undefined) {
      if (!confirm('清空全部模组内容，恢复游戏原样？')) return;
      mod = emptyMod();
      return commit('已清空，游戏恢复原样');
    }
  };

  root.onchange = (e) => {
    const t = e.target as HTMLElement;
    // 换效果种类时刷新（加速 / 减速 / 冰冻才有目标选项）
    if (t.matches('[data-a="kind"]')) {
      const v = t.closest('.me-act')?.querySelector('[data-a="value"]') as HTMLInputElement | null;
      if (v) v.value = String(DEF_VAL[(t as HTMLSelectElement).value] ?? 1);
      readForm();
      return render();
    }
    if (t.matches('[data-img]') && draftP) {
      const file = (t as HTMLInputElement).files?.[0];
      if (!file) return;
      readForm();
      const id = draftP.id;
      const img = new Image();
      img.onload = () => {
        const max = 320;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        let url = c.toDataURL('image/webp', 0.82);
        if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(img.src);
        mod.images[id] = url;
        // 新伙伴还没保存时先存草稿，图片才有地方挂
        if (!mod.partners.some((p) => p.id === id)) {
          const p = sanitizePartner(draftP!);
          if (p && (p.cd !== undefined || p.triggers?.length) && (p.actions.length || p.triggers?.length)) mod.partners.push(p);
        }
        commit(`图片已更新（${Math.round(url.length / 1024)} KB）`);
      };
      img.onerror = () => {
        msg = '图片读取失败';
        render();
      };
      img.src = URL.createObjectURL(file);
    }
  };

  render();
}
