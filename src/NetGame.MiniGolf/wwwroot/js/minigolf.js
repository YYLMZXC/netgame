// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹迷你高尔夫渲染与输入层：物理、碰撞、进洞与杆数都在 C# (MiniGolfGame)，
// 这里只负责画球场、球、球洞、瞄准线与力度条，并把指针事件换算成瞄准坐标。

const BOARD_W = 560;
const BOARD_H = 400;
const BALL_R = 8;
const HOLE_R = 14;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null,
    dragging: false
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.dragging = false;
    view.lastFrame = null;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.dragging = false;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('minigolf.best');
}

export function saveBest(best) {
    saveNumber('minigolf.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'hit':
            playTone({ from: 540, to: 260, duration: 0.1, volume: 0.045 });
            break;
        case 'hole':
            playTone({ from: 660, to: 1180, duration: 0.32, volume: 0.05 });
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
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) requestAnimationFrame(loop);
        });
}

function resize() {
    if (!view.canvas) return;

    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);

    if (view.lastFrame) render(view.lastFrame);
}

function render(frame) {
    if (!view.ctx || !frame) return;
    view.lastFrame = frame;
    draw(frame);
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function draw(frame) {
    const ctx = view.ctx;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    // 球场外底色
    ctx.fillStyle = '#030b10';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 草地
    const turf = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    turf.addColorStop(0, '#0a3a2c');
    turf.addColorStop(0.55, '#062a24');
    turf.addColorStop(1, '#041a18');
    ctx.fillStyle = turf;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 修剪条纹
    ctx.fillStyle = 'rgba(110, 231, 183, 0.035)';
    for (let y = 0; y < BOARD_H; y += 44) {
        ctx.fillRect(0, y, BOARD_W, 22);
    }

    // 球场边界
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(45, 212, 191, 0.45)';
    ctx.shadowBlur = 12;
    ctx.strokeRect(2.5, 2.5, BOARD_W - 5, BOARD_H - 5);
    ctx.restore();

    // 障碍墙
    (frame.walls || []).forEach(w => {
        ctx.save();
        ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = 'rgba(10, 34, 52, 0.96)';
        roundRect(ctx, w.x, w.y, w.w, w.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
        ctx.lineWidth = 1;
        roundRect(ctx, w.x + 4, w.y + 4, w.w - 8, w.h - 8, 3);
        ctx.stroke();
        ctx.restore();
    });

    // 球洞与旗杆
    ctx.save();
    ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(frame.holeX, frame.holeY, HOLE_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#02060a';
    ctx.beginPath();
    ctx.arc(frame.holeX, frame.holeY, HOLE_R - 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(frame.holeX, frame.holeY);
    ctx.lineTo(frame.holeX, frame.holeY - 28);
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(frame.holeX, frame.holeY - 28);
    ctx.lineTo(frame.holeX + 16, frame.holeY - 22);
    ctx.lineTo(frame.holeX, frame.holeY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 瞄准线与力度条
    if (frame.aiming && frame.power > 0.01) {
        const len = frame.power * 200;
        const endX = frame.ballX + frame.aimDirX * len;
        const endY = frame.ballY + frame.aimDirY * len;

        ctx.save();
        ctx.strokeStyle = frame.power > 0.75 ? '#fbbf24' : '#22d3ee';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(frame.ballX, frame.ballY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);

        const angle = Math.atan2(frame.aimDirY, frame.aimDirX);
        ctx.translate(endX, endY);
        ctx.rotate(angle);
        ctx.fillStyle = frame.power > 0.75 ? '#fbbf24' : '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-6, -6);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // 高尔夫球
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(frame.ballX + 2, frame.ballY + 5, BALL_R + 2, BALL_R * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(226, 240, 247, 0.75)';
    ctx.shadowBlur = frame.moving ? 20 : 10;
    const ballGradient = ctx.createRadialGradient(
        frame.ballX - 3, frame.ballY - 3, 1,
        frame.ballX, frame.ballY, BALL_R + 1);
    ballGradient.addColorStop(0, '#ffffff');
    ballGradient.addColorStop(0.55, '#dbeafe');
    ballGradient.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = ballGradient;
    ctx.beginPath();
    ctx.arc(frame.ballX, frame.ballY, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 力度条
    if (frame.aiming || frame.power > 0) {
        const barW = 180;
        const barX = (BOARD_W - barW) / 2;
        const barY = BOARD_H - 24;
        ctx.save();
        ctx.fillStyle = 'rgba(3, 12, 18, 0.75)';
        roundRect(ctx, barX - 8, barY - 8, barW + 16, 22, 11);
        ctx.fill();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        roundRect(ctx, barX, barY, barW, 8, 4);
        ctx.fill();
        const powerGradient = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        powerGradient.addColorStop(0, '#22d3ee');
        powerGradient.addColorStop(1, '#fbbf24');
        ctx.fillStyle = powerGradient;
        roundRect(ctx, barX, barY, Math.max(2, barW * frame.power), 8, 4);
        ctx.fill();
        ctx.restore();
    }

    // 场内文字
    ctx.fillStyle = 'rgba(207, 250, 254, 0.85)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`第 ${frame.hole + 1} 洞 · 标准杆 ${frame.par}`, 14, 12);

    ctx.textAlign = 'right';
    ctx.fillText(`本洞 ${frame.holeStrokes} 杆 · 总杆 ${frame.totalStrokes}`, BOARD_W - 14, 12);

    ctx.restore();
}

function boardPoint(event) {
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;
    const x = ((event.clientX - rect.left) - ox) / scale;
    const y = ((event.clientY - rect.top) - oy) / scale;
    return {
        x: Math.max(0, Math.min(BOARD_W, x)),
        y: Math.max(0, Math.min(BOARD_H, y))
    };
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;

    event.preventDefault();

    if (frame.status !== 'playing') {
        send('start');
        return;
    }

    if (frame.moving) return;

    view.dragging = true;
    try { view.canvas.setPointerCapture(event.pointerId); } catch { /* 忽略 */ }
    const point = boardPoint(event);
    send(`aim:begin:${point.x.toFixed(2)}:${point.y.toFixed(2)}`);
}

function onPointerMove(event) {
    if (!view.dragging) return;
    event.preventDefault();
    const point = boardPoint(event);
    send(`aim:move:${point.x.toFixed(2)}:${point.y.toFixed(2)}`);
}

function onPointerUp(event) {
    if (!view.dragging) return;
    event.preventDefault();
    view.dragging = false;
    try { view.canvas.releasePointerCapture(event.pointerId); } catch { /* 忽略 */ }
    send('aim:end');
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

    if (event.key === 'Escape' || event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        view.dragging = false;
        send('restart');
        return;
    }

    const frame = view.lastFrame;
    if (frame && frame.status !== 'playing' && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
