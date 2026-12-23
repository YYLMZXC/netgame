// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹跳一跳渲染与输入层：蓄力、跳跃距离、落点判定都在 C# (JumpJumpGame)，
// 这里画横版平台与方块小人，补一段跳跃弧线动画，并把按住/松开转成 charge/release。

const GROUND_Y = 400;     // 平台顶面 y
const PLAYER = 26;        // 方块边长
const FIELD_W = 400;
const FIELD_H = 520;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    visited: [],        // 历史平台中心 x
    lastCurrentX: null,
    lastStatus: 'Ready',
    anim: null          // {t,dur,fromX,toX,fall}
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.visited = [];
    view.lastCurrentX = null;
    view.anim = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
        view.canvas.removeEventListener('pointerup', onPointerUp);
        view.canvas.removeEventListener('pointerleave', onPointerUp);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('jumpjump.best');
}

export function saveBest(best) {
    saveNumber('jumpjump.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'land':
            playTone({ from: 500, to: 800, duration: 0.1, volume: 0.04 });
            break;
        case 'miss':
            playTone({ from: 300, to: 80, duration: 0.3, volume: 0.05 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
            break;
        default:
            break;
    }
}

function loop(timestamp) {
    if (view.disposed) return;
    if (!view.dotNet) { requestAnimationFrame(loop); return; }
    view.dotNet
        .invokeMethodAsync('OnFrame', timestamp)
        .then(f => render(f, timestamp))
        .catch(() => {})
        .finally(() => { if (!view.disposed) requestAnimationFrame(loop); });
}

function resize() {
    if (!view.canvas) return;
    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);
}

function render(frame, timestamp) {
    // 状态变化检测：落点成功 / 跳空失败
    if (view.lastCurrentX !== null && frame.currentX !== view.lastCurrentX && frame.status === 'Playing') {
        view.visited.push(view.lastCurrentX);
        if (view.visited.length > 12) view.visited.shift();
        startAnim(view.lastCurrentX, frame.currentX, false);
    } else if (view.lastStatus === 'Playing' && frame.status === 'Over' && !frame.lastLanded) {
        startAnim(view.lastCurrentX, view.lastCurrentX + frame.lastJumpDistance, true);
    }
    view.lastCurrentX = frame.currentX;
    view.lastStatus = frame.status;

    if (view.anim) {
        view.anim.t += 1 / 60;
        if (view.anim.t >= view.anim.dur) view.anim = null;
    }

    draw(frame, timestamp);
}

function startAnim(fromX, toX, fall) {
    view.anim = { t: 0, dur: fall ? 0.5 : 0.34, fromX, toX, fall };
}

function draw(frame, timestamp) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / FIELD_W, view.height / FIELD_H);
    const ox = (view.width - FIELD_W * scale) / 2;
    const oy = (view.height - FIELD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景
    const grd = ctx.createLinearGradient(0, 0, 0, FIELD_H);
    grd.addColorStop(0, '#0a1430');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    // 地面
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 60);
    ctx.lineTo(FIELD_W, GROUND_Y + 60);
    ctx.stroke();

    const cam = frame.cameraX;
    const pw = frame.platformWidth;

    // 已访问平台（灰）
    for (const x of view.visited) drawPlatform(ctx, x - cam, pw, '#1e293b', '#334155');
    // 当前平台（青）
    drawPlatform(ctx, frame.currentX - cam, pw, '#0e7490', '#22d3ee');
    // 下一个平台（金）
    drawPlatform(ctx, frame.nextX - cam, pw, '#92400e', '#fbbf24');

    // 玩家方块
    let px = frame.currentX;
    let py = GROUND_Y - PLAYER / 2;
    if (view.anim) {
        const t = Math.min(1, view.anim.t / view.anim.dur);
        px = view.anim.fromX + (view.anim.toX - view.anim.fromX) * t;
        if (view.anim.fall) {
            py = GROUND_Y - PLAYER / 2 + t * t * 260;
        } else {
            py = GROUND_Y - PLAYER / 2 - Math.sin(t * Math.PI) * 90;
        }
    } else if (frame.charging) {
        py = GROUND_Y - PLAYER / 2 - frame.charge * 2;
    }
    drawPlayer(ctx, px - cam, py, frame.charge, frame.charging);

    // 蓄力条
    drawChargeBar(ctx, frame.charge);

    ctx.restore();
}

function drawPlatform(ctx, cx, w, fill, glow) {
    if (cx < -w || cx > FIELD_W + w) return;
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
    ctx.fillStyle = fill;
    roundRect(ctx, cx - w / 2, GROUND_Y, w, 60, 6);
    ctx.fill();
    ctx.strokeStyle = glow;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
}

function drawPlayer(ctx, x, y, charge, charging) {
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = charging ? 10 + charge * 10 : 10;
    const squish = charging ? 1 - charge * 0.25 : 1;
    const stretch = charging ? 1 + charge * 0.15 : 1;
    const h = PLAYER * squish;
    const w = PLAYER * stretch;
    ctx.fillStyle = '#22d3ee';
    roundRect(ctx, x - w / 2, y - h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
}

function drawChargeBar(ctx, charge) {
    if (charge <= 0) return;
    const bw = 120, bh = 6;
    const x = (FIELD_W - bw) / 2, y = 30;
    ctx.save();
    ctx.fillStyle = 'rgba(7,18,32,0.8)';
    roundRect(ctx, x, y, bw, bh, 3); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 6;
    roundRect(ctx, x, y, bw * Math.min(1, charge), bh, 3); ctx.fill();
    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('charge');
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function onKeyUp(event) {
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('release');
    }
}

function onPointerDown(event) {
    event.preventDefault();
    send('charge');
}

function onPointerUp(event) {
    send('release');
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
