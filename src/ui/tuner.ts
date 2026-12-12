// 数值调整工具页：改经济 / 难度 / 附魔 / 伙伴数值，跑强度榜和整局模拟，导入导出
import { gameConfirm } from './dialog';
import { CONFIG } from '../core/config';
import { ENCHANT_CFG } from '../core/enchant';
import { applyTuning, defaultPath, getPath, numericLeaves, partnerBase, setPath, type Tuning } from '../core/tuning';
import { PARTNERS, PARTNER_MAP, RACE_INFO } from '../data/partners';
import { budgetCheck, simulate, simulateTowerRun } from '../core/balance';
import { rateAll, TYPE_INFO } from '../core/rating';
import { KIND_NAME } from './describe';
import { esc } from './components';
import { describePath, PARTNER_HELP } from './tuneLabels';
import { KIND_NAME_ZH } from '../core/kindNames';
import { artOrIcon } from './icons';

export { loadTune, saveTune } from './contentStore';
import { loadTune, saveTune } from './contentStore';

const norm = (t: string) => t.toLowerCase().replace(/\s+/g, '');

function field(path: string) {
  const v = getPath(path) as number;
  const d = defaultPath(path) as number;
  const info = describePath(path);
  return `<label class="tn-f${v !== d ? ' changed' : ''}" data-s="${esc(norm(info.label + info.help + path))}"><span>${esc(info.label)}</span><input type="number" step="any" inputmode="decimal" data-path="${path}" value="${v}">${info.help ? `<em>${esc(info.help)}</em>` : ''}<small>${v !== d ? `默认 ${d}` : ''}</small></label>`;
}

/** 把一堆路径按说明里的分组拆成多个可折叠小节 */
function groups(paths: string[]) {
  const m = new Map<string, string[]>();
  for (const p of paths) {
    const g = describePath(p).group;
    if (!m.has(g)) m.set(g, []);
    m.get(g)!.push(p);
  }
  return [...m].map(([g, ps]) => {
    const n = ps.filter((p) => getPath(p) !== defaultPath(p)).length;
    return `<details class="tn-grp"><summary>${esc(g)} <small class="muted">${ps.length} 项${n ? ` · <b class="gold">已改 ${n}</b>` : ''}</small></summary><div class="tn-grid">${ps.map(field).join('')}</div></details>`;
  }).join('');
}

const TIER_NAME = ['', '普通', '稀有', '史诗'];
const SIZE_NAME: Record<string, string> = { s: '小', m: '中', l: '大' };

