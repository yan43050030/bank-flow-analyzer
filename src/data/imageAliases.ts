// 临时借用：还没有专属美术的新内容，先借用风格相近的已有插画。
// 专属图片放进来后（同名文件），会自动优先使用专属图。
import { IMAGES } from './images';

const ALIAS: Record<string, string> = {
  // 章节首领 ← 本章种族里最有气势的伙伴
  boss_wolf_king: 'iron_wolf', boss_wolf_king_full: 'iron_wolf_full',
  boss_flame_mother: 'elder_dragon', boss_flame_mother_full: 'elder_dragon_full',
  boss_governor: 'steam_tank', boss_governor_full: 'steam_tank_full',
  boss_rot_queen: 'maneater', boss_rot_queen_full: 'maneater_full',
  boss_extinguisher: 'shaman', boss_extinguisher_full: 'shaman_full',
  // 章节背景 ← 已有场景
  bg_ch1: 'bg_map', bg_ch2: 'bg_battle', bg_ch3: 'bg_shop', bg_ch4: 'bg_event', bg_ch5: 'bg_title',
  // 故事第二部首领 ← 招牌伙伴（专属图到了自动替换）
  boss_sun_bear: 'frost_bear', boss_sun_bear_full: 'frost_bear_full',
  boss_tide_singer: 'jellyfish', boss_tide_singer_full: 'jellyfish_full',
  boss_corona_dragon: 'sun_phoenix', boss_corona_dragon_full: 'sun_phoenix_full',
  boss_mirror_smith: 'assembler', boss_mirror_smith_full: 'assembler_full',
  boss_lamp_elder: 'ancient_tree', boss_lamp_elder_full: 'ancient_tree_full',
  // 道具
  item_potion: 'relic_heart',
};

export function applyImageAliases() {
  for (const [k, v] of Object.entries(ALIAS)) if (!IMAGES[k] && IMAGES[v]) IMAGES[k] = IMAGES[v];
}
