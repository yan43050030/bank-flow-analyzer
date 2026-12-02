// 高塔远征：60 层分 6 个区，每 10 层一个区首领和营地
import type { Race } from '../core/types';
import type { GearBaseId } from '../core/gear';

export interface TowerZone {
  name: string;
  /** 本区敌人偏向的种族 */
  race?: Race;
  /** 本区更常掉的器物 */
  gear: GearBaseId[];
  boss: string;
  desc: string;
  /** 本区所有敌人都带的技能（区规则），让每 10 层打法不一样 */
  rule?: import('./bossTraits').TraitId;
  /** 本区敌人开战时给你的剧毒层数（毒沼） */
  miasma?: number;
}

export const TOWER_FLOORS = 60;
export const ZONE_SIZE = 10;

export const TOWER_ZONES: TowerZone[] = [
  { name: '荒原外环', race: 'beast', gear: ['edge', 'eye'], boss: '獠牙守卫', desc: '塔脚下的荒原，野兽在石缝里筑巢。没有特殊规则，适合熟悉器物和营地。' },
  { name: '熔岩回廊', race: 'dragon', gear: ['ember', 'might'], boss: '熔心巨龙', rule: 'emberHide', desc: '墙里流着岩浆，龙在走廊尽头打盹。这里的敌人不怕火（燃烧伤害减半）。' },
  { name: '毒沼地宫', race: 'plant', gear: ['venom', 'mend'], boss: '腐根之母', miasma: 4, desc: '地宫被藤蔓占领，空气里全是孢子。每场战斗开始时你中 4 层剧毒，带点治疗会好过很多。' },
  { name: '齿轮工坊', race: 'mech', gear: ['aegis', 'swift'], boss: '永动铸造机', rule: 'ironHide', desc: '无人看管的工坊，机器还在一刻不停地造东西。这里的敌人披着铁甲（直接攻击伤害 -20%），剧毒和燃烧更好用。' },
  { name: '幽魂书库', race: 'spirit', gear: ['gale', 'eye'], boss: '无面司书', rule: 'frostAura', desc: '书架高到看不见顶，翻书声从四面八方传来。这里的敌人会定时冻住你的伙伴，大型伙伴更抗冻。' },
  { name: '灯塔之巅', gear: ['might', 'heart'], boss: '熄灯者', rule: 'enrage', desc: '塔顶的灯熄灭了很久。有什么东西在黑暗里等你。这里的敌人半血后会狂怒（效果 +40%），要么一口气打穿，要么先叠够护甲。' },
];

/** 第 floor 层（从 1 开始）所在的区（0~5，60 层以上按最后一区算） */
export const zoneOf = (floor: number) => TOWER_ZONES[Math.min(TOWER_ZONES.length - 1, Math.floor((floor - 1) / ZONE_SIZE))];
export const zoneIndex = (floor: number) => Math.min(TOWER_ZONES.length - 1, Math.floor((floor - 1) / ZONE_SIZE));
/** 区首领层（10、20……60） */
export const isZoneBoss = (floor: number) => floor % ZONE_SIZE === 0;
