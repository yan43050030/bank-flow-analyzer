import { RACE_VOICE } from './cardLines';
// 主角战斗台词（会生成语音）：开战 / 胜利 / 失败 / 使用技能，每种随机挑一句
export type BarkKind = 'start' | 'win' | 'lose' | 'skill';

export const BARKS: Record<string, Record<BarkKind, string[]>> = {
  keeper: {
    start: ['灯火不灭，我们就不会输。', '跟紧我，别离开灯光。'],
    win: ['又一盏灯亮了。', '光，还在。'],
    lose: ['灯……还没熄，下次再来。', '风太大了，先退一步。'],
    skill: ['灯火，护住大家！'],
  },
  tamer: {
    start: ['伙计们，开饭了！', '让它们见识一下野性的力量！'],
    win: ['干得漂亮，晚上加肉！', '哈，猎物到手。'],
    lose: ['可恶，撤退！下次咬回来！', '没关系，伤好了再来。'],
    skill: ['猎手们，听我号令！'],
  },
  alchemist: {
    start: ['嘿嘿……来试试我的新配方。', '吸口气吧，最后一口。'],
    win: ['配方完美，记下来。', '毒性刚刚好。'],
    lose: ['剂量……算错了。', '回去重新调配。'],
    skill: ['毒雾，散开！'],
  },
  dragonborn: {
    start: ['龙的血在燃烧！', '让火焰说话吧！'],
    win: ['灰烬，就是你的结局。', '龙焰，从不熄灭。'],
    lose: ['火……被压住了。', '我会烧得更旺再回来！'],
    skill: ['龙息，焚尽一切！'],
  },
  chronomancer: {
    start: ['时间站在我这一边。', '你的每一秒，都由我决定。'],
    win: ['一切如我所料。', '时间证明了一切。'],
    lose: ['让我……把时间倒回去。', '这一次，只是时机不对。'],
    skill: ['时间，倒转！'],
  },
  machinist: {
    start: ['齿轮咬合，引擎启动！', '让我看看你的构造。'],
    win: ['完美的机械，完美的胜利。', '拆解完毕。'],
    lose: ['零件坏了，得回去修修。', '设计还有漏洞……'],
    skill: ['拆了它，回收零件！'],
  },
};

/** 每位主角的配音（edge-tts 声音名 + 语速 / 音调） */
export const HERO_VOICE: Record<string, { voice: string; rate?: string; pitch?: string }> = {
  keeper: { voice: 'zh-CN-YunxiNeural' },
  tamer: { voice: 'zh-CN-XiaoyiNeural', rate: '+8%' },
  alchemist: { voice: 'zh-CN-YunjianNeural', pitch: '-6Hz', rate: '-5%' },
  dragonborn: { voice: 'zh-CN-YunxiaNeural', pitch: '-4Hz' },
  chronomancer: { voice: 'zh-CN-XiaoxiaoNeural', rate: '-5%' },
  machinist: { voice: 'zh-CN-YunxiNeural', pitch: '+8Hz', rate: '+10%' },
};

/** 剧情里其他角色的配音 */
export const OTHER_VOICE: Record<string, { voice: string; rate?: string; pitch?: string }> = {
  narrator: { voice: 'zh-CN-YunyangNeural', rate: '-8%' },
  wolf_king: { voice: 'zh-CN-YunjianNeural', pitch: '-14Hz', rate: '-10%' },
  flame_mother: { voice: 'zh-CN-XiaoxiaoNeural', pitch: '-10Hz', rate: '-8%' },
  governor: { voice: 'zh-CN-YunyangNeural', pitch: '-6Hz', rate: '+5%' },
  rot_queen: { voice: 'zh-CN-XiaoyiNeural', pitch: '-6Hz', rate: '-12%' },
  extinguisher: { voice: 'zh-CN-YunjianNeural', pitch: '-8Hz', rate: '-15%' },
  sun_bear: { voice: 'zh-CN-YunjianNeural', pitch: '-16Hz', rate: '-12%' },
  tide_singer: { voice: 'zh-CN-XiaoxiaoNeural', rate: '-10%' },
  corona_dragon: { voice: 'zh-CN-YunyangNeural', pitch: '-12Hz', rate: '-10%' },
  mirror_smith: { voice: 'zh-CN-YunxiNeural', pitch: '-4Hz', rate: '+5%' },
  lamp_elder: { voice: 'zh-CN-YunjianNeural', rate: '-12%' },
  npc_old: { voice: 'zh-CN-YunjianNeural', rate: '-10%' },
  npc_young: { voice: 'zh-CN-XiaoyiNeural' },
};

/** 剧情里的 NPC 名字 → 用哪种声音 */
export const NPC_VOICE: Record<string, string> = { 老村长: 'npc_old', 流浪铁匠: 'npc_old', 修表匠: 'npc_old', 园丁小妖: 'npc_young', 老点灯人: 'extinguisher', 渔家女孩: 'npc_young', 骆驼商人: 'npc_old' };

/** 语音文件名：同一句话同一个声音只生成一次 */
export function voiceKey(speaker: string, text: string): string {
  let h = 2166136261;
  for (const ch of speaker + '|' + text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36);
}

/** 剧情里一句台词用哪个"说话人"的声音（hero_<id> / 首领 id / narrator / npc_*） */
export function speakerOf(who: string, heroId: string, bossId: string, bossNames: Record<string, string>): string {
  if (who === 'hero') return 'hero_' + heroId;
  if (who === 'boss') return bossId;
  if (who === 'narrator') return 'narrator';
  if (bossNames[who]) return bossNames[who];
  return NPC_VOICE[who] ?? 'narrator';
}

export function voiceOf(speaker: string): { voice: string; rate?: string; pitch?: string } {
  if (speaker.startsWith('card_')) return RACE_VOICE[speaker.slice(5)] ?? RACE_VOICE.neutral;
  if (speaker.startsWith('hero_')) return HERO_VOICE[speaker.slice(5)] ?? HERO_VOICE.keeper;
  return OTHER_VOICE[speaker] ?? OTHER_VOICE.narrator;
}
