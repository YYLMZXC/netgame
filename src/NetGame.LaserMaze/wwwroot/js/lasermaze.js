// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹激光渲染与输入层：光路计算、镜子状态、关卡与步数都在 C# (LaserMazeGame)，
// 这里负责画网格、发射器、目标、镜子与光束，并把点击位置换算成网格坐标。

const BOARD_W = 520;
const BOARD_H = 448;
const GRID = 7;
const CELL = 56;
const ORIGIN_X = 64;
const ORIGIN_Y = 28;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    canvas.addEventListener('pointerdown', onPointerDown);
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

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('lasermaze.best');
}

export function saveBest(best) {
    saveNumber('lasermaze.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'rotate':
            playTone({ from: 520, to: 660, duration: 0.045, volume: 0.022 });
            break;
        case 'win':
            playTone({ from: 660, to: 1180, duration: 0.3, volume: 0.048 });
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

function cellCenter(x, y) {
    return {
        x: ORIGIN_X + x * CELL + CELL / 2,
        y: ORIGIN_Y + y * CELL + CELL / 2
    };
}

function draw(frame) {
    const ctx = view.ctx;
    const now = performance.now();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    ctx.fillStyle = '#03070f';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bg.addColorStop(0, '#071426');
    bg.addColorStop(1, '#03070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 顶部信息
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`第 ${frame.level + 1} / ${frame.levels} 关`, 14, 14);
    ctx.textAlign = 'right';
    ctx.fillText(`本关 ${frame.moves} 步`, BOARD_W - 14, 14);

    // 网格
    for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
            const x = ORIGIN_X + c * CELL;
            const y = ORIGIN_Y + r * CELL;
            const isTargetCell = c === frame.targetX && r === frame.targetY;
            const isEmitterCell = c === frame.emitterX && r === frame.emitterY;
            ctx.save();
            ctx.fillStyle = isTargetCell
                ? 'rgba(251, 191, 36, 0.10)'
                : isEmitterCell
                    ? 'rgba(34, 211, 238, 0.08)'
                    : (r + c) % 2 === 0 ? 'rgba(11, 30, 48, 0.58)' : 'rgba(8, 22, 37, 0.58)';
            ctx.strokeStyle = isTargetCell
                ? 'rgba(251, 191, 36, 0.45)'
                : isEmitterCell
                    ? 'rgba(34, 211, 238, 0.35)'
                    : 'rgba(56, 189, 248, 0.16)';
            ctx.lineWidth = 1.2;
            roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 8);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }

    // 激光束
    const beam = frame.beam || [];
    if (beam.length > 1) {
        const beamColor = frame.targetHit ? '#86efac' : '#67e8f9';
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = beamColor;
        ctx.shadowBlur = 18;

        ctx.beginPath();
        beam.forEach((cell, index) => {
            const p = cellCenter(cell.x, cell.y);
            if (index === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        });
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.lineWidth = 11;
        ctx.stroke();

        ctx.strokeStyle = beamColor;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
    }

    // 镜子
    (frame.mirrors || []).forEach(mirror => {
        const p = cellCenter(mirror.x, mirror.y);
        const size = 26;

        ctx.save();
        ctx.fillStyle = 'rgba(7, 16, 30, 0.92)';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 1.4;
        roundRect(ctx, p.x - size / 2 - 3, p.y - size / 2 - 3, size + 6, size + 6, 9);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.shadowColor = 'rgba(192, 132, 252, 0.9)';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (mirror.slash) {
            ctx.moveTo(p.x - 13, p.y + 13);
            ctx.lineTo(p.x + 13, p.y - 13);
        } else {
            ctx.moveTo(p.x - 13, p.y - 13);
            ctx.lineTo(p.x + 13, p.y + 13);
        }
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(250, 245, 255, 0.9)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (mirror.slash) {
            ctx.moveTo(p.x - 11, p.y + 11);
            ctx.lineTo(p.x + 11, p.y - 11);
        } else {
            ctx.moveTo(p.x - 11, p.y - 11);
            ctx.lineTo(p.x + 11, p.y + 11);
        }
        ctx.stroke();
        ctx.restore();
    });

    // 发射器
    {
        const p = cellCenter(frame.emitterX, frame.emitterY);
        const angle = frame.direction === 'right' ? 0
            : frame.direction === 'down' ? Math.PI / 2
                : frame.direction === 'left' ? Math.PI
                    : -Math.PI / 2;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);

        ctx.fillStyle = 'rgba(5, 14, 26, 0.95)';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(34, 211, 238, 0.85)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-3, -9);
        ctx.lineTo(-3, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // 目标
    {
        const p = cellCenter(frame.targetX, frame.targetY);
        const pulse = 1 + Math.sin(now * 0.006) * 0.08;
        const color = frame.targetHit ? '#4ade80' : '#fbbf24';

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = frame.targetHit ? 24 : 14;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 14 * pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.globalAlpha = frame.targetHit ? 0.95 : 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(p.x - 20, p.y);
        ctx.lineTo(p.x - 16, p.y);
        ctx.moveTo(p.x + 16, p.y);
        ctx.lineTo(p.x + 20, p.y);
        ctx.moveTo(p.x, p.y - 20);
        ctx.lineTo(p.x, p.y - 16);
        ctx.moveTo(p.x, p.y + 16);
        ctx.lineTo(p.x, p.y + 20);
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore();
}

function cellFromEvent(event) {
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;
    const bx = ((event.clientX - rect.left) - ox) / scale;
    const by = ((event.clientY - rect.top) - oy) / scale;
    const col = Math.floor((bx - ORIGIN_X) / CELL);
    const row = Math.floor((by - ORIGIN_Y) / CELL);
    if (col < 0 || col >= GRID || row < 0 || row >= GRID) return null;
    return { x: col, y: row };
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;

    event.preventDefault();
    if (frame.status !== 'playing') return;

    const cell = cellFromEvent(event);
    if (cell) send(`toggle:${cell.x}:${cell.y}`);
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

    if (event.key === 'Escape' || event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        send('restart');
        return;
    }

    const frame = view.lastFrame;
    if (!frame) return;

    if (event.key === 'Enter' || event.key === ' ') {
        if (frame.status === 'levelclear') {
            event.preventDefault();
            send('next');
        } else if (frame.status !== 'playing') {
            event.preventDefault();
            send('start');
        }
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
