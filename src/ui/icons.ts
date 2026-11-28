import { ART } from '../data/art';
import { IMAGES } from '../data/images';

/** 界面用到的 game-icons 图标名（被 scripts/extract-art.mjs 扫描） */
const gi = (n: string) => n;
export const UI_ICON = {
  wild: gi('crossed-swords'),
  elite: gi('daemon-skull'),
  shop: gi('shop'),
  event: gi('perspective-dice-six-faces-random'),
  training: gi('weight-lifting-up'),
  treasure: gi('open-treasure-chest'),
  arena: gi('trophy-cup'),
  boss: gi('crowned-skull'),
  music: gi('musical-notes'),
  bag: gi('knapsack'),
  item_whet: gi('gem-pendant'),
  item_armor_scroll: gi('scroll-quill'),
  item_smoke: gi('smoke-bomb'),
  item_recruit: gi('scroll-unfurled'),
  item_refine: gi('crystal-shine'),
  item_scout: gi('compass'),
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
