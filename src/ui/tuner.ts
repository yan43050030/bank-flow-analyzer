// 数值调整工具页：改经济 / 难度 / 附魔 / 伙伴数值，跑强度榜和整局模拟，导入导出
import { gameConfirm } from './dialog';
import { CONFIG } from '../core/config';
import { ENCHANT_CFG } from '../core/enchant';
import { applyTuning, defaultPath, getPath, numericLeaves, partnerBase, setPath, type Tuning } from '../core/tuning';
import { PARTNERS, PARTNER_MAP, RACE_INFO } from '../data/partners';
import { budgetCheck, simulate } from '../core/balance';
import { rateAll, TYPE_INFO } from '../core/rating';
import { KIND_NAME } from './describe';
import { esc } from './components';

export { loadTune, saveTune } from './contentStore';
import { loadTune, saveTune } from './contentStore';

const LABEL: Record<string, string> = {
  startGold: '开局金币', partnerPrice: '伙伴价格(按梯队)', sizePrice: '体型加价', relicPrice: '秘宝价格(按梯队)', potionPrice: '药剂起价', potionStep: '药剂每瓶涨价', potionHp: '药剂加血',
  expPrice: '修行手册价格', economy: '金币消耗', trainBase: '修行基础价', trainPerLevel: '修行每级加价', trainStep: '修行每次涨价', refinePrice: '精炼价格', refineStep: '精炼每次涨价', priceGrowth: '伙伴每段涨价', priceGrowthMax: '伙伴涨价上限', storyGoldMul: '故事模式金币倍率', expItemAmount: '修行手册经验', refreshStep: '刷新每次涨价', sellRate: '卖价比例', reward: '奖励', wildGold: '野怪金币', eliteGold: '精英金币',
  arenaWinGold: '擂台胜金币', arenaLoseGold: '擂台负金币', goldPerSegment: '每段额外金币', wildExp: '野怪经验', eliteExp: '精英经验', arenaWinExp: '擂台胜经验', arenaLoseExp: '擂台负经验',
  shop: '商店', star2FromSegment: '商店出精良的段数', star2Chance: '商店出精良概率', star3FromSegment: '商店出史诗的段数', star3Chance: '商店出史诗概率', starDiscount: '★2 折扣', star3Discount: '★3 折扣',
  power: '敌人强度', hp: '敌人血量', extraUnits: '额外格子', star: '升星加成', relics: '额外秘宝', gold: '金币倍率',
  share: '转化比例(小/中/大)', haste: '疾风[个数,秒]', slow: '迟缓秒数', freeze: '寒霜秒数', price: '价格(小/中/大)', mysteryPrice: '神秘附魔价格', mysteryWeights: '神秘附魔档次权重',
  easy: '简单', normal: '普通', hard: '困难', nightmare: '噩梦',
  tower: '爬塔', floorSlope: '每层强度增长', wildPower: '野怪强度偏移', elitePower: '精英强度偏移', bossPower: '塔主强度偏移', alertPerFight: '惊动每场强度+', alertCap: '惊动强度上限',
  goldDropPerFight: '惊动每场金币-', goldMin: '惊动金币最低倍率', goldPerFloor: '每层金币+', pricePerFloor: '每层价格+', xpWild: '野怪伙伴经验', xpElite: '精英伙伴经验', xpBoss: '塔主伙伴经验', xpLose: '失败伙伴经验',
  levelPct: '伙伴每级效果+%', poolKeep: '卖伙伴留进经验池比例', poolPerFight: '每场从经验池分出的经验', joinLvBehind: '新伙伴入队比平均低几级', boardRaceWeight: '商店已有种族权重', maxLevel: '伙伴最高等级', pressFrom: '威压起始层', pressLinear: '威压线性', pressQuad: '威压平方', hpGrowth: '敌人血量每层倍率', hpFrom: '血量增长起始层',
  goldQualBase: '传说基础率', goldQualPer: '传说每层+', goldQualMax: '传说上限', purpleQualBase: '史诗基础率', purpleQualPer: '史诗每层+', purpleQualMax: '史诗上限', blueQualBase: '精良基础率', blueQualPer: '精良每层+', blueQualMax: '精良上限',
  hpScale: '主角生命倍率', shopPartners: '商店伙伴数', shopOwnedChance: '商店出已有伙伴几率', 1: '1', 2: '2', 3: '3', s: '小', m: '中', l: '大', 0: '个数',
};

