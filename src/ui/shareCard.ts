// 战报分享图：把一场战斗的结果画成一张竖图（胜负、MVP 立绘、伤害曲线、伙伴伤害排行），
// 能用系统分享就直接分享，不能就弹出图片让玩家长按保存 / 下载。
export interface ShareRow { name: string; img?: string; icon?: string; dmg: number; sup: number; act: number }
export interface ShareData {
  won: boolean;
  draw?: boolean;
  title: string;
  time: number;
  me: { name: string; hp: number; maxHp: number; img?: string };
  foe: { name: string; hp: number; maxHp: number; img?: string };
  mvp?: ShareRow & { full?: string };
  rows: ShareRow[];
  curve: { me: [number, number][]; foe: [number, number][]; T: number };
  version: string;
}

const W = 720, H = 1180;
const GOLD = '#f3d58a', CREAM = '#efe2c6', MUTED = '#a99878', ME = '#f0b84a', FOE = '#e0504a';

function loadImg(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
    setTimeout(() => res(null), 4000);
  });
}

function cover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / im.width, h / im.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2 * 0.6, sw, sh, x, y, w, h);
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const fmt = (n: number) => (n >= 10000 ? (n / 10000).toFixed(1) + '万' : String(Math.round(n)));
const FONT = '"Noto Serif SC", "Songti SC", "SimSun", serif';
const SANS = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';

