import { FLAME_MOTHER } from './flameMother';
import { GARDEN_QUEEN } from './gardenQueen';
import { LAMP_ROAD } from './lampRoad';
import { RAIN_SHOP } from './rainShop';
import type { Tale } from './types';
import { WOLF_NIGHT } from './wolfNight';

export const TALES: Tale[] = [RAIN_SHOP, WOLF_NIGHT, FLAME_MOTHER, GARDEN_QUEEN, LAMP_ROAD];

/** 正在换配音的故事：配音生成完再替换进 TALES（生成期间旧版照常能听） */
export const PENDING_TALES: Tale[] = [
  { ...LAMP_ROAD, engine: 'cosy', voice: 'zh-CN-XiaoxiaoNeural', rate: '用温柔、轻缓、像在睡前给人讲故事一样的语气，慢慢地说' },
];
