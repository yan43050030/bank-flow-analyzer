# 角色配音设定（CosyVoice2）：参考音色（决定嗓音）+ 语气指令（决定情绪和说法）；参考音色目录可用 COSY_REF 指定
import os
R = os.environ.get('COSY_REF', '/root/tts/ref') + '/'
CAST = {
    'hero_keeper':       (R + 'zh-CN-YunxiNeural.wav',   '用坚定、温暖、给人希望的年轻男声说'),
    'hero_tamer':        (R + 'zh-CN-XiaoyiNeural.wav',  '用豪爽、热情、野性十足的语气说'),
    'hero_alchemist':    (R + 'zh-CN-YunjianNeural.wav', '用阴险狡黠、带着坏笑的语气慢慢说'),
    'hero_dragonborn':   (R + 'en-US-AndrewMultilingualNeural.wav', '用霸气、激昂、充满力量的语气大声说'),
    'hero_chronomancer': (R + 'zh-CN-XiaoxiaoNeural.wav', '用冷静、从容、神秘的语气说'),
    'hero_machinist':    (R + 'en-US-BrianMultilingualNeural.wav', '用自信、干脆利落、带点得意的语气说'),
    'narrator':          (R + 'zh-CN-YunyangNeural.wav', '用沉稳、舒缓、像讲古老传说一样的语气说'),
    'wolf_king':         (R + 'fr-FR-RemyMultilingualNeural.wav', '用凶狠、低沉、像野兽咆哮一样的语气说'),
    'flame_mother':      (R + 'en-US-AvaMultilingualNeural.wav', '用威严、愤怒、居高临下的语气说'),
    'governor':          (R + 'ko-KR-HyunsuMultilingualNeural.wav', '用傲慢、冷漠、像机器一样一字一顿地说'),
    'rot_queen':         (R + 'fr-FR-VivienneMultilingualNeural.wav', '用阴森、诡异、轻声细语的语气慢慢说'),
    'extinguisher':      (R + 'zh-CN-YunjianNeural.wav', '用冰冷、低沉、充满压迫感的语气缓慢地说'),
    'sun_bear':          (R + 'fr-FR-RemyMultilingualNeural.wav', '用疲惫、暴躁、低沉沙哑、像困极了的巨熊一样的语气说'),
    'tide_singer':       (R + 'fr-FR-VivienneMultilingualNeural.wav', '用空灵、温柔、像在海上唱歌一样的语气轻轻说'),
    'corona_dragon':     (R + 'en-US-AndrewMultilingualNeural.wav', '用古老、威严、缓慢而骄傲的语气说'),
    'mirror_smith':      (R + 'ko-KR-HyunsuMultilingualNeural.wav', '用平板、精确、像机器播报一样一字一顿地说'),
    'lamp_elder':        (R + 'zh-CN-YunyangNeural.wav', '用苍老、慈祥又带着恐惧和执念的老人语气慢慢说'),
    'npc_old':           (R + 'zh-CN-YunyangNeural.wav', '用苍老、慈祥、有点疲惫的老人语气慢慢说'),
    'npc_young':         (R + 'zh-CN-XiaoyiNeural.wav', '用天真、活泼、好奇的语气说'),
}
# 战斗台词的情绪补充
KIND = {'start': '，充满斗志', 'win': '，带着胜利的喜悦', 'lose': '，带着不甘和失落', 'skill': '，大声喊出来'}

def instruct(speaker, kind=None):
    ref, ins = CAST.get(speaker, CAST['narrator'])
    return ref, ins + (KIND.get(kind, '') if kind else '') + '<|endofprompt|>'
