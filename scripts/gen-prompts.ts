// 生成 AI 画图提示词：npx vite-node scripts/gen-prompts.ts > docs/art-prompts.md
// 只列还缺的图：npx vite-node scripts/gen-prompts.ts --missing > docs/art-prompts-missing.md
import fs from 'node:fs';
import { CHAPTERS } from '../src/data/story';
import { PARTNERS, RACE_INFO } from '../src/data/partners';
import { HEROES, RELICS } from '../src/data/relics';
import { ARENA_FOES, WILD_FOES } from '../src/core/enemy';
import { EVENTS } from '../src/data/events';
import { ENCHANTS, NODE_INFO } from '../src/core/run';

const STYLE = '暗黑童话风格手绘卡通插画，粗犷的深色描边，色彩鲜艳饱和，夸张可爱又带点诡异的造型，厚涂上色，戏剧性的暖色与冷色对比光影，细节丰富，游戏美术高品质，无文字无水印';
const PORTRAIT = (scene: string) => `头像特写构图，角色头部和上半身占满画面，正面略侧，背景是${scene}，背景适度虚化突出角色，正方形 1:1`;
const FULL = (scene: string) => `全身立绘，完整展示从头到脚的姿态，动感的战斗姿势，角色居中站在场景中，背景是${scene}，完整的场景插画，景深虚化，前景有少量魔法粒子，竖版 3:4`;
const RACE_SCENE: Record<string, string> = {
  beast: '月光下的幽深森林，巨大的树根、发光的蘑菇和萤火虫',
  dragon: '熔岩流淌的火山洞穴，堆满金币的龙巢，空气中飘着火星',
  mech: '蒸汽弥漫的地下机械工坊，齿轮、管道、闪烁的电弧和黄铜仪表',
  plant: '晨雾中的魔法花园，巨大的花朵、藤蔓拱门和闪光的露珠',
  spirit: '星空下的远古遗迹，漂浮的符文石、紫青色的魔法光柱',
  neutral: '热闹的旅行商队营地，篝火、货箱、挂着彩色灯笼的帐篷',
};
const HERO_SCENE = '夜色中的古老高塔顶端，远处是一轮巨大的圆月和山谷';
const FOE_SCENE = '昏暗的月夜荒野，远处有火把和石砌竞技场';
const RACE_LOOK: Record<string, string> = {
  beast: '野性的森林生物，毛发与甲壳质感，琥珀橙与苔绿色调',
  dragon: '鳞片、龙角与翅膀，熔岩赤红、金色与翡翠绿色调，威风凛凛',
  mech: '蒸汽朋克机械造物，黄铜齿轮、铆钉、蒸汽管道与蓝色电光',
  plant: '会动的植物精怪，藤蔓叶片与花瓣，翠绿与粉色调，带晨露微光',
  spirit: '神秘的魔法生灵，紫色与青色魔光，飘逸的符文与粒子',
  neutral: '不属于任何种族的奇妙生物，金色与棕色调，带点市井气和狡黠',
};
const HERO_DESC: Record<string, string> = {
  keeper: '身披深蓝斗篷的守灯人，手提一盏燃着金色火焰的古旧提灯，坚毅的眼神',
  tamer: '野性的驯兽人少女，肩披狼皮，手握骨制回旋镖，身边跟着一只小狼',
  alchemist: '神秘的炼毒师，戴着鸟嘴面具，腰间挂满药瓶，手持冒绿色毒气的烧瓶',
  machinist: '戴护目镜的机关师，一只机械义肢手臂握着大扳手，身边飘着小齿轮',
  dragonborn: '龙裔战士，头戴带弯曲龙角的金属头盔，脸颊有赤红龙鳞纹路，身披熔岩色鳞甲，手中托着一团跳动的龙焰',
  chronomancer: '时序法师，银白长发，身穿缀满星点的深蓝长袍，胸前悬着一枚巨大的黄铜怀表，身边漂浮着发光的沙漏与时钟齿轮',
};
const o: string[] = [];
o.push('# 荒灯棋匣 · AI 画图提示词\n');
o.push('用豆包、即梦、通义万相等免费 AI 画图工具生成，把整段提示词复制进去即可。');
o.push('生成好的图片发给我，**文件名用括号里的名字**（例如 `spark_beetle.png`、`spark_beetle_full.png`），我会裁切压缩后放进游戏。没有图片的角色会继续显示图标，所以可以分批给。\n');
o.push('## 建议做法\n');
o.push('1. 先只画 3～4 张（例如火花甲虫、赤鳞幼龙、自爆蜘蛛的头像和全身，再加一张战斗背景），放进游戏看效果，满意了再批量画。');
o.push('2. 同一种族尽量在同一个对话里连续生成，风格更统一。');
o.push('3. 每个伙伴两张图：**头像**（格子和卡片上用）和**全身立绘**（点开详情页用），都带场景背景，同一种族用同一类场景。');
o.push('4. 已经画好的纯色背景图也能用，不必重画；想统一风格的话再按新提示词补画。\n');
o.push('## 统一风格（已包含在每条提示词里）\n');
o.push('```\n' + STYLE + '\n```\n');
o.push('## 背景图（竖版 9:16）\n');
const BG: [string, string, string][] = [
  ['bg_title', '标题画面', '夜空下的奇幻山谷，一轮巨大的圆月，远处山顶有一座亮着灯的古老高塔，近处是发光的蘑菇和萤火虫，童话般华丽梦幻'],
  ['bg_map', '地图 / 旅途', '月光下蜿蜒穿过魔法森林的小路，路边有发光的路灯、指路牌和古树，远处隐约可见城堡，色彩丰富温暖'],
  ['bg_shop', '商人', '旅行商人的篷车营地，篝火旁摆满奇珍异宝、药瓶和笼子，挂着彩色灯笼，温暖热闹'],
  ['bg_event', '奇遇 / 训练场', '神秘的林间空地，古老石碑上刻着发光符文，四周雾气缭绕，萤火飞舞'],
  ['bg_battle', '战斗', '月夜下的古老竞技场，石砌看台，火把燃烧，上方是星空和圆月，地面有魔法阵光芒，气势恢宏，画面中部留空给战斗'],
];
for (const [id, name, d] of BG) o.push(`- **${name}**（\`${id}\`）：${STYLE}，奇幻场景背景画，${d}，无人物，竖版 9:16`);
o.push('\n## 主角\n');
for (const h of HEROES) {
  o.push(`### ${h.name}`);
  o.push(`- 头像（\`hero_${h.id}\`）：${STYLE}，${HERO_DESC[h.id]}，${PORTRAIT(HERO_SCENE)}`);
  o.push(`- 全身（\`hero_${h.id}_full\`）：${STYLE}，${HERO_DESC[h.id]}，${FULL(HERO_SCENE)}\n`);
}
for (const race of Object.keys(RACE_INFO)) {
  o.push(`\n## ${RACE_INFO[race as keyof typeof RACE_INFO].name}\n`);
  for (const p of PARTNERS.filter((x) => x.race === race)) {
    const size = p.size === 'l' ? '体型庞大，气势磅礴' : p.size === 'm' ? '中等体型' : '小巧灵动';
    const who = `${RACE_LOOK[race]}，角色「${p.name}」：${p.flavor ?? ''}${size}`;
    o.push(`### ${p.name}`);
    o.push(`- 头像（\`${p.id}\`）：${STYLE}，${who}，${PORTRAIT(RACE_SCENE[race])}`);
    o.push(`- 全身（\`${p.id}_full\`）：${STYLE}，${who}，${FULL(RACE_SCENE[race])}\n`);
  }
}
o.push('\n## 秘宝（物品图，正方形 1:1）\n');
for (const r of RELICS) o.push(`- **${r.name}**（\`relic_${r.id}\`）：${STYLE}，一件魔法道具「${r.name}」（${r.desc}），物品特写，悬浮并散发微光，纯色深紫背景，正方形 1:1`);

