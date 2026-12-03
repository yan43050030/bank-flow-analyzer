// 模组 / 数值调整的本机存取 + 启动时应用。从编辑器里拆出来，编辑器本身可以按需加载
import { applyMods, decodeMod, emptyMod, type ModPack } from '../core/mods';
import { applyTuning, refreshTuneBase, type Tuning } from '../core/tuning';

const MOD_KEY = 'hdqx-mod-v1';
const TUNE_KEY = 'hdqx-tune-v1';

export function loadMod(): ModPack {
  try {
    return decodeMod(localStorage.getItem(MOD_KEY) ?? '') ?? emptyMod();
  } catch {
    return emptyMod();
  }
}

export function saveMod(m: ModPack): boolean {
  try {
    localStorage.setItem(MOD_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false; // 多半是图片太多、存储满了
  }
}

export function loadTune(): Tuning {
  try {
    return JSON.parse(localStorage.getItem(TUNE_KEY) ?? '{}') as Tuning;
  } catch {
    return {};
  }
}

export function saveTune(t: Tuning) {
  try {
    localStorage.setItem(TUNE_KEY, JSON.stringify(t));
  } catch {
    /* 忽略 */
  }
}

/** 启动时调用：模组 → 数值调整 */
export function applyAllContent() {
  applyMods(loadMod());
  refreshTuneBase();
  applyTuning(loadTune());
}
