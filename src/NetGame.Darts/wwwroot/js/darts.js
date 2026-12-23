// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹飞镖的渲染与输入层：分区判定、力量摆动与落点抖动都在 C# (DartsGame)，
// 这里只负责靶面、瞄准线、力量条与镖的绘制，以及鼠标/按键到命令的映射。

const BOARD_W = 560;
const BOARD_H = 470;
const CENTER_X = 210;
const CENTER_Y = 235;
const BOARD_R = 170;

const RING_RED = '#ef4444';
const RING_GREEN = '#22c55e';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    lastFrame: null,
    disposed: true,
    layout: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('darts.best');
}

export function saveBest(best) {
    saveNumber('darts.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'throw':
            playTone({ from: 360, to: 240, duration: 0.09, volume: 0.03 });
            break;
        case 'great':
            playTone({ from: 620, to: 1180, duration: 0.2, volume: 0.042 });
            break;
        case 'reject':
            playTone({ from: 220, to: 150, duration: 0.12, volume: 0.026 });
            break;
        default:
            playTone({ from: 470, to: 720, duration: 0.14, volume: 0.03 });
            break;
    }
}

function loop(timestamp) {
    if (view.disposed) {
        return;
    }

    if (!view.dotNet) {
        requestAnimationFrame(loop);
        return;
    }

    view.dotNet
        .invokeMethodAsync('OnFrame', timestamp)
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) {
                requestAnimationFrame(loop);
            }
        });
}

function resize() {
    if (!view.canvas) {
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);

    if (view.lastFrame) {
        render(view.lastFrame);
    }
}

function render(frame) {
    if (!view.ctx || !frame) {
        return;
    }

    view.lastFrame = frame;
    draw(frame);
}

function wedge(ctx, inner, outer, from, to) {
    ctx.beginPath();
    ctx.arc(0, 0, outer, from, to);
    ctx.arc(0, 0, inner, to, from, true);
    ctx.closePath();
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const time = frame.time || 0;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#08131f');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;
    view.layout = { scale, ox, oy };

    ctx.save();
    ctx.translate(ox + CENTER_X * scale, oy + CENTER_Y * scale);
    ctx.scale(scale, scale);

    drawBoard(ctx);

    // 瞄准点与预计散布
    const spread = 9 + 88 * Math.abs(frame.power - 0.55);
    ctx.save();
    ctx.translate(frame.aimX, -frame.aimY);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, spread, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 9);
    ctx.stroke();
    ctx.restore();

    for (const dart of frame.darts) {
        drawDart(ctx, dart.x, dart.y);
    }

    ctx.restore();

    drawPower(ctx, ox, oy, scale, frame, time);
}

function drawBoard(ctx) {
    // 外圈霓虹边
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, BOARD_R + 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 14, 24, 0.95)';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.65)';
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();

    const step = (Math.PI * 2) / 20;

    // 二十个扇区底色
    for (let i = 0; i < 20; i++) {
        const from = -Math.PI / 2 - step / 2 + i * step;
        const to = from + step;
        wedge(ctx, 0, BOARD_R, from, to);
        ctx.fillStyle = i % 2 === 0 ? '#0d1a29' : '#22303d';
        ctx.fill();
    }

    // 三倍环与双倍环
    const ringColor = i => (i % 2 === 0 ? RING_RED : RING_GREEN);
    for (let i = 0; i < 20; i++) {
        const from = -Math.PI / 2 - step / 2 + i * step;
        const to = from + step;
        ctx.save();
        ctx.globalAlpha = 0.82;
        wedge(ctx, 94, 112, from, to);
        ctx.fillStyle = ringColor(i);
        ctx.fill();

        wedge(ctx, 152, 170, from, to);
        ctx.fillStyle = ringColor(i);
        ctx.fill();
        ctx.restore();
    }

    // 分隔线
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 240, 247, 0.14)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 20; i++) {
        const angle = -Math.PI / 2 - step / 2 + i * step;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 32, Math.sin(angle) * 32);
        ctx.lineTo(Math.cos(angle) * BOARD_R, Math.sin(angle) * BOARD_R);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(226, 240, 247, 0.16)';
    for (const r of [32, 94, 112, 152, 170]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();

    // 红心与外红心
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();

    // 分区数字
    ctx.save();
    ctx.fillStyle = 'rgba(226, 240, 247, 0.88)';
    ctx.font = '600 14px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const numbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    for (let i = 0; i < 20; i++) {
        const angle = -Math.PI / 2 + i * step;
        ctx.fillText(String(numbers[i]), Math.cos(angle) * (BOARD_R + 22), Math.sin(angle) * (BOARD_R + 22));
    }
    ctx.restore();
}

