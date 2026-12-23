// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹孔明棋的渲染与输入层：跳子合法性、被跳棋子的移除与结算都在 C# (PegGame)，
// 这里只负责画十字棋盘、棋子与可落点，并把点击/按键转成 tap 指令。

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
    grid: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);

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
        canvas.removeEventListener('pointerdown', onPointerDown);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('peg.best');
}

export function saveBest(value) {
    saveNumber('peg.best', value);
}

export function playSound(kind) {
    switch (kind) {
        case 'select':
            playTone({ from: 460, to: 380, duration: 0.05, volume: 0.022 });
            break;
        case 'jump':
            playTone({ from: 680, to: 420, duration: 0.1, volume: 0.03 });
            break;
        case 'illegal':
            playTone({ from: 220, to: 150, duration: 0.08, volume: 0.02 });
            break;
        case 'perfect':
            playTone({ from: 640, to: 1080, duration: 0.3, volume: 0.045 });
            break;
        case 'over':
            playTone({ from: 520, to: 240, duration: 0.24, volume: 0.036 });
            break;
        default:
            playTone({ from: 440, to: 660, duration: 0.14, volume: 0.03 });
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
    const cell = (Math.min(width, height) - pad * 2) / size;
    const offsetX = (width - cell * size) / 2;
    const offsetY = (height - cell * size) / 2;

    view.grid = { size, cell, offsetX, offsetY };

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#081420');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawBoard(ctx, frame, cell, offsetX, offsetY);
    drawLastMove(ctx, frame, cell, offsetX, offsetY);
    drawHoles(ctx, frame, cell, offsetX, offsetY);
    drawLegal(ctx, frame, cell, offsetX, offsetY, performance.now());
    drawPegs(ctx, frame, cell, offsetX, offsetY, performance.now());
}

function drawBoard(ctx, frame, cell, offsetX, offsetY) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(
        offsetX + 2 * cell,
        offsetY,
        cell * 3,
        cell * 7);
    ctx.strokeRect(
        offsetX,
        offsetY + 2 * cell,
        cell * 7,
        cell * 3);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 2; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(offsetX + i * cell + cell / 2, offsetY);
        ctx.lineTo(offsetX + i * cell + cell / 2, offsetY + 7 * cell);
        ctx.moveTo(offsetX, offsetY + i * cell + cell / 2);
        ctx.lineTo(offsetX + 7 * cell, offsetY + i * cell + cell / 2);
        ctx.stroke();
    }

    ctx.restore();
}

function drawHoles(ctx, frame, cell, offsetX, offsetY) {
    for (let index = 0; index < frame.pegs.length; index++) {
        if (frame.pegs[index] < 0) {
            continue;
        }

        const row = Math.floor(index / frame.size);
        const col = index % frame.size;
        const x = offsetX + col * cell + cell / 2;
        const y = offsetY + row * cell + cell / 2;

        ctx.save();
        ctx.fillStyle = 'rgba(6, 14, 24, 0.9)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}

function drawPegs(ctx, frame, cell, offsetX, offsetY, now) {
    for (let index = 0; index < frame.pegs.length; index++) {
        if (frame.pegs[index] !== 1) {
            continue;
        }

        const row = Math.floor(index / frame.size);
        const col = index % frame.size;
        const x = offsetX + col * cell + cell / 2;
        const y = offsetY + row * cell + cell / 2;
        const radius = cell * 0.34;
        const selected = index === frame.selected;

        ctx.save();
        ctx.shadowColor = selected ? 'rgba(251, 191, 36, 0.85)' : 'rgba(94, 234, 212, 0.6)';
        ctx.shadowBlur = selected ? cell * 0.5 : cell * 0.34;
        const gradient = ctx.createRadialGradient(
            x - radius * 0.3,
            y - radius * 0.35,
            radius * 0.2,
            x,
            y,
            radius);
        gradient.addColorStop(0, selected ? '#fde68a' : '#a7f3d0');
        gradient.addColorStop(1, selected ? '#d97706' : '#0f766e');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = selected ? 'rgba(251, 191, 36, 0.95)' : 'rgba(94, 234, 212, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        if (selected) {
            ctx.save();
            ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + 0.25 * Math.sin(now / 180)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(x, y, radius + cell * 0.12, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }
}

function drawLegal(ctx, frame, cell, offsetX, offsetY, now) {
    const legal = frame.legal || [];
    for (const index of legal) {
        const row = Math.floor(index / frame.size);
        const col = index % frame.size;
        const x = offsetX + col * cell + cell / 2;
        const y = offsetY + row * cell + cell / 2;

        ctx.save();
        ctx.fillStyle = `rgba(94, 234, 212, ${0.2 + 0.12 * Math.sin(now / 260)})`;
        ctx.shadowColor = 'rgba(94, 234, 212, 0.8)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function drawLastMove(ctx, frame, cell, offsetX, offsetY) {
    if (frame.lastFrom < 0 || frame.lastTo < 0) {
        return;
    }

    const fromRow = Math.floor(frame.lastFrom / frame.size);
    const fromCol = frame.lastFrom % frame.size;
    const toRow = Math.floor(frame.lastTo / frame.size);
    const toCol = frame.lastTo % frame.size;
    const x1 = offsetX + fromCol * cell + cell / 2;
    const y1 = offsetY + fromRow * cell + cell / 2;
    const x2 = offsetX + toCol * cell + cell / 2;
    const y2 = offsetY + toRow * cell + cell / 2;

    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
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
    const col = Math.floor((x - grid.offsetX) / grid.cell);
    const row = Math.floor((y - grid.offsetY) / grid.cell);

    if (row < 0 || row >= grid.size || col < 0 || col >= grid.size) {
        return -1;
    }

    return row * grid.size + col;
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const index = pointToIndex(event);
    if (index >= 0) {
        send(`tap:${index}`);
    }

    window.focus();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (lower === 'u' || lower === 'z') {
        event.preventDefault();
        send('undo');
    } else if (lower === 'r') {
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
