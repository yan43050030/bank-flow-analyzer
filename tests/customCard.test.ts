import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { Game } from '../src/core/run';
import { applyMods, sanitizePartner } from '../src/core/mods';
import type { PartnerDef, Placed } from '../src/core/types';

const card: PartnerDef = { id: 'mod_t1', name: '测试', icon: 'x', art: '', race: 'neutral', size: 's', orient: 'h', tier: 1, cd: 4, actions: [{ kind: 'attack', value: 10 }], levelUp: { max: 5, pct: 8 }, frame: 'rainbow', line: '看我的厉害' };
const mk = (board: Placed[]) => ({ name: 'x', icon: 'x', maxHp: 500, board, effects: [], relicIds: [] });

describe('v2.4 自制卡：成长等级 / 边框 / 台词', () => {
  it('清洗：认得的边框和成长保留，乱填的去掉', () => {
    const ok = sanitizePartner(card)!;
    expect(ok.frame).toBe('rainbow');
    expect(ok.levelUp).toEqual({ max: 5, pct: 8 });
    const bad = sanitizePartner({ ...card, frame: 'xx', levelUp: { max: 99, pct: 99 }, forge: { per: 50, cap: [1, 1, 1] } })!;
    expect(bad.frame).toBeUndefined();
    expect(bad.levelUp).toEqual({ max: 10, pct: 15 });
    expect(bad.forge).toBeUndefined();
  });
  it('每赢一场升 1 级（封顶），每级效果 +pct%', () => {
    applyMods({ v: 1, partners: [card], relics: [], images: {} });
    const g = Game.newRun('keeper', 3, { difficulty: 'normal' });
    const u: Placed = { uid: 900, defId: 'mod_t1', star: 1, r: 2, c: 4 };
    g.s.board.push(u);
    for (let i = 0; i < 8; i++) g.runTriggers(u, 'battleWin');
    expect(u.forge).toBe(5);
    const val = (forge: number) => { const b = new Battle(mk([{ ...u, forge }]), mk([]), 1); const x = b.units[0][0]; return b.valueOf(x, x.actions[0]); };
    expect(val(0)).toBe(10);
    expect(val(5)).toBe(14);
    applyMods(null);
  });
});
