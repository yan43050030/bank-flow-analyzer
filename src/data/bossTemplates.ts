// 首领阵容模板：首领 / 擂台 / 塔主不再完全随机拼，而是从这些固定打法里挑一套出战。
// units 按重要性排序：格子少时只上前面的核心，格子多时依次往后补；本局没有的种族、等级不够的伙伴会跳过。
// 星级按强度统一决定（前面的核心先升星），秘宝按顺序取，首领技能优先从 traits 里挑。
// adj：模板强度修正（强度单位，正数更强），由 scripts/boss-templates.ts 测出来，让各套模板强度接近。
import type { Race } from '../core/types';

export interface BossTemplate {
  id: string;
  name: string;
  icon: string;
  /** 对应的敌人卡组主题（剩余格子按这个主题随机补） */
  deck: string;
  /** 主打种族（高塔区域 / 故事章节种族匹配时优先挑） */
  races: Race[];
  units: string[];
  relics: string[];
  traits: string[];
  adj?: number;
  /** 血量系数（强度修正的主要手段：阵容配合差异靠调强度档位拉不平，直接按血量对齐） */
  hpK?: number;
  /** 全体效果加成 %（可为负）：配合特别好的模板压一点，偏弱的补一点 */
  pw?: number;
}

export const BOSS_TEMPLATES: BossTemplate[] = [
  { id: 'wolf_pack', name: '狼群猎杀', icon: '🐺', pw: -35, hpK: 0.75, adj: -0.65, deck: 'beast_rush', races: ['beast'],
    units: ['alpha_wolf', 'blood_wolf', 'whetsmith', 'iron_wolf', 'war_horn', 'mantis', 'falconer', 'war_ape', 'gale_hare', 'hawk', 'rage_boar', 'spark_beetle', 'frost_bear'],
    relics: ['whetstone', 'war_banner', 'eye', 'fang', 'rend_blade', 'kings_board'], traits: ['enrage', 'warcry', 'ironHide'] },
  { id: 'dragon_inferno', name: '龙焰焚天', icon: '🔥', pw: -1, hpK: 0.87, adj: -0.85, deck: 'dragon_fire', races: ['dragon'],
    units: ['pyro_drake', 'ember_herald', 'lava_drake', 'tinder_lizard', 'cinder_wyrm', 'ember_whelp', 'scale_guard', 'phoenix', 'hearth_keeper', 'red_whelp', 'pyre_drake', 'dragon_egg'],
    relics: ['oil', 'dragon_brazier', 'dragon_scale', 'fuse', 'chain', 'first_light'], traits: ['emberHide', 'lastStand', 'warcry'] },
  { id: 'dragon_war', name: '龙族战阵', icon: '🐉', pw: 20, hpK: 1.12, adj: -0.3, deck: 'dragon_fire', races: ['dragon'],
    units: ['wrath_drake', 'red_whelp', 'blood_whelp', 'rev_scale', 'frost_dragon', 'frost_whelp', 'dragon_egg', 'elder_dragon', 'chrono_dragon', 'scale_guard', 'ember_herald'],
    relics: ['dragon_scale', 'whetstone', 'war_banner', 'fang', 'hourglass', 'kings_board'], traits: ['enrage', 'lastStand', 'warcry'] },
  { id: 'poison_bog', name: '毒沼瘴林', icon: '☠️', pw: 4, hpK: 0.92, adj: -0.85, deck: 'poison_bog', races: ['plant', 'spirit'],
    units: ['gu_witch', 'venom_lily', 'thorn_poison', 'spore_cap', 'miasma_totem', 'mushroom', 'blight_wisp', 'medusa', 'toad', 'venom_bat', 'plague_beetle', 'miasma_bog'],
    relics: ['venom_vial', 'venom_fang', 'miasma', 'herb', 'twin_venom', 'world_tree'], traits: ['venomHide', 'regrowth', 'thorns'] },
  { id: 'beast_venom', name: '毒牙兽巢', icon: '🦂', pw: 12, hpK: 1.14, deck: 'poison_bog', races: ['beast'],
    units: ['brood_mother', 'viper', 'toad', 'venom_bat', 'plague_beetle', 'whetsmith', 'alpha_wolf', 'forest_deer', 'pangolin', 'war_horn', 'mantis', 'moss_turtle'],
    relics: ['venom_vial', 'venom_fang', 'miasma', 'fang', 'twin_venom', 'heart'], traits: ['venomHide', 'thorns', 'regrowth'] },
  { id: 'gear_works', name: '齿轮工厂', icon: '⚙️', pw: 1, hpK: 1.06, adj: -0.6, deck: 'gear_bomb', races: ['mech'],
    units: ['battle_mech', 'assembler', 'bomb_spider', 'ap_magazine', 'rocket_pod', 'clock_owl', 'breaker', 'chrono_cog', 'repair_drone', 'guard_mech', 'furnace_bot', 'steam_tank'],
    relics: ['gearbox', 'ap_arrow', 'whetstone', 'hourglass', 'chain', 'kings_board'], traits: ['ironHide', 'warcry', 'lastStand'] },
  { id: 'mech_fortress', name: '钢铁要塞', icon: '🛡️', pw: 4, hpK: 1.13, adj: 0.6, deck: 'iron_wall', races: ['mech', 'neutral'],
    units: ['guard_mech', 'tar_golem', 'breaker', 'repair_drone', 'furnace_bot', 'stone_skin', 'pendulum', 'lone_knight', 'steam_tank', 'ward_totem', 'pebble_golem', 'wander_medic'],
    relics: ['tower_shield', 'gearbox', 'heart', 'grit_stone', 'undying_wick', 'titan_belt'], traits: ['thorns', 'ironHide', 'regrowth'] },
  { id: 'eternal_garden', name: '不朽花园', icon: '🌳', pw: -4, hpK: 0.81, adj: -1.55, deck: 'garden', races: ['plant'],
    units: ['maneater', 'thorn_crown', 'oak_warden', 'seed_sage', 'dew_fairy', 'sunflower', 'life_sapling', 'thorn_vine', 'overflow_spring', 'cactus', 'mossling', 'ancient_tree'],
    relics: ['herb', 'seed', 'fertile_soil', 'heart', 'tower_shield', 'world_tree'], traits: ['regrowth', 'thorns', 'lastStand'] },
  { id: 'frost_court', name: '冰霜王庭', icon: '❄️', pw: -25, hpK: 0.86, adj: -0.75, deck: 'frost_ctrl', races: ['spirit', 'dragon'],
    units: ['frost_wisp', 'jellyfish', 'frost_sniper', 'frost_dragon', 'frost_whelp', 'wind_chime', 'moon_cat', 'slime', 'moon_wisp', 'ice_fire_fox', 'chrono_dragon'],
    relics: ['frost_bite', 'mud_bell', 'hourglass', 'eye', 'feather', 'fate_dial'], traits: ['frostAura', 'purify', 'thorns'] },
  { id: 'star_circle', name: '星辉法阵', icon: '✨', pw: 10, hpK: 1.07, adj: -0.55, deck: 'starlight', races: ['spirit'],
    units: ['shaman', 'moon_cat', 'ember_imp', 'spark_wisp', 'ice_fire_fox', 'frost_sniper', 'moon_wisp', 'medusa', 'wind_chime', 'blight_wisp', 'jellyfish', 'miasma_totem', 'gu_witch'],
    relics: ['spirit_stone', 'eye', 'harp', 'twin_wick', 'chain', 'fate_dial'], traits: ['warcry', 'purify', 'frostAura'] },
  { id: 'venom_flame', name: '毒火双修', icon: '🧪', pw: 15, hpK: 1.17, deck: 'venom_flame', races: ['spirit', 'dragon', 'beast'],
    units: ['alchemy_lizard', 'ice_fire_fox', 'medusa', 'gu_witch', 'fire_fox', 'viper', 'spark_wisp', 'lava_drake', 'ember_imp', 'toad', 'furnace_bot', 'venom_lily'],
    relics: ['twin_venom', 'venom_vial', 'oil', 'fuse', 'venom_fang', 'miasma'], traits: ['regrowth', 'emberHide', 'venomHide'] },
  { id: 'titan_march', name: '巨像方阵', icon: '🗿', pw: 20, hpK: 1.28, adj: 0.95, deck: 'titans', races: ['beast', 'dragon', 'mech', 'spirit'],
    units: ['war_horn', 'frost_bear', 'elder_dragon', 'ancient_jaw', 'steam_tank', 'moss_turtle', 'chrono_dragon', 'volcano_turtle', 'pyre_drake', 'ancient_tree'],
    relics: ['titan_belt', 'heart', 'grit_stone', 'war_banner', 'whetstone', 'undying_wick'], traits: ['ironHide', 'lastStand', 'enrage'] },
  { id: 'swarm', name: '小鬼成群', icon: '🐜', pw: -40, hpK: 0.57, adj: -1.3, deck: 'swarm', races: ['beast', 'neutral'],
    units: ['alpha_wolf', 'whetsmith', 'mantis', 'spark_beetle', 'gale_hare', 'smith_apprentice', 'wick_mouse', 'falconer', 'war_horn', 'red_whelp', 'rev_scale', 'moon_cat', 'gold_beetle', 'viper', 'tinker'],
    relics: ['whetstone', 'chain', 'war_banner', 'eye', 'harp', 'kings_board'], traits: ['warcry', 'enrage', 'thorns'] },
  { id: 'gale_combo', name: '疾风连击', icon: '🌪️', pw: 4, hpK: 1.03, adj: 0.75, deck: 'haste_combo', races: ['mech', 'beast', 'spirit'],
    units: ['gale_hare', 'war_horn', 'clock_owl', 'rage_boar', 'chrono_cog', 'pendulum', 'assembler', 'wind_chime', 'hawk', 'ember_herald', 'wick_mouse', 'frost_sniper'],
    relics: ['feather', 'hourglass', 'chain', 'twin_wick', 'harp', 'fate_dial'], traits: ['warcry', 'enrage', 'frostAura'] },
];

export const BOSS_TEMPLATE_MAP: Record<string, BossTemplate> = Object.fromEntries(BOSS_TEMPLATES.map((t) => [t.id, t]));
