import { describe, expect, it } from 'vitest';
import { applyMods, decodeMod, emptyMod, encodeMod } from '../src/core/mods';
import { PARTNERS, PARTNER_MAP, SHOP_PARTNERS } from '../src/data/partners';
import { RELIC_MAP } from '../src/data/relics';
import { Battle } from '../src/core/battle';
import type { PartnerDef } from '../src/core/types';

describe('mods', () => {
  const n = PARTNERS.length;
  const newP: PartnerDef = { ...JSON.parse(JSON.stringify(PARTNERS[0])), id: 'mod_test', name: '测试兔', cd: 2, actions: [{ kind: 'attack', value: 50 }] };
  it('adds, overrides and restores', () => {
    const origName = PARTNERS[1].name;
    const m = emptyMod();
    m.partners.push(newP, { ...JSON.parse(JSON.stringify(PARTNERS[1])), name: '改名了' });
    m.relics.push({ id: 'mod_r', name: '测试宝', icon: '💎', art: '', tier: 1, desc: 'x', effect: { attackPlus: 5 } });
    applyMods(m);
    expect(PARTNER_MAP.mod_test.name).toBe('测试兔');
    expect(SHOP_PARTNERS.some((p) => p.id === 'mod_test')).toBe(true);
    expect(PARTNERS[1].name).toBe('改名了');
    expect(RELIC_MAP.mod_r).toBeTruthy();
    const lo = (id: string) => ({ name: 'a', icon: '', maxHp: 200, board: [{ uid: 1, defId: id, star: 1 as const, r: 0, c: 0 }], effects: [], relicIds: [] });
    const b = new Battle(lo('mod_test'), lo(PARTNERS[2].id), 1);
    b.runToEnd();
    expect(b.winner).not.toBeUndefined();
    const back = decodeMod(encodeMod(m))!;
    expect(back.partners.length).toBe(2);
    applyMods(null);
    expect(PARTNERS.length).toBe(n);
    expect(PARTNER_MAP.mod_test).toBeUndefined();
    expect(PARTNERS[1].name).toBe(origName);
    expect(RELIC_MAP.mod_r).toBeUndefined();
  });
});
