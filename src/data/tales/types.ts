/** 助眠故事：图片 + 慢速朗读 + 合成背景音 */
export type AmbientKind = 'rain' | 'wind' | 'fire' | 'night' | 'stream';
export type AmbientMix = Partial<Record<AmbientKind, number>>;

export interface TaleScene {
  /** IMAGES 里的图片 key */
  img: string;
  /** 每行一段，逐段朗读 */
  text: string;
  /** 这一幕开始时切换背景音（不填沿用上一幕） */
  ambient?: AmbientMix;
}

export interface Tale {
  id: string;
  title: string;
  sub: string;
  /** 配音：edge = 微软 edge-tts（voice 声音名、rate 语速）；cosy = CosyVoice2（voice 参考音色、rate 语气指令）；device = 手机 / 浏览器自带朗读（AI 现写的故事） */
  engine: 'edge' | 'cosy' | 'device';
  voice: string;
  rate: string;
  ambient: AmbientMix;
  cover: string;
  scenes: TaleScene[];
}

export function paras(s: TaleScene): string[] {
  return s.text.split('\n').map((l) => l.trim()).filter(Boolean);
}

/** 每段语音的文件名：同一声音、同一语速、同一句话只生成一次 */
export function paraKey(t: Tale, text: string): string {
  let h = 2166136261;
  for (const ch of t.engine + '|' + t.voice + '|' + t.rate + '|' + text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36);
}
