import { Game, NODE_INFO, ENCHANTS, BENCH_SIZE, MAX_CONF, TROPHIES_TO_WIN, STEPS_PER_SEGMENT, expToNext, sellPrice, MAX_LEVEL, type NodeType } from '../core/run';
import type { Placed } from '../core/types';
import { canPlace, ROWS, COLS, cellKey } from '../core/grid';
import { partnerDef } from '../data/partners';
import { HEROES, RELIC_MAP } from '../data/relics';
import { EVENT_MAP } from '../data/events';
import { addGhost, loadGhosts, loadMeta, loadRun, saveMeta, saveRun } from './storage';
import { esc, gridHTML, partnerCardHTML, relicCardHTML, relicSlotsHTML, tileHTML } from './components';
import { mountBattle } from './battleView';
import { RULES_HTML } from './rules';

interface UiState {
  sel: number | null; // 选中的伙伴 uid
  mode: 'normal' | 'train';
  toast: string;
}

export class App {
  game: Game | null = null;
  ui: UiState = { sel: null, mode: 'normal', toast: '' };
  meta = loadMeta();
  private toastTimer = 0;
  private stopBattle: (() => void) | null = null;

  constructor(private root: HTMLElement) {
    const saved = loadRun();
    if (saved && saved.v === 1) {
      try {
        this.game = new Game(saved);
      } catch {
        this.game = null;
      }
    }
    root.addEventListener('click', (e) => this.onClick(e));
    this.title();
  }

  save() {
    if (this.game) saveRun(this.game.toJSON());
  }