const ICON = '游戏道具图标，物品特写居中，悬浮并散发微光，纯色深紫背景，正方形 1:1';
o.push('\n## 敌人头像（战斗时顶部显示，正方形 1:1）\n');
o.push('### 擂台对手\n');
for (const f of ARENA_FOES) o.push(`- **${f.name}**（\`enemy_${f.id}\`）：${STYLE}，${f.desc}，${PORTRAIT(FOE_SCENE)}`);
o.push('\n### 野外魔物\n');
for (const f of WILD_FOES) o.push(`- **${f.name}**（\`enemy_${f.id}\`）：${STYLE}，${f.desc}，${PORTRAIT(FOE_SCENE)}`);

const ENCH_LOOK: Record<string, string> = {
  poison: '一瓶冒着绿色毒泡的符文药剂', burn: '燃烧着橙红火焰的符文宝石', heal: '散发翠绿光芒的生命之叶符文',
  shield: '蓝色发光的盾形符文石', haste: '缠绕着金色疾风的羽毛符文', slow: '紫色黏稠漩涡的符文石', freeze: '冰晶包裹的寒霜符文',
};
o.push('\n## 附魔与道具（商店里出售，正方形 1:1）\n');
for (const [k, e] of Object.entries(ENCHANTS)) o.push(`- **${e.name}**（\`enchant_${k}\`）：${STYLE}，${ENCH_LOOK[k]}，${ICON}`);
o.push(`- **修行手册**（\`item_exp\`）：${STYLE}，一本翻开的发光魔法书，书页飘出金色光点，${ICON}`);

