import { ART } from '../data/art';
import { IMAGES } from '../data/images';

/** 界面用到的 game-icons 图标名（被 scripts/extract-art.mjs 扫描） */
const gi = (n: string) => n;
export const UI_ICON = {
  scout: gi('spyglass'),
  wild: gi('crossed-swords'),
  elite: gi('daemon-skull'),
  shop: gi('shop'),
  event: gi('perspective-dice-six-faces-random'),
  training: gi('weight-lifting-up'),
  treasure: gi('open-treasure-chest'),
  arena: gi('trophy-cup'),
  boss: gi('crowned-skull'),
  duel: gi('crossed-swords'),
  forge: gi('anvil-impact'),
  flame: gi('candle-flame'),
  music: gi('musical-notes'),
  st_attack: gi('broadsword'),
  st_poison: gi('drop'),
  st_burn: gi('fire'),
  st_shield: gi('shield'),
  st_heal: gi('health-normal'),
  st_regen: gi('sprout'),
  st_slow: gi('snail'),
  st_freeze: gi('snowflake-1'),
  st_haste: gi('feather'),
  st_detonate: gi('fire-bomb'),
  st_shieldBash: gi('shield-reflect'),
  st_rend: gi('claw-slashes'),
  st_maxhp: gi('heart-plus'),
  st_trig: gi('lightning-helix'),
  st_dur: gi('gears'),
  bag: gi('knapsack'),
  item_whet: gi('gem-pendant'),
  item_armor_scroll: gi('scroll-quill'),
  item_smoke: gi('smoke-bomb'),
  item_recruit: gi('scroll-unfurled'),
  item_refine: gi('crystal-shine'),
  stone: gi('crystal-cluster'),
  lantern: gi('lantern-flame'),
  item_scout: gi('compass'),
  item_reforge: gi('gem-chain'),
  item_inherit: gi('scroll-quill'),
  tower: gi('stone-tower'),
  speaker: gi('speaker'),
  speakerOff: gi('speaker-off'),
  rules: gi('open-book'),
  replay: gi('film-projector'),
  tuner: gi('settings-knobs'),
  credits: gi('scroll-unfurled'),
  update: gi('cloud-download'),
  expand: gi('expand'),
  home: gi('house'),
  abandon: gi('broken-heart'),
  enchanter: gi('cauldron'),
  potion: gi('health-potion'),
  mystery: gi('perspective-dice-six-faces-random'),
  coin: gi('two-coins'),
  heart: gi('heart-plus'),
  book: gi('spell-book'),
  moon: gi('moon'),
  enchant: gi('magic-swirl'),
  relic: gi('gem-pendant'),
  beast: gi('paw'),
  dragon: gi('dragon-head'),
  mech: gi('gears'),
  plant: gi('vine-leaf'),
  spirit: gi('spark-spirit'),
  lock: gi('padlock'),
  neutral: gi('scales'),
};

/** 生成内联 SVG；cls 控制颜色和尺寸（填充用 CSS 渐变） */
export function svgIcon(name: string | undefined, cls = '', fallback = '') {
  const img = name ? IMAGES['icon_' + name] : undefined;
  if (img) return `<img class="gi gi-img ${cls}" src="${img}" alt="" draggable="false" loading="lazy">`;
  const body = name ? ART[name] : undefined;
  if (!body) return `<span class="emoji ${cls}">${fallback}</span>`;
  return `<svg class="gi ${cls}" viewBox="0 0 512 512" aria-hidden="true">${body}</svg>`;
}

/** 有 AI 美术图时优先用图片，否则用图标 */
export function artOrIcon(imageId: string, icon: string | undefined, cls = '', fallback = '') {
  const src = IMAGES[imageId];
  if (src) return `<img class="pimg ${cls}" src="${src}" alt="" draggable="false" loading="lazy">`;
  return svgIcon(icon, cls, fallback);
}