function drawDart(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(x, -y);
    ctx.lineTo(x + 8, -y - 22);
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(x + 8, -y - 22, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, -y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawPower(ctx, ox, oy, scale, frame, time) {
    const panelX = 452;
    const top = 70;
    const bottom = 330;
    const barH = bottom - top;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(226, 240, 247, 0.72)';
    ctx.font = '600 14px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText('力量', panelX + 28, top - 26);

    // 槽
    ctx.fillStyle = 'rgba(10, 22, 36, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(panelX, top, 56, barH, 14);
    ctx.fill();
    ctx.stroke();

    // 甜点区
    const sweetTop = top + barH * (1 - 0.6);
    const sweetBottom = top + barH * (1 - 0.5);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.fillRect(panelX + 4, sweetTop, 48, sweetBottom - sweetTop);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(panelX + 2, top + barH * (1 - 0.55));
    ctx.lineTo(panelX + 54, top + barH * (1 - 0.55));
    ctx.stroke();
    ctx.setLineDash([]);

    // 当前力量
    const fillH = Math.max(6, barH * frame.power);
    const near = Math.abs(frame.power - 0.55) <= 0.06;
    const fill = ctx.createLinearGradient(0, bottom, 0, top);
    fill.addColorStop(0, near ? '#22d3ee' : '#fbbf24');
    fill.addColorStop(1, near ? '#a5f3fc' : '#f97316');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(panelX + 6, bottom - fillH, 44, fillH, 10);
    ctx.fill();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.font = '600 11px "Segoe UI", sans-serif';
    ctx.fillText('0', panelX + 28, bottom + 14);
    ctx.fillText('100', panelX + 28, top - 8);

    // 本轮与上轮
    ctx.fillStyle = 'rgba(226, 240, 247, 0.8)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(`本轮 ${frame.thrown}/${frame.dartsPerRound}`, panelX + 28, bottom + 40);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText('上一轮', panelX + 28, bottom + 66);
    ctx.fillStyle = near ? '#67e8f9' : '#fbbf24';
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillText(String(frame.lastRoundScore), panelX + 28, bottom + 88);

    // 额头提示
    ctx.fillStyle = 'rgba(226, 240, 247, 0.55)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    const tip = frame.status === 'ready' ? '点击开始' : frame.status === 'over' ? '八轮结束' : '空格投镖';
    ctx.fillText(tip, 210, 30);

    ctx.restore();
}

function toBoard(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return null;
    }

    const rect = view.canvas.getBoundingClientRect();
    const vx = (event.clientX - rect.left) / layout.scale;
    const vy = (event.clientY - rect.top) / layout.scale;
    return { x: vx - CENTER_X, y: CENTER_Y - vy };
}

function onPointerMove(event) {
    const point = toBoard(event);
    if (!point) {
        return;
    }

    send(`aim:${point.x.toFixed(1)}:${point.y.toFixed(1)}`);
}

function onPointerDown(event) {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    const frame = view.lastFrame;
    if (frame.status === 'ready') {
        send('start');
        window.focus();
        return;
    }

    if (frame.status !== 'playing') {
        return;
    }

    const point = toBoard(event);
    if (point) {
        send(`aim:${point.x.toFixed(1)}:${point.y.toFixed(1)}`);
    }

    send('throw');
    window.focus();
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';
    const frame = view.lastFrame;

    if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        send(frame && frame.status === 'ready' ? 'start' : 'throw');
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (frame && frame.status === 'playing') {
        const aimX = frame.aimX;
        const aimY = frame.aimY;
        const stepSize = 8;
        if (key === 'ArrowLeft') {
            event.preventDefault();
            send(`aim:${aimX - stepSize}:${aimY}`);
        } else if (key === 'ArrowRight') {
            event.preventDefault();
            send(`aim:${aimX + stepSize}:${aimY}`);
        } else if (key === 'ArrowUp') {
            event.preventDefault();
            send(`aim:${aimX}:${aimY + stepSize}`);
        } else if (key === 'ArrowDown') {
            event.preventDefault();
            send(`aim:${aimX}:${aimY - stepSize}`);
        }
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
