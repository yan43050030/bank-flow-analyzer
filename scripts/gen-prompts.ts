// 生成 AI 画图提示词：npx vite-node scripts/gen-prompts.ts > docs/art-prompts.md
import { PARTNERS, RACE_INFO } from '../src/data/partners';
import { HEROES, RELICS } from '../src/data/relics';

const STYLE = '暗黑童话风格手绘卡通插画，粗犷的深色描边，色彩鲜艳饱和，夸张可爱又带点诡异的造型，厚涂上色，戏剧性的暖色与冷色对比光影，细节丰富，游戏美术高品质，无文字无水印';
const PORTRAIT = '头像特写构图，角色头部和上半身占满画面，正面略侧，纯色深紫背景，正方形 1:1';
const FULL = '全身立绘，完整展示从头到脚的姿态，动感的战斗姿势，角色居中，周围有少量魔法粒子，纯色深紫背景便于抠图，竖版 3:4';
const RACE_LOOK: Record<string, string> = {
  beast: '野性的森林生物，毛发与甲壳质感，琥珀橙与苔绿色调',
  dragon: '鳞片、龙角与翅膀，熔岩赤红、金色与翡翠绿色调，威风凛凛',
  mech: '蒸汽朋克机械造物，黄铜齿轮、铆钉、蒸汽管道与蓝色电光',
  plant: '会动的植物精怪，藤蔓叶片与花瓣，翠绿与粉色调，带晨露微光',
  spirit: '神秘的魔法生灵，紫色与青色魔光，飘逸的符文与粒子',
};
const HERO_DESC: Record<string, string> = {
  keeper: '身披深蓝斗篷的守灯人，手提一盏燃着金色火焰的古旧提灯，坚毅的眼神',
  tamer: '野性的驯兽人少女，肩披狼皮，手握骨制回旋镖，身边跟着一只小狼',
  alchemist: '神秘的炼毒师，戴着鸟嘴面具，腰间挂满药瓶，手持冒绿色毒气的烧瓶',
  machinist: '戴护目镜的机关师，一只机械义肢手臂握着大扳手，身边飘着小齿轮',
};
const o: string[] = [];
o.push('# 荒灯棋匣 · AI 画图提示词\n');
o.push('用豆包、即梦、通义万相等免费 AI 画图工具生成，把整段提示词复制进去即可。');
o.push('生成好的图片发给我，**文件名用括号里的名字**（例如 `spark_beetle.png`、`spark_beetle_full.png`），我会裁切压缩后放进游戏。没有图片的角色会继续显示图标，所以可以分批给。\n');
o.push('## 建议做法\n');
o.push('1. 先只画 3～4 张（例如火花甲虫、赤鳞幼龙、自爆蜘蛛的头像和全身，再加一张战斗背景），放进游戏看效果，满意了再批量画。');
o.push('2. 同一种族尽量在同一个对话里连续生成，风格更统一。');
o.push('3. 每个伙伴两张图：**头像**（格子和卡片上用）和**全身立绘**（点开详情页用）。\n');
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
  o.push(`- 头像（\`hero_${h.id}\`）：${STYLE}，${HERO_DESC[h.id]}，${PORTRAIT}`);
  o.push(`- 全身（\`hero_${h.id}_full\`）：${STYLE}，${HERO_DESC[h.id]}，${FULL}\n`);
}
for (const race of Object.keys(RACE_INFO)) {
  o.push(`\n## ${RACE_INFO[race as keyof typeof RACE_INFO].name}\n`);
  for (const p of PARTNERS.filter((x) => x.race === race)) {
    const size = p.size === 'l' ? '体型庞大，气势磅礴' : p.size === 'm' ? '中等体型' : '小巧灵动';
    const who = `${RACE_LOOK[race]}，角色「${p.name}」：${p.flavor ?? ''}${size}`;
    o.push(`### ${p.name}`);
    o.push(`- 头像（\`${p.id}\`）：${STYLE}，${who}，${PORTRAIT}`);
    o.push(`- 全身（\`${p.id}_full\`）：${STYLE}，${who}，${FULL}\n`);
  }
}
o.push('\n## 秘宝（物品图，正方形 1:1）\n');
for (const r of RELICS) o.push(`- **${r.name}**（\`relic_${r.id}\`）：${STYLE}，一件魔法道具「${r.name}」（${r.desc}），物品特写，悬浮并散发微光，纯色深紫背景，正方形 1:1`);
console.log(o.join('\n'));