  toast(msg: string) {
    this.ui.toast = msg;
    const t = this.root.querySelector('.toast') as HTMLElement | null;
    if (t) {
      t.textContent = msg;
      t.classList.add('show');
    }
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.ui.toast = '';
      this.root.querySelector('.toast')?.classList.remove('show');
    }, 2200);
  }

  // ───────── 标题 / 选主角 ─────────
  title() {
    this.stopBattle?.();
    const g = this.game;
    const canContinue = g && g.s.phase.kind !== 'over';
    this.root.innerHTML = `<div class="title-screen">
      <div class="logo"><span>荒灯</span><span>棋匣</span></div>
      <p class="sub">格子编队 · 自动对决 · 集齐 7 座奖杯</p>
      ${canContinue ? `<button class="btn pri big" data-act="continue">继续冒险 <small>（${g!.hero.name} · 🏆${g!.s.trophies}）</small></button>` : ''}
      <h3>选择主角，开始新的冒险</h3>
      <div class="heroes">${HEROES.map((h) => `<button class="hero-card" data-act="new" data-hero="${h.id}">
        <span class="hc-icon">${h.icon}</span><b>${h.name}</b><span class="hc-hp">❤ ${h.hp}</span>
        <span class="hc-desc">${esc(h.desc)}</span><span class="hc-lv5">${esc(h.lv5)}</span></button>`).join('')}</div>
      <div class="title-foot"><button class="btn ghost" data-act="rules">玩法说明</button>
      <span>已冒险 ${this.meta.runs} 次 · 通关 ${this.meta.wins} 次 · 最佳 ${this.meta.bestTrophies} 杯</span></div>
      <div class="modal" hidden></div>
    </div>`;
  }

  // ───────── 主界面 ─────────
  render() {
    const g = this.game;
    if (!g) return this.title();
    const s = g.s;
    if (s.phase.kind === 'battle') return this.renderBattle();
    if (s.phase.kind === 'over') return this.renderOver();
    const unl = g.unlocked;
    let hints: Set<number> | undefined;
    const selUnit = this.ui.sel !== null ? g.findUnit(this.ui.sel) : null;
    if (selUnit) {
      hints = new Set();
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (canPlace(s.board, unl, selUnit.unit.defId, r, c, [selUnit.unit.uid])) hints.add(cellKey(r, c));
    }
    const expPct = s.level >= MAX_LEVEL ? 100 : (s.exp / expToNext(s.level)) * 100;
    this.root.innerHTML = `<div class="game">
      <header class="topbar">
        <span class="tb-hero">${g.hero.icon}<b>Lv${s.level}</b><span class="expbar"><i style="width:${expPct}%"></i></span></span>
        <span class="tb-gold">🪙 ${s.gold}</span>
        <span class="tb-conf" title="信心">${'♥'.repeat(Math.max(0, s.confidence))}<s>${'♥'.repeat(Math.max(0, MAX_CONF - s.confidence))}</s></span>
        <span class="tb-cup">🏆 ${s.trophies}/${TROPHIES_TO_WIN}</span>
        <button class="tb-menu" data-act="menu">☰</button>
      </header>
      <main class="stage">${this.stageHTML()}</main>
      <section class="board-panel">
        ${s.pendingEnchant ? `<div class="pending">✨ 点选一个伙伴施加「${ENCHANTS[s.pendingEnchant].name}」 <button class="btn sm ghost" data-act="drop-enchant">放弃</button></div>` : ''}
        ${this.ui.mode === 'train' ? `<div class="pending">🏋️ 点选一个 ★1 伙伴升到 ★2 <button class="btn sm ghost" data-act="train-cancel">取消</button></div>` : ''}
        <div class="hero-row">
          <span class="hr-hero">${g.hero.icon} ${g.hero.name} <small>❤ ${g.maxHp}</small></span>
          <span class="hr-relics">${relicSlotsHTML(s.relics, g.relicSlots)}</span>
        </div>
        ${gridHTML(s.board, unl, { selected: this.ui.sel ?? undefined, hints, id: 'myboard' })}
        <div class="bench"><span class="bench-label">仓库<br>${s.bench.length}/${BENCH_SIZE}</span><div class="bench-list">${s.bench.map((u) => tileHTML(u, { selected: this.ui.sel === u.uid })).join('') || '<span class="muted">空</span>'}</div></div>
        ${this.infoHTML()}
      </section>
      <div class="toast${this.ui.toast ? ' show' : ''}">${esc(this.ui.toast)}</div>
      <div class="modal" hidden></div>
    </div>`;
    if (s.pendingRelic) this.showRelicReplace();
  }

  private infoHTML() {
    const g = this.game!;
    if (this.ui.sel === null) return `<div class="info muted">点选伙伴查看详情；选中后点格子移动，可与其他伙伴交换位置</div>`;
    const f = g.findUnit(this.ui.sel);
    if (!f) return '';
    const u = f.unit;
    const ench = u.enchant ? `<div class="ench-line">${ENCHANTS[u.enchant].icon} ${ENCHANTS[u.enchant].name}：${ENCHANTS[u.enchant].desc}</div>` : '';
    return `<div class="info sheet">${partnerCardHTML(u.defId, u.star, ench)}
      <div class="info-btns">
        ${f.where === 'board' ? '<button class="btn" data-act="to-bench">放回仓库</button>' : '<button class="btn" data-act="auto-place">上阵</button>'}
        <button class="btn warn" data-act="sell">出售 +${sellPrice(u)}🪙</button>
        <button class="btn ghost" data-act="deselect">关闭</button>
      </div></div>`;
  }

  private stageHTML(): string {
    const g = this.game!;
    const s = g.s;
    const ph = s.phase;
    switch (ph.kind) {
      case 'map': {
        const dots = Array.from({ length: STEPS_PER_SEGMENT + 1 }, (_, i) => `<i class="${i < s.step ? 'done' : i === s.step ? 'cur' : ''}${i === STEPS_PER_SEGMENT ? ' cup' : ''}"></i>`).join('');
        return `<div class="map">
          <div class="map-head"><span>第 ${s.segment + 1} 段旅程</span><span class="path">${dots}</span></div>
          <p class="muted">${s.step >= STEPS_PER_SEGMENT ? '前方是奖杯擂台，赢下它！' : `还有 ${STEPS_PER_SEGMENT - s.step} 步到达奖杯擂台。选择下一站：`}</p>
          <div class="nodes">${s.options.map((t) => `<button class="node n-${t}" data-act="node" data-node="${t}"><span class="n-icon">${NODE_INFO[t].icon}</span><b>${NODE_INFO[t].name}</b><small>${NODE_INFO[t].desc}</small></button>`).join('')}</div>
        </div>`;
      }
      case 'shop':
        return `<div class="shop">
          <div class="st-head"><b>🛒 旅行商人</b><span><button class="btn sm" data-act="refresh">刷新 ${g.refreshCost() ? g.refreshCost() + '🪙' : '（免费）'}</button> <button class="btn sm pri" data-act="leave">离开</button></span></div>
          <div class="shop-items">${ph.items.map((it, i) => {
            const buy = it.sold ? '<div class="sold">已售出</div>' : `<button class="btn sm pri buy" data-act="buy" data-i="${i}" ${s.gold < it.price ? 'disabled' : ''}>购买 ${it.price}🪙</button>`;
            if (it.type === 'partner') return partnerCardHTML(it.id, 1, buy);
            if (it.type === 'relic') return relicCardHTML(it.id, buy);
            if (it.type === 'enchant') { const e = ENCHANTS[it.id as keyof typeof ENCHANTS]; return `<div class="rcard"><span class="rc-icon">${e.icon}</span><div><b>${e.name}</b><div class="rc-desc">${e.desc}</div></div>${buy}</div>`; }
            return `<div class="rcard"><span class="rc-icon">📘</span><div><b>修行手册</b><div class="rc-desc">获得 4 点经验</div></div>${buy}</div>`;
          }).join('')}</div></div>`;
      case 'reward': {
        const lines = [
          ph.trophy ? '<li class="good">🏆 获得一座奖杯！</li>' : '',
          ph.confLost ? '<li class="bad">💔 信心 -1</li>' : '',
          ph.gold ? `<li>🪙 +${ph.gold} 金币</li>` : '',
          ph.exp ? `<li>📘 +${ph.exp} 经验</li>` : '',
          ph.levelUps ? `<li class="good">⬆ 升级到 Lv${s.level}，解锁新格子！</li>` : '',
        ].join('');
        return `<div class="reward">
          <h2 class="${ph.won ? 'good' : 'bad'}">${ph.won ? '胜利' : '失败'} · ${NODE_INFO[ph.node].name}</h2>
          <ul class="rw-lines">${lines}</ul>
          ${ph.capture.length ? `<h3>俘获一个伙伴（三选一）</h3><div class="cards">${ph.capture.map((id) => partnerCardHTML(id, 1, `<button class="btn sm pri" data-act="capture" data-id="${id}">带走</button>`)).join('')}</div>` : ''}
          ${ph.relics.length ? `<h3>选择一个秘宝</h3><div class="cards">${ph.relics.map((id) => relicCardHTML(id, `<button class="btn sm pri" data-act="relic" data-id="${id}">拿取</button>`)).join('')}</div>` : ''}
          <button class="btn pri wide" data-act="leave">${ph.capture.length || ph.relics.length ? '放弃剩余奖励，继续' : '继续'}</button>
        </div>`;
      }
      case 'event': {
        const ev = EVENT_MAP[ph.eventId];
        return `<div class="event"><h2>${ev.icon} ${ev.title}</h2><p>${esc(ev.text)}</p>
          ${ph.result ? `<p class="ev-result">${esc(ph.result)}</p><button class="btn pri wide" data-act="leave">继续</button>` : `<div class="ev-opts">${ev.options.map((o) => `<button class="btn ev-opt" data-act="event" data-id="${o.id}"><b>${o.label}</b><small>${o.hint}</small></button>`).join('')}</div>`}
        </div>`;
      }
      case 'training':
        return `<div class="event"><h2>🏋️ 训练场</h2><p>教官愿意帮你训练一次。</p>
          ${ph.done ? '<p class="ev-result">训练完成。</p><button class="btn pri wide" data-act="leave">继续</button>' : `<div class="ev-opts">
          <button class="btn ev-opt" data-act="train-star"><b>专项训练</b><small>选择一个 ★1 伙伴，直接升到 ★2</small></button>
          <button class="btn ev-opt" data-act="train-exp"><b>体能训练</b><small>获得 5 点经验</small></button></div>`}</div>`;
      case 'treasure':
        return `<div class="reward"><h2>🎁 宝箱</h2>
          ${ph.relics.length ? `<div class="cards">${ph.relics.map((id) => relicCardHTML(id, `<button class="btn sm pri" data-act="relic" data-id="${id}">拿取</button>`)).join('')}</div>` : '<p>已拿取。</p>'}
          <button class="btn pri wide" data-act="leave">继续</button></div>`;
      default:
        return '';
    }
  }

  private showRelicReplace() {
    const g = this.game!;
    const id = g.s.pendingRelic!;
    const m = this.root.querySelector('.modal') as HTMLElement;
    m.hidden = false;
    m.innerHTML = `<div class="modal-card"><h3>秘宝栏已满</h3><p>新秘宝：</p>${relicCardHTML(id)}
      <p>点选一个要替换掉的秘宝：</p>
      <div class="cards">${g.s.relics.map((r, i) => relicCardHTML(r, `<button class="btn sm warn" data-act="replace-relic" data-i="${i}">替换</button>`)).join('')}</div>
      <button class="btn ghost wide" data-act="cancel-relic">不要新秘宝</button></div>`;
  }

  private showModal(html: string) {
    const m = this.root.querySelector('.modal') as HTMLElement;
    m.hidden = false;
    m.innerHTML = `<div class="modal-card">${html}<button class="btn pri wide" data-act="close-modal">关闭</button></div>`;
  }

  // ───────── 战斗 ─────────
  private renderBattle() {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'battle') return;
    if (ph.node === 'arena') addGhost(g.ghostSnapshot());
    this.root.innerHTML = '<div class="battle-root"></div>';
    this.stopBattle = mountBattle(this.root.querySelector('.battle-root') as HTMLElement, {
      player: g.playerLoadout(),
      enemy: ph.enemy,
      playerCells: g.cellCount,
      enemyLevel: ph.enemyLevel,
      playerLevel: g.s.level,
      seed: ph.seed,
      title: NODE_INFO[ph.node].name + (ph.ghost ? ' · 幽灵' : ''),
      speed: this.meta.speed,
      onSpeed: (sp) => {
        this.meta.speed = sp;
        saveMeta(this.meta);
      },
      onDone: (won) => {
        this.stopBattle = null;
        g.finishBattle(won);
        this.save();
        this.render();
      },
    });
  }

  private renderOver() {
    const g = this.game!;
    const ph = g.s.phase;
    if (ph.kind !== 'over') return;
    this.root.innerHTML = `<div class="over ${ph.won ? 'win' : 'lose'}">
      <h1>${ph.won ? '🏆 冒险成功' : '旅途终结'}</h1>
      <p>${ph.won ? '你集齐了 7 座奖杯！' : '信心耗尽，这次就到这里。'}</p>
      <ul class="rw-lines"><li>主角：${g.hero.icon} ${g.hero.name} Lv${g.s.level}</li><li>奖杯：${g.s.trophies} / ${TROPHIES_TO_WIN}</li><li>战斗：${g.s.stats.battles} 场（胜 ${g.s.stats.wins} / 负 ${g.s.stats.losses}）</li><li>合成升星：${g.s.stats.merges} 次</li></ul>
      <div class="over-board">${gridHTML(g.s.board, g.unlocked)}</div>
      <button class="btn pri big" data-act="to-title">再来一局</button>
    </div>`;
  }

  // ───────── 交互 ─────────
  private onClick(e: Event) {
    const target = e.target as HTMLElement;
    const actEl = target.closest('[data-act]') as HTMLElement | null;
    if (actEl) {
      this.act(actEl.dataset.act!, actEl);
      return;
    }
    if (!this.game || this.game.s.phase.kind === 'battle') return;
    const tile = target.closest('.game .tile') as HTMLElement | null;
    if (tile) return this.tapUnit(Number(tile.dataset.uid));
    const cell = target.closest('#myboard .cell') as HTMLElement | null;
    if (cell && this.ui.sel !== null) {
      const r = Number(cell.dataset.r), c = Number(cell.dataset.c);
      if (!cell.classList.contains('open')) return this.toast('这个格子还没解锁，升级后开放');
      if (this.game.moveUnit(this.ui.sel, r, c)) {
        this.ui.sel = null;
        this.save();
      } else this.toast('放不下：需要足够的已解锁空格');
      this.render();
    }
  }

  private tapUnit(uid: number) {
    const g = this.game!;
    if (g.s.pendingEnchant) {
      if (g.applyEnchant(uid)) {
        this.toast('附魔成功！');
        this.save();
      } else this.toast('被动型伙伴不能附魔');
      return this.render();
    }
    if (this.ui.mode === 'train') {
      if (g.trainUpgrade(uid)) {
        this.ui.mode = 'normal';
        this.toast('训练完成，升到 ★2！');
        this.save();
      } else this.toast('只能选择 ★1 伙伴');
      return this.render();
    }
    // 已选中阵上伙伴时点另一个阵上伙伴 → 尝试交换
    if (this.ui.sel !== null && this.ui.sel !== uid) {
      const a = g.findUnit(this.ui.sel);
      const b = g.findUnit(uid);
      if (a && b && b.where === 'board') {
        const bp = b.unit as Placed;
        if (g.moveUnit(a.unit.uid, bp.r, bp.c)) {
          this.ui.sel = null;
          this.save();
          return this.render();
        }
      }
    }
    this.ui.sel = this.ui.sel === uid ? null : uid;
    this.render();
  }

  private act(act: string, el: HTMLElement) {
    const g = this.game;
    switch (act) {
      case 'new': {
        this.game = Game.newRun(el.dataset.hero!);
        this.meta.runs++;
        saveMeta(this.meta);
        this.ui = { sel: null, mode: 'normal', toast: '' };
        this.save();
        this.render();
        if (this.meta.runs === 1) this.showModal(RULES_HTML);
        return;
      }
      case 'continue':
        return this.render();
      case 'rules':
        return this.showModal(RULES_HTML);
      case 'close-modal': {
        const m = this.root.querySelector('.modal') as HTMLElement;
        m.hidden = true;
        return;
      }
      case 'menu':
        return this.showModal(`<h3>菜单</h3><div class="ev-opts"><button class="btn ev-opt" data-act="rules"><b>玩法说明</b></button><button class="btn ev-opt" data-act="to-title"><b>返回标题</b><small>进度已自动保存</small></button><button class="btn ev-opt warn" data-act="abandon"><b>放弃本局</b><small>直接结束这次冒险</small></button></div>`);
      case 'to-title':
        return this.title();
      case 'abandon':
        if (g) {
          g.s.phase = { kind: 'over', won: false };
          this.endRun();
        }
        return;
    }
    if (!g) return;
    switch (act) {
      case 'node': {
        this.ui.sel = null;
        g.chooseNode(el.dataset.node as NodeType, loadGhosts());
        break;
      }
      case 'leave':
        if (g.s.pendingEnchant) return this.toast('先给一个伙伴附魔，或点“放弃”');
        this.ui.mode = 'normal';
        g.advance();
        if (g.s.phase.kind === 'over') return this.endRun();
        break;
      case 'buy': {
        const r = g.buy(Number(el.dataset.i));
        if (r === 'gold') this.toast('金币不足');
        else if (r === 'full') this.toast('仓库已满，先出售一些伙伴');
        else if (r === 'ok' && g.s.pendingEnchant) this.toast('点选一个伙伴附魔');
        break;
      }
      case 'refresh':
        if (!g.refreshShop()) this.toast('金币不足');
        break;
      case 'capture':
        if (!g.takeCapture(el.dataset.id!)) this.toast('仓库已满，先出售一些伙伴');
        break;
      case 'relic':
        g.takeRelic(el.dataset.id!);
        break;
      case 'replace-relic':
        g.replaceRelic(Number(el.dataset.i));
        break;
      case 'cancel-relic':
        g.cancelRelic();
        break;
      case 'event':
        g.resolveEvent(el.dataset.id!);
        break;
      case 'train-star':
        if (!g.allUnits().some((u) => u.star === 1)) return this.toast('没有 ★1 伙伴');
        this.ui.mode = 'train';
        this.ui.sel = null;
        break;
      case 'train-cancel':
        this.ui.mode = 'normal';
        break;
      case 'train-exp':
        g.trainExp();
        break;
      case 'drop-enchant':
        g.s.pendingEnchant = undefined;
        break;
      case 'deselect':
        this.ui.sel = null;
        break;
      case 'sell':
        if (this.ui.sel !== null) {
          const n = g.sell(this.ui.sel);
          this.toast(`出售获得 ${n} 金币`);
          this.ui.sel = null;
        }
        break;
      case 'to-bench':
        if (this.ui.sel !== null && !g.toBench(this.ui.sel)) this.toast('仓库已满');
        this.ui.sel = null;
        break;
      case 'auto-place': {
        if (this.ui.sel === null) break;
        const f = g.findUnit(this.ui.sel);
        if (!f) break;
        let ok = false;
        for (let r = 0; r < ROWS && !ok; r++) for (let c = 0; c < COLS && !ok; c++) if (canPlace(g.s.board, g.unlocked, f.unit.defId, r, c)) ok = g.moveUnit(f.unit.uid, r, c);
        if (!ok) this.toast('阵上没有足够的空位');
        else this.ui.sel = null;
        break;
      }
    }
    this.save();
    this.render();
  }

  private endRun() {
    const g = this.game!;
    const won = g.s.phase.kind === 'over' && g.s.phase.won;
    if (won) this.meta.wins++;
    this.meta.bestTrophies = Math.max(this.meta.bestTrophies, g.s.trophies);
    saveMeta(this.meta);
    this.save();
    this.render();
  }

  /** 关键动作后检查是否结束（战斗结算后在 render 中处理） */
  static relicName(id: string) {
    return RELIC_MAP[id]?.name ?? id;
  }

  static partnerName(id: string) {
    return partnerDef(id).name;
  }
}
