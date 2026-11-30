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
}

export const TOWER_FLOORS = 60;
export const ZONE_SIZE = 10;

export const TOWER_ZONES: TowerZone[] = [
  { name: '荒原外环', race: 'beast', gear: ['edge', 'eye'], boss: '獠牙守卫', desc: '塔脚下的荒原，野兽在石缝里筑巢。' },
  { name: '熔岩回廊', race: 'dragon', gear: ['ember', 'might'], boss: '熔心巨龙', desc: '墙里流着岩浆，龙在走廊尽头打盹。' },
  { name: '毒沼地宫', race: 'plant', gear: ['venom', 'mend'], boss: '腐根之母', desc: '地宫被藤蔓占领，空气里全是孢子。' },
  { name: '齿轮工坊', race: 'mech', gear: ['aegis', 'swift'], boss: '永动铸造机', desc: '无人看管的工坊，机器还在一刻不停地造东西。' },
  { name: '幽魂书库', race: 'spirit', gear: ['gale', 'eye'], boss: '无面司书', desc: '书架高到看不见顶，翻书声从四面八方传来。' },
  { name: '灯塔之巅', gear: ['might', 'heart'], boss: '熄灯者', desc: '塔顶的灯熄灭了很久。有什么东西在黑暗里等你。' },
];

/** 第 floor 层（从 1 开始）所在的区（0~5，60 层以上按最后一区算） */
export const zoneOf = (floor: number) => TOWER_ZONES[Math.min(TOWER_ZONES.length - 1, Math.floor((floor - 1) / ZONE_SIZE))];
export const zoneIndex = (floor: number) => Math.min(TOWER_ZONES.length - 1, Math.floor((floor - 1) / ZONE_SIZE));
/** 区首领层（10、20……60） */
export const isZoneBoss = (floor: number) => floor % ZONE_SIZE === 0;
