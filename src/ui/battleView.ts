import { Battle, FATIGUE_START, TICK, type UnitState } from '../core/battle';
import type { BattleEvent, Loadout, Side } from '../core/types';
import { unlockedSet } from '../core/grid';
import { partnerDef } from '../data/partners';
import { avatarHTML, bgStyle, detailHTML, esc, gridHTML, relicSlotsHTML, tileHTML } from './components';
import { ENCHANT_BASE, enchantDesc, enchantName } from '../core/enchant';
import { KIND_NAME } from './describe';
import { audio } from './audio';

export interface BattleViewOpts {
  player: Loadout;
  enemy: Loadout;
  playerUnlocked: Set<number>;
  enemyLevel: number;
  playerLevel: number;
  seed: number;
  title: string;
  replay?: boolean; // 回放模式：不影响存档和奖励
  onReplay?: () => void; // 结算页"回放"按钮
  speed: number;
  onSpeed: (s: number) => void;
  onDone: (won: boolean) => void;
}

const SPEEDS = [1, 2, 4];

function heroBarHTML(l: Loadout, side: Side, level: number) {
  return `<div class="hbar side${side}" data-side="${side}">
    <span class="h-ava">${avatarHTML(l.art, l.icon, '', l.img)}</span>
    <div class="h-main">
      <div class="h-name">${esc(l.name)} <small>Lv${level}</small></div>
      <div class="hp"><i class="hp-fill"></i><span class="hp-txt"></span></div>
      <div class="h-status"></div>
    </div>
    <div class="h-relics">${relicSlotsHTML(l.relicIds, Math.max(l.relicIds.length, 0), 'mini')}</div>
  </div>`;
}

