// 列出所有需要配音的台词：npx vite-node scripts/voice-list.ts > voice.json
import { CHAPTERS, CHAPTERS2 } from '../src/data/story';
import { CARD_LINES } from '../src/data/cardLines';
import { partnerDef } from '../src/data/partners';
import { BARKS, HERO_VOICE, speakerOf, voiceKey, voiceOf } from '../src/data/barks';
const bossNames = Object.fromEntries([...CHAPTERS, ...CHAPTERS2].map((c) => [c.boss.name, c.boss.id]));
const out = new Map<string, { key: string; text: string; speaker: string; kind?: string; voice: string; rate?: string; pitch?: string }>();
const add = (speaker: string, text: string, kind?: string) => {
  const key = voiceKey(speaker, text);
  out.set(key, { key, text: text.replace(/——/g, '，').replace(/—/g, '').replace(/，([！？。])/g, '$1'), speaker, kind, ...voiceOf(speaker) });
};
for (const hero of Object.keys(HERO_VOICE)) {
  for (const ch of [...CHAPTERS, ...CHAPTERS2])
    for (const l of [...ch.intro, ...ch.bossIntro, ...ch.outro]) {
      if (l.who !== 'hero' && hero !== 'keeper') continue;
      if (/^——.*——$/.test(l.text.trim())) continue; // 非主角台词只生成一次
      if (/^——.*——$/.test(l.text) || /信心 \+1/.test(l.text) && l.text.length < 6) continue;
      add(speakerOf(l.who, hero, ch.boss.id, bossNames), l.text);
    }
  for (const [kind, lines] of Object.entries(BARKS[hero])) for (const t of lines) add('hero_' + hero, t, kind);
}
// 伙伴语音：按种族配音
for (const [id, t] of Object.entries(CARD_LINES)) add('card_' + partnerDef(id).race, t, 'card');
console.log(JSON.stringify([...out.values()]));
