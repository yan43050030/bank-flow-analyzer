import { ART } from '../data/art';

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
};

/** 生成内联 SVG；cls 控制颜色和尺寸（填充用 CSS 渐变） */
export function svgIcon(name: string | undefined, cls = '', fallback = '') {
  const body = name ? ART[name] : undefined;
  if (!body) return `<span class="emoji ${cls}">${fallback}</span>`;
  return `<svg class="gi ${cls}" viewBox="0 0 512 512" aria-hidden="true">${body}</svg>`;
}
