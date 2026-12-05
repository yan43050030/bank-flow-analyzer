// 伙伴语音：点开卡牌 / 上阵时说一句。内置伙伴用配好的台词，自制卡用玩家自己录 / 上传的声音
import { CARD_LINES } from '../data/cardLines';
import { voiceKey } from '../data/barks';
import { partnerDef } from '../data/partners';
import { MOD_SOUNDS } from '../core/mods';
import { audio } from './audio';

/** 自制卡（制作卡牌 / 修改器做的 mod_，小灯定制的 gm_） */
export const isCustomCard = (id: string) => id.startsWith('mod_') || id.startsWith('gm_') || id.startsWith('ai_');

export function cardSoundSrc(id: string, kind: 'open' | 'deploy'): string {
  const own = MOD_SOUNDS[id];
  if (own) return own[kind] ?? own.open ?? own.deploy ?? '';
  const line = CARD_LINES[id];
  if (!line) return '';
  return `voice/${voiceKey('card_' + partnerDef(id).race, line)}.mp3`;
}

let lastAt = 0;
let lastId = '';
/** 播一句；同一张卡 1.5 秒内不重复（拖来拖去不会吵） */
export function cardSay(id: string, kind: 'open' | 'deploy') {
  const now = Date.now();
  if (id === lastId && now - lastAt < 1500) return;
  const src = cardSoundSrc(id, kind);
  if (!src) {
    // 自制卡只写了台词没录音：用系统语音读出来
    const line = isCustomCard(id) ? partnerDef(id)?.line : undefined;
    if (!line || !audio.cardVoiceOn || typeof speechSynthesis === 'undefined') return;
    lastId = id;
    lastAt = now;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(line); u.lang = 'zh-CN'; u.rate = 1.05; speechSynthesis.speak(u); } catch { /* 不支持就算了 */ }
    return;
  }
  lastId = id;
  lastAt = now;
  audio.card(src);
}
