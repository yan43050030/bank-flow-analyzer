// 玩家上传的真实阵容，由 scripts/collect-lineups.ts 生成（不要手改）。
// COMMUNITY_GHOSTS：困难以上赢下擂台时的阵容，噩梦 / 地狱的经典擂台优先用它们做对手。
// UPLOADED_CHAMPIONS：自动上传的冠军阵容，并入内置冠军。
import type { Champion } from '../core/champion';
import type { Ghost } from '../core/run';

export const COMMUNITY_GHOSTS: Ghost[] = [];

export const UPLOADED_CHAMPIONS: Champion[] = [];