export function mountTuner(root: HTMLElement, onBack: () => void) {
  let tune = loadTune();
  const pool = () => PARTNERS.filter((x) => !x.token && !(x as { retired?: boolean }).retired);
  let partnerId = pool()[0].id;
  let out = '';
  let q = '';
  const flt = { race: '', tier: 0, kind: '' };

  const mainKind = (id: string) => PARTNER_MAP[id]?.actions[0]?.kind ?? '';
  const pmatch = (x: (typeof PARTNERS)[number]) =>
    (!flt.race || x.race === flt.race) && (!flt.tier || x.tier === flt.tier) && (!flt.kind || (flt.kind === '-' ? !mainKind(x.id) : x.actions.some((a) => a.kind === flt.kind)));
  const psearch = (x: (typeof PARTNERS)[number]) => norm(x.name + RACE_INFO[x.race].name + x.id);

  const chips = (key: 'race' | 'tier' | 'kind', opts: [string | number, string][]) =>
    `<div class="tn-chips">${opts.map(([v, l]) => `<button class="chip-opt${flt[key] === v ? ' on' : ''}" data-tn="flt" data-k="${key}" data-v="${v}">${esc(l)}</button>`).join('')}</div>`;

  const partnerList = () => {
    const races = [...new Set(pool().map((x) => x.race))];
    const kinds = [...new Set(pool().flatMap((x) => x.actions.map((a) => a.kind)))];
    const list = pool().filter(pmatch);
    return `${chips('race', [['', '全部种族'], ...races.map((r) => [r, RACE_INFO[r].name] as [string, string])])}
      ${chips('tier', [[0, '全部品质'], [1, '普通'], [2, '稀有'], [3, '史诗']])}
      ${chips('kind', [['', '全部效果'], ...kinds.map((k) => [k, KIND_NAME[k as keyof typeof KIND_NAME] ?? k] as [string, string]), ['-', '纯触发 / 被动']])}
      <div class="tn-plist">${list.map((x) => `<button class="tn-pc${x.id === partnerId ? ' on' : ''}${tune.partners?.[x.id] ? ' mod' : ''}" data-tn="pick" data-id="${x.id}" data-s="${esc(psearch(x))}">${artOrIcon(x.id, x.art, 'tn-pimg', x.icon)}<b>${esc(x.name)}</b><small>${RACE_INFO[x.race].name} · ${TIER_NAME[x.tier]} · ${SIZE_NAME[x.size]}</small></button>`).join('') || '<p class="muted small">没有符合筛选的伙伴</p>'}</div>`;
  };

  const partnerForm = () => {
    const p = PARTNER_MAP[partnerId];
    const base = partnerBase(partnerId)!;
    const bc = budgetCheck(partnerId);
    const num = (key: string, label: string, help: string, v: number | undefined, d: number | undefined) =>
      v === undefined && d === undefined ? '' : `<label class="tn-f${v !== d ? ' changed' : ''}"><span>${label}</span><input type="number" step="any" data-pt="${key}" value="${v ?? ''}"><em>${esc(help)}</em><small>${v !== d ? `默认 ${d ?? '无'}` : ''}</small></label>`;
    const actHelp = (kind: string, hits?: number) =>
      `每次出手的${KIND_NAME_ZH[kind] ?? kind}数值${hits ? `（分 ${hits} 段，每段都是这个数）` : ''}`;
    return `<div class="tn-partner">
      <div class="tn-cur">${artOrIcon(p.id, p.art, 'tn-pimg', p.icon)}<div><b>${esc(p.name)}</b><small>${RACE_INFO[p.race].name} · ${TIER_NAME[p.tier]} · ${SIZE_NAME[p.size]}型${tune.partners?.[p.id] ? ' · <b class="gold">已修改</b>' : ''}</small></div><button class="btn sm" data-tn="partner-reset">恢复默认</button></div>
      <div class="tn-grid">
        ${num('cd', '冷却（秒）', PARTNER_HELP.cd, p.cd, base.cd)}
        ${p.actions.map((a, i) => num('v' + i, `${KIND_NAME[a.kind as keyof typeof KIND_NAME] ?? a.kind}${a.hits ? ` ×${a.hits}段` : ''}`, actHelp(a.kind, a.hits), a.value, base.values[i])).join('')}
        ${num('durability', '耐久（次）', PARTNER_HELP.durability, p.durability, base.durability)}
        ${num('crit', '暴击率（%）', PARTNER_HELP.crit, p.crit, base.crit)}
      </div>
      <p class="muted small">${bc.ratio !== null ? `强度：标准的 <b class="${bc.ratio > 1.25 ? 'bad' : bc.ratio < 0.8 ? 'bad' : 'good'}">${bc.ratio} 倍</b>（主动效果每秒价值 ${bc.perSec} ÷ 同品质同体型预算 ${bc.budget}；1 左右为平衡）` : '这是触发 / 被动型伙伴：用下面的“伙伴强度榜”实战评估'}。触发效果的数值暂不支持在这里改。</p>
    </div>`;
  };

  /** 搜索：只隐藏不重绘，输入框不丢焦点 */
  const applySearch = () => {
    const t = norm(q);
    root.querySelectorAll<HTMLElement>('.tuner [data-s]').forEach((el) => (el.hidden = !!t && !el.dataset.s!.includes(t)));
    root.querySelectorAll<HTMLDetailsElement>('.tuner .tn-grp').forEach((d) => {
      const any = !!d.querySelector('.tn-f:not([hidden])');
      d.hidden = !!t && !any;
      if (t && any) d.open = true;
    });
    root.querySelectorAll<HTMLDetailsElement>('.tuner .tn-sec').forEach((d) => {
      const any = !!d.querySelector('[data-s]:not([hidden])');
      d.hidden = !!t && !any;
      if (t && any) d.open = true;
    });
  };

  const render = () => {
    const econ = numericLeaves(CONFIG, 'config').filter((p) => !p.startsWith('config.difficulty'));
    const diff = numericLeaves(CONFIG.difficulty, 'config.difficulty');
    const ench = numericLeaves(ENCHANT_CFG, 'enchant');
    // 重绘时保留展开状态和滚动位置
    const prevOpen = [...root.querySelectorAll('.tuner details')].map((d) => (d as HTMLDetailsElement).open);
    const prevScroll = root.querySelector('.tuner')?.scrollTop ?? 0;
    root.innerHTML = `<div class="tuner">
      <div class="tn-head"><b>数值调整</b><span><button class="btn sm pri" data-tn="maker">📷 制作卡牌</button> <button class="btn sm" data-tn="reset">全部重置</button> <button class="btn sm pri" data-tn="back">完成</button></span></div>
      <p class="muted small">改动立即生效并保存在本机，新开一局即可体验。改过的数值会高亮并显示默认值。</p>
      <input class="tn-search" type="search" placeholder="🔍 搜索伙伴名字或数值项（如：狼、金币、冷却）" data-q value="${esc(q)}">
      <details class="tn-sec" open><summary>伙伴</summary>${partnerList()}${partnerForm()}</details>
      <details class="tn-sec"><summary>经济、商店与奖励</summary>${groups(econ)}</details>
      <details class="tn-sec"><summary>难度</summary>${groups(diff)}</details>
      <details class="tn-sec"><summary>附魔</summary>${groups(ench)}</details>
      <details open><summary>测试工具</summary>
        <div class="tn-tools">
          <button class="btn" data-tn="scores">伙伴强度榜</button>
          <select data-simdiff><option value="easy">简单</option><option value="normal" selected>普通</option><option value="hard">困难</option><option value="nightmare">噩梦</option><option value="hell">地狱</option></select>
          <select data-simmode><option value="classic">经典</option><option value="story">故事</option><option value="tower">高塔</option></select>
          <button class="btn" data-tn="sim">模拟整局</button>
          <button class="btn" data-tn="export">导出</button>
          <button class="btn" data-tn="import">导入</button>
        </div>
        <div class="tn-out">${out}</div>
      </details>
    </div>`;
    if (prevOpen.length) root.querySelectorAll('.tuner details').forEach((d, i) => ((d as HTMLDetailsElement).open = prevOpen[i] ?? false));
    applySearch();
    const tn = root.querySelector('.tuner');
    if (tn) tn.scrollTop = prevScroll;
  };

  root.oninput = (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.matches('[data-q]')) return;
    q = t.value;
    applySearch();
  };

  const commit = () => {
    saveTune(tune);
  };

  const later = (msg: string, fn: () => string) => {
    out = `<p class="muted">${msg}</p>`;
    render();
    setTimeout(() => {
      out = fn();
      render();
      root.querySelector('.tn-out')?.scrollIntoView({ block: 'nearest' });
    }, 30);
  };

  root.onchange = (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t.matches('[data-path]')) {
      const v = Number(t.value);
      if (!Number.isFinite(v)) return;
      setPath(tune, t.dataset.path!, v);
      commit();
      return void setTimeout(render);
    }
    if (t.matches('[data-pt]')) {
      const key = t.dataset.pt!;
      const v = t.value === '' ? undefined : Number(t.value);
      if (v !== undefined && !Number.isFinite(v)) return;
      tune.partners ??= {};
      const o = (tune.partners[partnerId] ??= {});
      if (key.startsWith('v')) {
        o.values ??= [...partnerBase(partnerId)!.values];
        o.values[Number(key.slice(1))] = v ?? partnerBase(partnerId)!.values[Number(key.slice(1))];
      } else (o as Record<string, number | undefined>)[key] = v;
      applyTuning(tune);
      commit();
      setTimeout(render);
    }
  };

  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('[data-tn]') as HTMLElement | null;
    if (!b) return;
    switch (b.dataset.tn) {
      case 'pick':
        partnerId = b.dataset.id!;
        render();
        return void root.querySelector('.tn-cur')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      case 'flt': {
        const k = b.dataset.k as 'race' | 'tier' | 'kind';
        const v = k === 'tier' ? Number(b.dataset.v) : b.dataset.v!;
        (flt as Record<string, string | number>)[k] = flt[k] === v ? (k === 'tier' ? 0 : '') : v;
        return render();
      }
      case 'back':
        root.oninput = null;
        root.onchange = null;
        root.onclick = null;
        return onBack();
      case 'maker':
        root.oninput = null;
        root.onchange = null;
        root.onclick = null;
        return void import('./cardMaker').then(({ mountCardMaker }) => mountCardMaker(root, () => mountTuner(root, onBack)));
      case 'reset':
        if (!gameConfirm('把所有数值恢复成默认？')) return;
        tune = {};
        applyTuning(tune);
        commit();
        out = '<p class="good">已恢复默认。</p>';
        return render();
      case 'partner-reset':
        if (tune.partners) delete tune.partners[partnerId];
        applyTuning(tune);
        commit();
        return render();
      case 'scores':
        return later('计算中……（每个伙伴各打几场标准测试）', () => {
          const rows = rateAll(1);
          return `<table class="tn-table"><tr><th>伙伴</th><th>类型</th><th>强度</th><th>价</th><th>每金</th><th>目标</th><th></th></tr>${rows.map((r) => `<tr><td>${esc(r.name)} <small>T${r.tier}</small></td><td>${TYPE_INFO[r.type].icon}${TYPE_INFO[r.type].name}</td><td>${r.score}${r.peak !== undefined ? `<small>→${r.peak}</small>` : ''}</td><td>${r.price}</td><td>${r.perGold}</td><td>${r.target}</td><td class="${r.verdict === '标准' ? 'good' : 'bad'}">${r.verdict}</td></tr>`).join('')}</table><p class="muted small">强度 = 20 秒标准战斗里的等效每秒伤害（1 = 每秒 1 点伤害；剧毒、燃烧、护甲、治疗、加速、控制都换算成伤害）。每金强度在目标 ±20% 以内算标准；目标按品质和类型定（成长型、联动型、经济型打折）。箭头后面是长战斗 / 成长后的强度。详见 docs/balance-standard.md。</p>`;
        });
      case 'sim': {
        const d = (root.querySelector('[data-simdiff]') as HTMLSelectElement).value as 'easy' | 'normal' | 'hard' | 'nightmare' | 'hell';
        const m = (root.querySelector('[data-simmode]') as HTMLSelectElement).value as 'classic' | 'story' | 'tower';
        if (m === 'tower') {
          // 高塔一局很长：一局一局跑，边跑边显示进度，不卡住页面
          const runs = 10, heroes = ['keeper', 'tamer', 'alchemist', 'dragonborn', 'chronomancer', 'machinist'];
          const floors: number[] = [];
          let q = 0;
          const step = () => {
            if (!root.isConnected) return;
            const i = floors.length;
            const r = simulateTowerRun(9000 + i * 17, heroes[i % 6], d);
            floors.push(r.floor);
            q += r.qual;
            if (floors.length < runs) {
              out = `<p class="muted">机器人正在爬塔……${floors.length} / ${runs} 局（已到层数：${floors.join('、')}）</p>`;
              render();
              setTimeout(step, 20);
              return;
            }
            const sorted = [...floors].sort((a, b) => a - b);
            out = `<ul class="rw-lines"><li>平均到第 ${(floors.reduce((a, b) => a + b, 0) / runs).toFixed(1)} 层 · 中位 ${sorted[runs >> 1]} · 最高 ${sorted[runs - 1]}</li><li>每局：${floors.join('、')}</li><li>阵上平均品质 ${(q / runs).toFixed(2)}（0 普通 / 1 精良 / 2 史诗 / 3 传说）</li></ul><p class="muted small">空白远征（没有天赋、器物），机器人比真人笨，真人一般更高。只有 ${runs} 局，上下差三五层是正常的；要更准用命令行 <code>scripts/sim-tower.ts</code>。v2.13 普通难度基准约 38 层。</p>`;
            render();
          };
          out = '<p class="muted">机器人正在爬塔……0 / 10 局（一局要几秒到十几秒）</p>';
          render();
          setTimeout(step, 30);
          return;
        }
        return later('机器人正在打 30 局……', () => {
          const r = simulate(30, d, undefined, 1, m);
          const loss = Object.entries(r.lossBy).map(([k, v]) => `${k} ${v}`).join('，');
          return `<ul class="rw-lines"><li>通关 ${r.wins} / ${r.runs}（${Math.round((r.wins / r.runs) * 100)}%）</li><li>平均到达第 ${r.avgSegment + 1} 段 · 平均等级 ${r.avgLevel}</li><li>一局总收入 ${r.avgGoldEarned} 金 · 结束剩 ${r.avgGoldLeft} 金</li><li>输掉的战斗：${loss || '无'}</li></ul><p class="muted small">机器人比真人笨，真人胜率一般更高。经典普通大约 25~35%、故事普通大约 45% 是当前的目标。</p>`;
        });
      }
      case 'export':
        out = `<textarea rows="6" readonly>${esc(JSON.stringify(tune))}</textarea><p class="muted small">复制这段文字保存或发给别人。</p>`;
        return render();
      case 'import': {
        const txt = prompt('粘贴导出的数值 JSON');
        if (!txt) return;
        try {
          tune = JSON.parse(txt) as Tuning;
          applyTuning(tune);
          commit();
          out = '<p class="good">导入成功。</p>';
        } catch {
          out = '<p class="bad">格式不对，导入失败。</p>';
        }
        return render();
      }
    }
  };

  render();
}
