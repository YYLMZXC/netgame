// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹五子棋的渲染与输入层：胜负判定、棋型打分与电脑落子都在 C# (GomokuGame)，
// 这里只负责画棋盘、棋子与最后一手标记，并把点击转成 place 指令。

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
    grid: null,
    hover: -1
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hover = -1;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerleave', onPointerLeave);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.grid = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerleave', onPointerLeave);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBestStreak() {
    return loadNumber('gomoku.bestStreak');
}

export function saveBestStreak(value) {
    saveNumber('gomoku.bestStreak', value);
}

export function playSound(kind) {
    switch (kind) {
        case 'place':
            playTone({ from: 430, to: 330, duration: 0.06, volume: 0.026 });
            break;
        case 'ai':
            playTone({ from: 320, to: 250, duration: 0.07, volume: 0.022 });
            break;
        case 'illegal':
            playTone({ from: 200, to: 150, duration: 0.09, volume: 0.02 });
            break;
        case 'win':
            playTone({ from: 600, to: 980, duration: 0.24, volume: 0.04 });
            break;
        case 'lose':
            playTone({ from: 380, to: 150, duration: 0.26, volume: 0.04 });
            break;
        case 'start':
            playTone({ from: 480, to: 720, duration: 0.16, volume: 0.034 });
            break;
        default:
            playTone({ from: 560, to: 320, duration: 0.18, volume: 0.032 });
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

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const size = frame.size;
    const pad = Math.min(width, height) * 0.05;
    const cell = (Math.min(width, height) - pad * 2) / (size - 1);
    const offsetX = (width - cell * (size - 1)) / 2;
    const offsetY = (height - cell * (size - 1)) / 2;

    view.grid = { size, cell, offsetX, offsetY };

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#0a1a22');
    bg.addColorStop(1, '#040b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawGrid(ctx, size, cell, offsetX, offsetY);
    drawHover(ctx, frame, cell, offsetX, offsetY);
    drawStones(ctx, frame, cell, offsetX, offsetY);
    drawWinLine(ctx, frame, cell, offsetX, offsetY);
}

function drawGrid(ctx, size, cell, offsetX, offsetY) {
    const end = (size - 1) * cell;

    ctx.save();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.26)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < size; i++) {
        const x = offsetX + i * cell;
        const y = offsetY + i * cell;
        ctx.moveTo(x, offsetY);
        ctx.lineTo(x, offsetY + end);
        ctx.moveTo(offsetX, y);
        ctx.lineTo(offsetX + end, y);
    }

    ctx.stroke();

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(offsetX, offsetY, end, end);

    ctx.fillStyle = 'rgba(94, 234, 212, 0.55)';
    for (const [row, col] of [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]]) {
        ctx.beginPath();
        ctx.arc(offsetX + col * cell, offsetY + row * cell, Math.max(1.8, cell * 0.07), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawHover(ctx, frame, cell, offsetX, offsetY) {
    if (frame.status !== 'running' || frame.current !== 1 || view.hover < 0) {
        return;
    }

    if (frame.cells[view.hover] !== 0) {
        return;
    }

    const row = Math.floor(view.hover / frame.size);
    const col = view.hover % frame.size;
    ctx.save();
    ctx.globalAlpha = 0.3;
    drawStone(ctx, offsetX + col * cell, offsetY + row * cell, cell * 0.42, 1);
    ctx.restore();

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(offsetX + col * cell, offsetY + row * cell, cell * 0.5, 0, Math.PI * 2);
    ctx.stroke();
}

function drawStones(ctx, frame, cell, offsetX, offsetY) {
    const radius = cell * 0.42;

    for (let index = 0; index < frame.cells.length; index++) {
        const side = frame.cells[index];
        if (side === 0) {
            continue;
        }

        const row = Math.floor(index / frame.size);
        const col = index % frame.size;
        drawStone(ctx, offsetX + col * cell, offsetY + row * cell, radius, side);
    }

    drawLastMark(ctx, frame, frame.lastAi, cell, offsetX, offsetY, 2);
    drawLastMark(ctx, frame, frame.lastPlayer, cell, offsetX, offsetY, 1);
}

function drawStone(ctx, x, y, radius, side) {
    ctx.save();
    if (side === 1) {
        ctx.shadowColor = 'rgba(94, 234, 212, 0.55)';
        ctx.shadowBlur = radius * 1.1;
        const gradient = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, radius * 0.2, x, y, radius);
        gradient.addColorStop(0, '#2b3d4f');
        gradient.addColorStop(1, '#050a11');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
    } else {
        ctx.shadowColor = 'rgba(251, 113, 133, 0.5)';
        ctx.shadowBlur = radius * 1.1;
        const gradient = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, radius * 0.15, x, y, radius);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(1, '#b8c6d4');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
    }

    ctx.restore();
}

function drawLastMark(ctx, frame, index, cell, offsetX, offsetY, side) {
    if (index < 0 || frame.status !== 'running') {
        return;
    }

    const row = Math.floor(index / frame.size);
    const col = index % frame.size;
    ctx.save();
    ctx.strokeStyle = side === 1 ? 'rgba(251, 191, 36, 0.95)' : 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(offsetX + col * cell, offsetY + row * cell, cell * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

function drawWinLine(ctx, frame, cell, offsetX, offsetY) {
    const line = frame.winLine;
    if (!line || line.length < 2) {
        return;
    }

    const first = line[0];
    const last = line[line.length - 1];
    const x1 = offsetX + (first % frame.size) * cell;
    const y1 = offsetY + Math.floor(first / frame.size) * cell;
    const x2 = offsetX + (last % frame.size) * cell;
    const y2 = offsetY + Math.floor(last / frame.size) * cell;

    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
    ctx.shadowBlur = 16;
    ctx.lineWidth = Math.max(3, cell * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
}

function pointToIndex(event) {
    const grid = view.grid;
    if (!grid || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const col = Math.round((x - grid.offsetX) / grid.cell);
    const row = Math.round((y - grid.offsetY) / grid.cell);

    if (row < 0 || row >= grid.size || col < 0 || col >= grid.size) {
        return -1;
    }

    const dx = x - (grid.offsetX + col * grid.cell);
    const dy = y - (grid.offsetY + row * grid.cell);
    if (Math.hypot(dx, dy) > grid.cell * 0.62) {
        return -1;
    }

    return row * grid.size + col;
}

function onPointerMove(event) {
    if (view.disposed) {
        return;
    }

    const index = pointToIndex(event);
    if (index !== view.hover) {
        view.hover = index;
        if (view.lastFrame) {
            draw(view.lastFrame);
        }
    }
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const index = pointToIndex(event);
    if (index >= 0) {
        send(`place:${index}`);
    }

    window.focus();
}

function onPointerLeave() {
    view.hover = -1;
    if (view.lastFrame) {
        draw(view.lastFrame);
    }
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (key === 'Enter') {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
