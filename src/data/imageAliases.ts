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
  // v1.18 新伙伴 ← 退役伙伴的插画
  alpha_wolf: 'trophy_hound', alpha_wolf_full: 'trophy_hound_full',
  war_ape: 'drummer', war_ape_full: 'drummer_full',
  ap_magazine: 'crossbow', ap_magazine_full: 'crossbow_full',
  smith_apprentice: 'hourglass_guard', smith_apprentice_full: 'hourglass_guard_full',
  gu_witch: 'star_apprentice', gu_witch_full: 'star_apprentice_full',
  miasma_totem: 'time_moth', miasma_totem_full: 'time_moth_full',
  venom_bat: 'echo_bat', venom_bat_full: 'echo_bat_full',
  oak_warden: 'stone_giant', oak_warden_full: 'stone_giant_full',
  // 道具
  item_potion: 'relic_heart',
};

export function applyImageAliases() {
  for (const [k, v] of Object.entries(ALIAS)) if (!IMAGES[k] && IMAGES[v]) IMAGES[k] = IMAGES[v];
}