const NODE_LOOK: Record<string, string> = {
  wild: '交叉的两把剑插在草丛里，旁边有怪物爪印', elite: '燃烧着紫火的恶魔骷髅头', shop: '挂着彩色灯笼的旅行商人小篷车',
  event: '漂浮的发光问号与古老卷轴', training: '木头训练假人和插着的练习剑', treasure: '打开的宝箱，金币和宝石溢出发光',
  arena: '金色奖杯立在圆形石台上，周围火把燃烧',
  enchanter: '冒着彩色魔法烟雾的大坩埚，旁边堆着符文石', boss: '戴王冠的骷髅头悬在燃烧的黑色火焰上',
};
o.push('\n## 地图节点图标（选路线的拱门卡片里显示，正方形 1:1）\n');
for (const [k, n] of Object.entries(NODE_INFO)) o.push(`- **${n.name}**（\`node_${k}\`）：${STYLE}，${NODE_LOOK[k]}，小场景图标，透明感纯色深紫背景，正方形 1:1`);

o.push('\n## 奇遇插画（奇遇页面顶部横幅，横版 16:9）\n');
for (const e of EVENTS) o.push(`- **${e.title}**（\`event_${e.id}\`）：${STYLE}，奇幻场景插画：${e.text.replace(/[“”]/g, '')}，无文字，横版 16:9`);

o.push('\n## 故事模式\n');
o.push('### 章节首领（头像 1:1 + 全身 3:4）\n');
for (const ch of CHAPTERS) {
  const b = ch.boss;
  o.push(`- **${b.name}**（\`boss_${b.id}\`）：${STYLE}，第 ${CHAPTERS.indexOf(ch) + 1} 章首领「${b.name}」：${b.desc}，${PORTRAIT(ch.scene)}`);
  o.push(`- **${b.name} 全身**（\`boss_${b.id}_full\`）：${STYLE}，第 ${CHAPTERS.indexOf(ch) + 1} 章首领「${b.name}」：${b.desc}，气势压迫，${FULL(ch.scene)}`);
}
o.push('\n### 章节背景（地图和剧情页用，竖版 9:16）\n');
for (const ch of CHAPTERS) o.push(`- **第 ${CHAPTERS.indexOf(ch) + 1} 章 ${ch.name}**（\`${ch.bg}\`）：${STYLE}，奇幻场景背景画，${ch.scene}，月夜氛围，画面下半部分较暗留给棋盘，无人物，竖版 9:16`);
o.push('\n### 新道具\n');
o.push(`- **生命药剂**（\`item_potion\`）：${STYLE}，一瓶心形玻璃瓶装的鲜红药水，瓶口冒着金色光点，${ICON}`);
o.push(`- **神秘附魔**（\`item_mystery\`）：${STYLE}，一个被紫色迷雾和问号符文环绕的水晶骰子，${ICON}`);

o.push('\n## 界面素材\n');
o.push(`- **游戏标题 Logo**（\`ui_logo\`）：游戏标题艺术字“荒灯棋匣”，暗黑童话风格，金色与琥珀色金属质感文字，字体粗犷带手绘感，文字上方挂着一盏发光的小提灯，透明背景，横版 3:2（这张需要文字，可多生成几次挑字写对的）`);
o.push(`- **阵型底板**（\`ui_board\`）：${STYLE}，俯视的深红棕色木质棋盘底板纹理，带磨损和铁钉装饰，均匀平铺无主体，横版 5:3`);
o.push(`- **仓库背包底板**（\`ui_bench\`）：${STYLE}，打开的皮革背包内衬纹理，棕色皮革与缝线，均匀平铺无主体，横版 5:3`);
o.push(`- **安卓应用图标**（\`app_icon\`，以后打包 APK 时用）：${STYLE}，一盏燃着金色火焰的古旧提灯放在打开的木质棋匣上，圆角方形图标构图，主体饱满居中，正方形 1:1`);
o.push('\n## 不需要画的\n');
o.push('- **战斗特效**（毒液、火球、冰晶、暴击等）和**音效**：游戏里实时生成，不需要图片。');
o.push('- **按钮、边框、星级、血条**：用代码绘制，换图收益不大，先不画。');
let lines = o;
if (process.argv.includes('--missing')) {
  const have = new Set(['public/art', 'art-inbox'].filter((d) => fs.existsSync(d)).flatMap((d) => fs.readdirSync(d)).map((f) => f.replace(/\.[^.]+$/, '')));
  // 去掉已有图的条目，再去掉空掉的小节
  lines = o.filter((l) => {
    const ids = [...l.matchAll(/（`([a-z0-9_]+)`/g)].map((m) => m[1]);
    return !ids.length || ids.some((id) => !have.has(id) && id !== 'app_icon');
  });
  // 去掉下面没有任何条目的标题（直到同级或更高级标题为止）
  const level = (l: string) => (/^\s*(#{1,3}) /.exec(l)?.[1].length ?? 0);
  const out = lines.filter((l, idx) => {
    const L = level(l);
    if (L < 2 || /不需要画|统一风格|建议做法/.test(l)) return true;
    for (let k = idx + 1; k < lines.length; k++) {
      const lk = level(lines[k]);
      if (lk && lk <= L) return false;
      if (/（`/.test(lines[k])) return true;
    }
    return false;
  });
  lines = out;
  lines[0] = '# 荒灯棋匣 · 还缺的图（v0.6）';
}
console.log(lines.join('\n'));
