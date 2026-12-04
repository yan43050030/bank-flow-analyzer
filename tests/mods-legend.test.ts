import { describe, expect, it } from 'vitest';
import { applyMods, emptyMod } from '../src/core/mods';
import { LEGENDS, partnerDef } from '../src/data/partners';

describe('模组套用不影响传说伙伴', () => {
  it('套用 / 清空模组后，神秘商人卖的传说伙伴还能查到', () => {
    applyMods(emptyMod());
    applyMods(null);
    for (const p of LEGENDS) expect(partnerDef(p.id).id).toBe(p.id);
  });
});
