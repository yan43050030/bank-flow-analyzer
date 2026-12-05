import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { CARD_LINES } from '../src/data/cardLines';
import { PARTNERS, LEGENDS } from '../src/data/partners';
import { voiceKey } from '../src/data/barks';
import { partnerDef } from '../src/data/partners';
import { applyMods, decodeMod, encodeMod, emptyMod, MOD_SOUNDS } from '../src/core/mods';

describe('v2.2 伙伴语音', () => {
  it('每个能出现的伙伴都有一句台词，而且配好了音', () => {
    for (const p of [...PARTNERS, ...LEGENDS].filter((x) => !x.token && !x.retired)) {
      const line = CARD_LINES[p.id];
      expect(line, p.id).toBeTruthy();
      expect(existsSync(`public/voice/${voiceKey('card_' + partnerDef(p.id).race, line)}.mp3`), p.id).toBe(true);
    }
  });

  it('自制卡的声音随模组保存、分享，坏数据被丢掉', () => {
    const m = emptyMod();
    m.sounds = { mod_x: { open: 'data:audio/webm;base64,AAAA', deploy: 'javascript:alert(1)' } };
    const back = decodeMod(encodeMod(m))!;
    applyMods(back);
    expect(MOD_SOUNDS.mod_x).toEqual({ open: 'data:audio/webm;base64,AAAA' });
    applyMods(emptyMod());
    expect(MOD_SOUNDS.mod_x).toBeUndefined();
  });
});