export function mountBattle(root: HTMLElement, o: BattleViewOpts) {
  const b = new Battle(o.player, o.enemy, o.seed);
  const enemyUnlocked = unlockedSet(2 + o.enemyLevel);
  root.innerHTML = `<div class="battle"${bgStyle('battle')}>
    ${heroBarHTML(o.enemy, 1, o.enemyLevel)}
    ${gridHTML(o.enemy.board, enemyUnlocked, { battle: true, side: 1, id: 'g1' })}
    <div class="bmid">
      <span class="b-title">${esc(o.title)}</span>
      <span class="b-time">0.0s</span>
      <span class="b-ctrl">${SPEEDS.map((s) => `<button class="spd${s === o.speed ? ' on' : ''}" data-spd="${s}">×${s}</button>`).join('')}<button class="skip">跳过</button></span>
    </div>
    ${gridHTML(o.player.board, o.playerUnlocked, { battle: true, side: 0, id: 'g0' })}
    ${heroBarHTML(o.player, 0, o.playerLevel)}
    <div class="fx-layer"></div>
    <div class="banner">战斗开始</div>
    <div class="bresult" hidden></div>
    <div class="modal binspect" hidden></div>
  </div>`;
  const el = root.querySelector('.battle') as HTMLElement;
  const fx = el.querySelector('.fx-layer') as HTMLElement;
  const timeEl = el.querySelector('.b-time') as HTMLElement;
  const tiles: [Map<number, HTMLElement>, Map<number, HTMLElement>] = [new Map(), new Map()];
  el.querySelectorAll<HTMLElement>('.tile').forEach((t) => tiles[Number(t.dataset.side) as Side].set(Number(t.dataset.uid), t));
  const bars = [0, 1].map((s) => el.querySelector(`.hbar.side${s}`) as HTMLElement);
  let speed = o.speed;
  let evIdx = 0;
  let done = false;
  let started = false;
  let paused = false;
  let raf = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const grids = [el.querySelector('#g0') as HTMLElement, el.querySelector('#g1') as HTMLElement];
  audio.music('battle');

  el.querySelectorAll<HTMLButtonElement>('.spd').forEach((btn) =>
    btn.addEventListener('click', () => {
      speed = Number(btn.dataset.spd);
      o.onSpeed(speed);
      el.querySelectorAll('.spd').forEach((x) => x.classList.toggle('on', x === btn));
    }),
  );
  // 战斗中点棋子：暂停并查看详情（含本场实时数据）
  const inspect = el.querySelector('.binspect') as HTMLElement;
  el.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('.tile') as HTMLElement | null;
    if (!t || done) return;
    const side = Number(t.dataset.side) as Side;
    const u = b.unitByUid(side, Number(t.dataset.uid));
    if (!u) return;
    paused = true;
    const bonus = Object.entries(u.bonus)
      .filter(([k, v]) => v && !(k === 'crit' && v === (u.def.crit ?? 0)) && !(k === 'critDmg' && v === (u.def.critDmg ?? 0)))
      .map(([k, v]) => (k === 'crit' ? `暴击率 ${v}%` : k === 'critDmg' ? `暴击伤害 +${v}%` : k === 'cdPct' ? `冷却 -${v}%` : `${KIND_NAME[k as keyof typeof KIND_NAME]} +${v}`));
    const live = `<div class="live"><b>${side === 0 ? '我方' : '敌方'} · 本场战斗</b><ul>
      <li>当前冷却 ${u.baseCd === undefined ? '无（触发 / 被动）' : b.cdOf(u) + ' 秒'}${u.frozen > 0 ? '，冰冻中' : ''}</li>
      <li>已激活 ${u.activations} 次，累计 ${u.dealt}（伤害 / 治疗 / 护甲 / 层数）</li>
      ${bonus.length ? `<li>战斗中获得：${bonus.join('，')}</li>` : ''}
      ${u.durability !== undefined ? `<li>剩余耐久 ${u.durability}</li>` : ''}
      ${u.enchant ? `<li>${ENCHANT_BASE[u.enchant].icon} ${enchantName(u.enchant, u.enchantLv)}：${enchantDesc(u.enchant, u.enchantLv)}</li>` : ''}
    </ul></div>`;
    inspect.hidden = false;
    inspect.innerHTML = `<div class="modal-card">${detailHTML(u.def.id, u.star, { enchant: live })}<button class="btn pri wide" data-close-inspect>继续战斗</button></div>`;
  });
  inspect.addEventListener('click', (e) => {
    const tgt = e.target as HTMLElement;
    if (tgt.closest('[data-close-inspect]') || tgt === inspect) {
      inspect.hidden = true;
      paused = false;
      last = performance.now();
    }
  });

  el.querySelector('.skip')!.addEventListener('click', () => {
    if (done) return;
    started = true;
    b.runToEnd();
    evIdx = b.events.length;
    update();
    finish();
  });

  // ───────── 特效 ─────────
  const rel = (e: Element) => {
    const a = e.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: a.left - r.left + a.width / 2, y: a.top - r.top + a.height / 2 };
  };
  const heroAva = (side: Side) => bars[side].querySelector('.h-ava')!;

  function floatText(target: Element, text: string, cls: string) {
    if (fx.childElementCount > 80) return;
    const p = rel(target);
    const d = document.createElement('div');
    d.className = 'ftxt ' + cls;
    d.textContent = text;
    d.style.left = p.x + (Math.random() * 30 - 15) + 'px';
    d.style.top = p.y + 'px';
    fx.appendChild(d);
    d.animate([{ transform: 'translate(-50%,0) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-42px) scale(1)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => d.remove();
  }

  function projectile(from: Element, to: Element, cls: string, then?: () => void) {
    if (reduced || speed >= 4 || fx.childElementCount > 60) {
      then?.();
      return;
    }
    const a = rel(from), z = rel(to);
    const n = cls === 'pj-poison' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'pj ' + cls;
      d.style.left = a.x + 'px';
      d.style.top = a.y + 'px';
      fx.appendChild(d);
      const dx = z.x - a.x, dy = z.y - a.y;
      const arc = cls === 'pj-poison' || cls === 'pj-burn' ? -30 - i * 10 : 0;
      const anim = d.animate(
        [
          { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0.9 },
          { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 + arc}px)) scale(1.1)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)`, opacity: 0.8 },
        ],
        { duration: 320 / speed + i * 60, easing: 'ease-in', delay: i * 50 },
      );
      anim.onfinish = () => {
        d.remove();
        if (i === n - 1) {
          then?.();
          burst(to, cls);
        }
      };
    }
  }

  function burst(target: Element, cls: string) {
    if (reduced || speed >= 4) return;
    const p = rel(target);
    const d = document.createElement('div');
    d.className = 'burst ' + cls;
    d.style.left = p.x + 'px';
    d.style.top = p.y + 'px';
    fx.appendChild(d);
    d.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 380, easing: 'ease-out' }).onfinish = () => d.remove();
  }

  function pulse(e: HTMLElement | undefined, cls = 'pop') {
    if (!e) return;
    e.classList.remove(cls);
    void e.offsetWidth;
    e.classList.add(cls);
  }

  function handle(ev: BattleEvent) {
    switch (ev.type) {
      case 'activate':
        pulse(tiles[ev.side].get(ev.uid));
        break;
      case 'enchant':
        pulse(tiles[ev.side].get(ev.uid), 'ench-fire');
        break;
      case 'destroy': {
        const t = tiles[ev.side].get(ev.uid);
        if (!t) break;
        audio.play(ev.reason === 'expire' ? 'spawn' : 'explode');
        burst(t, ev.reason === 'expire' ? 'pj-haste' : 'pj-burn');
        floatText(t, ev.reason === 'expire' ? '孵化！' : '自毁！', ev.reason === 'expire' ? 'f-haste' : 'f-burn');
        t.classList.add('dying');
        tiles[ev.side].delete(ev.uid);
        setTimeout(() => t.remove(), 450);
        break;
      }
      case 'spawn': {
        const holder = document.createElement('div');
        holder.innerHTML = tileHTML({ uid: ev.uid, defId: ev.defId, star: ev.star, r: ev.r, c: ev.c } as never, { battle: true, side: ev.side });
        const t = holder.firstElementChild as HTMLElement;
        t.classList.add('spawning');
        grids[ev.side].appendChild(t);
        tiles[ev.side].set(ev.uid, t);
        setTimeout(() => audio.play('spawn'), 200);
        break;
      }
      case 'damage': {
        const target = heroAva(ev.side);
        const txt = (ev.crit ? '暴击 ' : '') + '-' + ev.amount + (ev.blocked ? ` (挡${ev.blocked})` : '');
        const cls = ev.kind === 'attack' ? (ev.crit ? 'f-crit' : 'f-dmg') : ev.kind === 'poison' ? 'f-poison' : ev.kind === 'burn' ? 'f-burn' : 'f-fatigue';
        const src = ev.from !== undefined ? tiles[(1 - ev.side) as Side].get(ev.from) : undefined;
        if (src && ev.kind === 'attack') {
          projectile(src, target, ev.crit ? 'pj-crit' : 'pj-attack', () => {
            audio.play(ev.crit ? 'crit' : 'hit');
            floatText(target, txt, cls);
            pulse(bars[ev.side] as HTMLElement, 'hit');
          });
        } else if (ev.amount > 0 || ev.blocked > 0) {
          floatText(target, txt, cls);
          if (ev.kind === 'attack') audio.play('hit');
        }
        break;
      }
      case 'apply': {
        const src = tiles[ev.kind === 'poison' || ev.kind === 'burn' ? ((1 - ev.side) as Side) : ev.side].get(ev.from);
        const target = heroAva(ev.side);
        const label = { poison: '剧毒', burn: '燃烧', regen: '恢复', shield: '护甲' }[ev.kind];
        const cls = { poison: 'f-poison', burn: 'f-burn', regen: 'f-heal', shield: 'f-shield' }[ev.kind];
        if (src && (ev.kind === 'poison' || ev.kind === 'burn')) {
          const k = ev.kind;
          projectile(src, target, 'pj-' + k, () => {
            audio.play(k);
            floatText(target, `+${ev.amount} ${label}`, cls);
          });
        } else {
          audio.play(ev.kind === 'shield' ? 'shield' : 'heal');
          floatText(target, `+${ev.amount} ${label}`, cls);
          burst(target, 'pj-' + ev.kind);
        }
        break;
      }
      case 'heal':
        if (ev.amount > 0) floatText(heroAva(ev.side), '+' + ev.amount, ev.regen ? 'f-heal small' : 'f-heal');
        if (!ev.regen) {
          burst(heroAva(ev.side), 'pj-heal');
          audio.play('heal');
        }
        break;
      case 'unitFx': {
        const srcSide = ev.kind === 'haste' ? ev.side : ((1 - ev.side) as Side);
        const src = tiles[srcSide].get(ev.from);
        const tgt = tiles[ev.side].get(ev.target);
        if (!tgt) break;
        const label = { haste: `加速 ${ev.secs}s`, slow: `减速 ${ev.secs}s`, freeze: `冰冻 ${ev.secs}s` }[ev.kind];
        const kind = ev.kind;
        const go = () => {
          audio.play(kind);
          floatText(tgt, label, 'f-' + kind);
        };
        if (src && src !== tgt) projectile(src, tgt, 'pj-' + ev.kind, go);
        else go();
        break;
      }
    }
  }

  function statusHTML(side: Side) {
    const h = b.heroes[side];
    const chips: string[] = [];
    if (h.shield > 0) chips.push(`<span class="chip c-shield">🛡${h.shield}</span>`);
    if (h.poison > 0) chips.push(`<span class="chip c-poison">☠${h.poison}</span>`);
    if (h.burn > 0) chips.push(`<span class="chip c-burn">🔥${h.burn}</span>`);
    if (h.regen > 0) chips.push(`<span class="chip c-heal">✚${h.regen}</span>`);
    return chips.join('');
  }

  const lastStatus = ['', ''];
  function update() {
    timeEl.textContent = b.t.toFixed(1) + 's' + (b.t >= FATIGUE_START ? ' · 疲劳' : '');
    timeEl.classList.toggle('warn', b.t >= FATIGUE_START);
    for (const side of [0, 1] as Side[]) {
      const h = b.heroes[side];
      const bar = bars[side];
      const pct = Math.max(0, h.hp) / h.maxHp;
      (bar.querySelector('.hp-fill') as HTMLElement).style.width = pct * 100 + '%';
      (bar.querySelector('.hp-txt') as HTMLElement).textContent = `${Math.max(0, h.hp)} / ${h.maxHp}`;
      const st = statusHTML(side);
      if (st !== lastStatus[side]) {
        (bar.querySelector('.h-status') as HTMLElement).innerHTML = st;
        lastStatus[side] = st;
      }
      for (const u of b.units[side]) {
        const t = tiles[side].get(u.uid);
        if (!t) continue;
        const cd = b.cdOf(u);
        const bar2 = t.querySelector('.cdbar') as HTMLElement | null;
        if (bar2) bar2.style.width = (u.baseCd === undefined ? 0 : Math.max(0, Math.min(1, u.prog / cd)) * 100) + '%';
        t.classList.toggle('frozen', u.frozen > 0);
        t.classList.toggle('slowed', u.slowedFx > 0);
        t.classList.toggle('hasted', u.hastedFx > 0);
      }
    }
  }

  function flush() {
    while (evIdx < b.events.length) handle(b.events[evIdx++]);
  }

  let last = performance.now();
  let acc = 0;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (started && !done && !paused) {
      acc += dt * speed;
      let n = 0;
      while (acc >= TICK && !b.over && n < 200) {
        b.step();
        acc -= TICK;
        n++;
      }
      flush();
      update();
      if (b.over) {
        finish();
        return;
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    const won = b.winner === 0;
    const res = el.querySelector('.bresult') as HTMLElement;
    const top = [...b.units[0]].sort((x, y) => y.dealt - x.dealt).slice(0, 5);
    const maxDealt = Math.max(1, ...top.map((u) => u.dealt));
    const row = (u: UnitState) => {
      const d = partnerDef(u.def.id);
      return `<div class="st-row"><span>${d.icon} ${esc(d.name)}</span><span class="st-bar"><i style="width:${(u.dealt / maxDealt) * 100}%"></i></span><span>${u.dealt}</span><span class="st-act">×${u.activations}</span></div>`;
    };
    setTimeout(() => {
      audio.play(won ? 'win' : 'lose');
      res.hidden = false;
      res.innerHTML = `<div class="br-card ${won ? 'win' : 'lose'}">
        <h2>${won ? '胜利' : '失败'}</h2>
        <p>用时 ${b.t.toFixed(1)} 秒 · 我方剩余生命 ${Math.max(0, b.heroes[0].hp)}</p>
        <div class="stats"><div class="st-head">本场贡献（伤害 / 治疗 / 护甲 · 激活次数）</div>${top.map(row).join('') || '<p>没有伙伴上阵</p>'}</div>
        <div class="br-btns">${o.onReplay ? '<button class="btn" id="b-replay">回放</button>' : ''}<button class="btn pri" id="b-continue">${o.replay ? '返回' : '继续'}</button></div>
      </div>`;
      res.querySelector('#b-continue')!.addEventListener('click', () => o.onDone(won));
      res.querySelector('#b-replay')?.addEventListener('click', () => o.onReplay!());
    }, 500);
  }

  update();
  setTimeout(() => {
    el.querySelector('.banner')?.remove();
    started = true;
  }, 700);
  raf = requestAnimationFrame(frame);

  return () => {
    done = true;
    cancelAnimationFrame(raf);
  };
}