const labelOf = (path: string) => path.split('.').slice(1).map((k) => LABEL[k] ?? k).join(' · ');

function field(path: string) {
  const v = getPath(path) as number;
  const d = defaultPath(path) as number;
  return `<label class="tn-f${v !== d ? ' changed' : ''}"><span>${esc(labelOf(path))}</span><input type="number" step="any" inputmode="decimal" data-path="${path}" value="${v}"><small>${v !== d ? `默认 ${d}` : ''}</small></label>`;
}

export function mountTuner(root: HTMLElement, onBack: () => void) {
  let tune = loadTune();
  let partnerId = PARTNERS.find((p) => !p.token)!.id;
  let out = '';

  const partnerForm = () => {
    const p = PARTNER_MAP[partnerId];
    const base = partnerBase(partnerId)!;
    const bc = budgetCheck(partnerId);
    const num = (key: string, label: string, v: number | undefined, d: number | undefined) =>
      v === undefined && d === undefined ? '' : `<label class="tn-f${v !== d ? ' changed' : ''}"><span>${label}</span><input type="number" step="any" data-pt="${key}" value="${v ?? ''}"><small>${v !== d ? `默认 ${d ?? '无'}` : ''}</small></label>`;
    return `<div class="tn-partner">
      <select data-pick>${PARTNERS.filter((x) => !x.token).map((x) => `<option value="${x.id}"${x.id === partnerId ? ' selected' : ''}>${esc(x.name)}（${RACE_INFO[x.race].name} T${x.tier} ${x.size}）${tune.partners?.[x.id] ? ' *' : ''}</option>`).join('')}</select>
      <div class="tn-grid">
        ${num('cd', '冷却(秒)', p.cd, base.cd)}
        ${p.actions.map((a, i) => num('v' + i, `${KIND_NAME[a.kind as keyof typeof KIND_NAME] ?? a.kind}${a.hits ? ` ×${a.hits}段` : ''}`, a.value, base.values[i])).join('')}
        ${num('durability', '耐久', p.durability, base.durability)}
        ${num('crit', '暴击率%', p.crit, base.crit)}
      </div>
      <p class="muted small">${bc.ratio !== null ? `主动效果每秒价值 ${bc.perSec} / 预算 ${bc.budget}（比值 ${bc.ratio}，1 左右为标准）` : '触发 / 被动型伙伴：用下面的"强度榜"实战评估'}。触发效果的数值暂不支持在这里改。</p>
      <button class="btn sm" data-tn="partner-reset">恢复这个伙伴</button>
    </div>`;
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
      <p class="muted small">改动立即生效并保存在本机，新开一局即可体验。已改过的数值会高亮。</p>
      <details open><summary>伙伴</summary>${partnerForm()}</details>
      <details><summary>经济与奖励</summary><div class="tn-grid">${econ.map(field).join('')}</div></details>
      <details><summary>难度</summary><div class="tn-grid">${diff.map(field).join('')}</div></details>
      <details><summary>附魔</summary><div class="tn-grid">${ench.map(field).join('')}</div></details>
      <details open><summary>测试工具</summary>
        <div class="tn-tools">
          <button class="btn" data-tn="scores">伙伴强度榜</button>
          <select data-simdiff><option value="easy">简单</option><option value="normal" selected>普通</option><option value="hard">困难</option><option value="nightmare">噩梦</option><option value="hell">地狱</option></select>
          <select data-simmode><option value="classic">经典</option><option value="story">故事</option></select>
          <button class="btn" data-tn="sim">模拟 30 局</button>
          <button class="btn" data-tn="export">导出</button>
          <button class="btn" data-tn="import">导入</button>
        </div>
        <div class="tn-out">${out}</div>
      </details>
    </div>`;
    if (prevOpen.length) root.querySelectorAll('.tuner details').forEach((d, i) => ((d as HTMLDetailsElement).open = prevOpen[i] ?? false));
    const tn = root.querySelector('.tuner');
    if (tn) tn.scrollTop = prevScroll;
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
    if (t.matches('[data-pick]')) {
      partnerId = t.value;
      return void setTimeout(render);
    }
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
      case 'back':
        root.onchange = null;
        root.onclick = null;
        return onBack();
      case 'maker':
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
        const m = (root.querySelector('[data-simmode]') as HTMLSelectElement).value as 'classic' | 'story';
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
