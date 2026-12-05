// 老测试按"不加护体、不封顶"的原始数值写；v2.5 的护体 / 单下封顶在 tests/v25.test.ts 里单独测
import { CONFIG } from '../src/core/config';
CONFIG.cushionK = 0;
CONFIG.hitCapPct = 100;