export async function drawBattleCard(d: ShareData): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  // 底色 + 暗角
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, d.won ? '#2a1d10' : '#1c1218');
  bg.addColorStop(1, '#0d0a10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // 金色边框
  ctx.strokeStyle = 'rgba(243,213,138,.55)'; ctx.lineWidth = 3;
  rr(ctx, 14, 14, W - 28, H - 28, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(243,213,138,.2)'; ctx.lineWidth = 1;
  rr(ctx, 24, 24, W - 48, H - 48, 14); ctx.stroke();

  // MVP 立绘（胜利时做大背景）
  const [mvpIm, meIm, foeIm, ...rowIms] = await Promise.all([loadImg(d.mvp?.full ?? d.mvp?.img), loadImg(d.me.img), loadImg(d.foe.img), ...d.rows.map((r) => loadImg(r.img))]);
  if (mvpIm && d.won) {
    ctx.save();
    rr(ctx, 40, 150, W - 80, 380, 16); ctx.clip();
    cover(ctx, mvpIm, 40, 150, W - 80, 380);
    const fade = ctx.createLinearGradient(0, 330, 0, 530);
    fade.addColorStop(0, 'rgba(13,10,16,0)'); fade.addColorStop(1, 'rgba(13,10,16,.95)');
    ctx.fillStyle = fade; ctx.fillRect(40, 150, W - 80, 380);
    ctx.restore();
  }

  // 标题
  ctx.textAlign = 'center';
  ctx.fillStyle = MUTED; ctx.font = `22px ${SANS}`;
  ctx.fillText(d.title, W / 2, 62);
  ctx.font = `bold 76px ${FONT}`;
  const tg = ctx.createLinearGradient(0, 70, 0, 140);
  tg.addColorStop(0, d.won ? '#fff1b8' : '#f2c2c2'); tg.addColorStop(1, d.won ? '#e0a63a' : '#b04848');
  ctx.fillStyle = tg;
  ctx.shadowColor = d.won ? 'rgba(255,200,80,.6)' : 'rgba(200,60,60,.5)'; ctx.shadowBlur = 24;
  ctx.fillText(d.won ? '胜 利' : d.draw ? '平 局' : '失 败', W / 2, 136);
  ctx.shadowBlur = 0;

  let y = 160;
  if (d.mvp && d.won) {
    y = 440;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1b130a'; rr(ctx, 64, y, 92, 34, 8); ctx.fillStyle = GOLD; ctx.fill();
    ctx.fillStyle = '#2a1a06'; ctx.font = `bold 22px ${SANS}`; ctx.fillText('MVP', 82, y + 25);
    ctx.fillStyle = '#fff6dc'; ctx.font = `bold 40px ${FONT}`; ctx.fillText(d.mvp.name, 170, y + 30);
    ctx.fillStyle = CREAM; ctx.font = `22px ${SANS}`;
    ctx.fillText(`伤害 ${fmt(d.mvp.dmg)}${d.mvp.sup >= 1 ? ` · 治疗/护甲 ${fmt(d.mvp.sup)}` : ''} · 出手 ${d.mvp.act} 次`, 66, y + 72);
    y += 100;
  }

  // 双方
  const side = (x: number, s: ShareData['me'], im: HTMLImageElement | null, color: string) => {
    ctx.save();
    ctx.beginPath(); ctx.arc(x + 40, y + 40, 38, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = '#241a14'; ctx.fill();
    if (im) { ctx.clip(); cover(ctx, im, x + 2, y + 2, 76, 76); }
    ctx.restore();
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 40, y + 40, 38, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = CREAM; ctx.font = `bold 24px ${SANS}`;
    ctx.fillText(s.name.slice(0, 8), x + 92, y + 30);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(ctx, x + 92, y + 44, 170, 12, 6); ctx.fill();
    ctx.fillStyle = color; rr(ctx, x + 92, y + 44, Math.max(0, 170 * Math.max(0, s.hp) / s.maxHp), 12, 6); ctx.fill();
    ctx.fillStyle = MUTED; ctx.font = `18px ${SANS}`; ctx.fillText(`${Math.max(0, s.hp)} / ${s.maxHp}`, x + 92, y + 78);
  };
  side(48, d.me, meIm, ME);
  side(380, d.foe, foeIm, FOE);
  ctx.textAlign = 'center'; ctx.fillStyle = GOLD; ctx.font = `bold 26px ${FONT}`; ctx.fillText('VS', W / 2 + 6, y + 48);
  y += 110;

  // 伤害曲线
  const cx = 60, cw = W - 120, ch = 150;
  ctx.textAlign = 'left'; ctx.fillStyle = CREAM; ctx.font = `bold 22px ${SANS}`; ctx.fillText(`伤害曲线 · 用时 ${d.time.toFixed(1)} 秒`, cx, y + 4);
  y += 18;
  ctx.fillStyle = 'rgba(255,255,255,.04)'; rr(ctx, cx, y, cw, ch, 10); ctx.fill();
  const top = Math.max(1, ...d.curve.me.map((p) => p[1]), ...d.curve.foe.map((p) => p[1])) * 1.08;
  const line = (pts: [number, number][], color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
    pts.forEach(([t, v], i) => {
      const px = cx + (t / d.curve.T) * cw, py = y + ch - (v / top) * ch;
      if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };
  // 阶梯线
  const step = (pts: [number, number][]) => { const out: [number, number][] = []; let pv = 0; for (const [t, v] of pts) { out.push([t, pv], [t, v]); pv = v; } return out; };
  line(step(d.curve.foe), FOE);
  line(step(d.curve.me), ME);
  const sumMe = d.curve.me[d.curve.me.length - 1]?.[1] ?? 0, sumFoe = d.curve.foe[d.curve.foe.length - 1]?.[1] ?? 0;
  ctx.font = `18px ${SANS}`;
  ctx.fillStyle = ME; ctx.fillText(`● 我方 ${fmt(sumMe)}`, cx + 10, y + 26);
  ctx.fillStyle = FOE; ctx.fillText(`● 敌方 ${fmt(sumFoe)}`, cx + 170, y + 26);
  y += ch + 40;

  // 伙伴伤害排行
  ctx.fillStyle = CREAM; ctx.font = `bold 22px ${SANS}`; ctx.fillText('我方伙伴', cx, y);
  y += 16;
  const maxV = Math.max(1, ...d.rows.map((r) => r.dmg + r.sup));
  d.rows.slice(0, 6).forEach((r, i) => {
    const ry = y + i * 50;
    const im = rowIms[i];
    ctx.save(); rr(ctx, cx, ry, 40, 40, 8); ctx.clip();
    ctx.fillStyle = '#2a2018'; ctx.fillRect(cx, ry, 40, 40);
    if (im) cover(ctx, im, cx, ry, 40, 40);
    ctx.restore();
    ctx.fillStyle = CREAM; ctx.font = `20px ${SANS}`; ctx.textAlign = 'left';
    ctx.fillText(r.name.slice(0, 6), cx + 52, ry + 27);
    const bx = cx + 190, bw = cw - 300;
    ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, bx, ry + 12, bw, 16, 8); ctx.fill();
    ctx.fillStyle = ME; rr(ctx, bx, ry + 12, Math.max(4, (bw * r.dmg) / maxV), 16, 8); ctx.fill();
    if (r.sup >= 1) { ctx.fillStyle = '#6cc7a0'; rr(ctx, bx + (bw * r.dmg) / maxV, ry + 12, Math.max(3, (bw * r.sup) / maxV), 16, 8); ctx.fill(); }
    ctx.textAlign = 'right'; ctx.fillStyle = CREAM; ctx.font = `bold 20px ${SANS}`;
    ctx.fillText(fmt(r.dmg + r.sup), cx + cw, ry + 27);
  });
  // 页脚
  ctx.textAlign = 'center'; ctx.fillStyle = GOLD; ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('荒灯棋匣', W / 2, H - 62);
  ctx.fillStyle = MUTED; ctx.font = `16px ${SANS}`;
  ctx.fillText(`点亮荒原的灯 · 格子编队 · 自动对决   v${d.version}`, W / 2, H - 36);
  return cv;
}

/** 能用系统分享就分享图片，否则弹出图片让玩家长按保存或下载 */
export async function shareCanvas(cv: HTMLCanvasElement, name: string, host: HTMLElement) {
  const blob: Blob | null = await new Promise((res) => cv.toBlob(res, 'image/png'));
  if (blob) {
    const file = new File([blob], name, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try { await nav.share({ files: [file], title: '荒灯棋匣 · 战报' }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
  }
  const url = cv.toDataURL('image/png');
  const ov = document.createElement('div');
  ov.className = 'share-ov';
  ov.innerHTML = `<div class="share-box"><img src="${url}" alt="战报图"><p>长按图片保存或发给朋友</p><div class="share-btns"><a class="btn" href="${url}" download="${name}">下载图片</a><button class="btn pri" data-close>关闭</button></div></div>`;
  ov.addEventListener('click', (e) => { const t = e.target as HTMLElement; if (t === ov || t.closest('[data-close]')) ov.remove(); });
  host.appendChild(ov);
}
