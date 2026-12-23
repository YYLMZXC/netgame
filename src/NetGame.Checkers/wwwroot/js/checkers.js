// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹跳棋的渲染与输入层：走法合法性、强制吃子、连吃与电脑搜索都在 C# (CheckersGame)，
// 这里只负责画棋盘、棋子、可落点与最后一手，并把点击/按键转成 tap 指令。

const PLAYER_MAN = 1;
const AI_MAN = 2;
const PLAYER_KING = 3;
const AI_KING = 4;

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

export function loadBestStreak() {
    return loadNumber('checkers.bestStreak');
}

export function saveBestStreak(value) {
    saveNumber('checkers.bestStreak', value);
}

export function playSound(kind) {
    switch (kind) {
        case 'select':
            playTone({ from: 470, to: 390, duration: 0.05, volume: 0.022 });
            break;
        case 'move':
            playTone({ from: 520, to: 360, duration: 0.08, volume: 0.028 });
            break;
        case 'capture':
            playTone({ from: 300, to: 640, duration: 0.1, volume: 0.032 });
            break;
        case 'illegal':
            playTone({ from: 210, to: 150, duration: 0.08, volume: 0.02 });
            break;
        case 'win':
            playTone({ from: 620, to: 1000, duration: 0.26, volume: 0.042 });
            break;
        case 'lose':
            playTone({ from: 380, to: 150, duration: 0.26, volume: 0.04 });
            break;
        case 'over':
            playTone({ from: 500, to: 250, duration: 0.22, volume: 0.034 });
            break;
        default:
            playTone({ from: 460, to: 700, duration: 0.14, volume: 0.03 });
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
    const now = performance.now();

    view.grid = { size, cell, offsetX, offsetY };

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#081420');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawSquares(ctx, frame, cell, offsetX, offsetY);
    drawLastMove(ctx, frame, cell, offsetX, offsetY);
    drawTargets(ctx, frame, cell, offsetX, offsetY, now);
    drawPieces(ctx, frame, cell, offsetX, offsetY, now);
}

function isPlayable(index, size) {
    return ((Math.floor(index / size) + (index % size)) % 2) === 1;
}

function drawSquares(ctx, frame, cell, offsetX, offsetY) {
    const size = frame.size;

    ctx.save();
    for (let index = 0; index < frame.cells.length; index++) {
        const row = Math.floor(index / size);
        const col = index % size;
        const x = offsetX + col * cell;
        const y = offsetY + row * cell;

        if (isPlayable(index, size)) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
            ctx.fillRect(x, y, cell, cell);

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        } else {
            ctx.fillStyle = 'rgba(4, 10, 18, 0.55)';
            ctx.fillRect(x, y, cell, cell);
        }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(offsetX, offsetY, cell * size, cell * size);
    ctx.restore();
}

function drawLastMove(ctx, frame, cell, offsetX, offsetY) {
    if (frame.lastFrom < 0 || frame.lastTo < 0) {
        return;
    }

    const size = frame.size;
    const fromRow = Math.floor(frame.lastFrom / size);
    const fromCol = frame.lastFrom % size;
    const toRow = Math.floor(frame.lastTo / size);
    const toCol = frame.lastTo % size;
    const x1 = offsetX + fromCol * cell + cell / 2;
    const y1 = offsetY + fromRow * cell + cell / 2;
    const x2 = offsetX + toCol * cell + cell / 2;
    const y2 = offsetY + toRow * cell + cell / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.fillRect(offsetX + fromCol * cell, offsetY + fromRow * cell, cell, cell);
    ctx.fillRect(offsetX + toCol * cell, offsetY + toRow * cell, cell, cell);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
}

function drawTargets(ctx, frame, cell, offsetX, offsetY, now) {
    const legal = frame.legal || [];
    const size = frame.size;

    for (const index of legal) {
        const row = Math.floor(index / size);
        const col = index % size;
        const x = offsetX + col * cell + cell / 2;
        const y = offsetY + row * cell + cell / 2;
        const capture = frame.selected >= 0
            && Math.abs(Math.floor(frame.selected / size) - row) === 2;

        ctx.save();
        ctx.fillStyle = capture
            ? `rgba(251, 113, 133, ${0.26 + 0.14 * Math.sin(now / 240)})`
            : `rgba(94, 234, 212, ${0.18 + 0.12 * Math.sin(now / 260)})`;
        ctx.shadowColor = capture ? 'rgba(251, 113, 133, 0.8)' : 'rgba(94, 234, 212, 0.8)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = capture ? 'rgba(251, 113, 133, 0.55)' : 'rgba(94, 234, 212, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

function drawPieces(ctx, frame, cell, offsetX, offsetY, now) {
    const size = frame.size;
    const radius = cell * 0.34;

    for (let index = 0; index < frame.cells.length; index++) {
        const piece = frame.cells[index];
        if (piece === 0) {
            continue;
        }

        const row = Math.floor(index / size);
        const col = index % size;
        const x = offsetX + col * cell + cell / 2;
        const y = offsetY + row * cell + cell / 2;
        const player = piece === PLAYER_MAN || piece === PLAYER_KING;
        const king = piece === PLAYER_KING || piece === AI_KING;
        const selected = index === frame.selected;

        ctx.save();
        ctx.shadowColor = selected
            ? 'rgba(251, 191, 36, 0.9)'
            : player ? 'rgba(94, 234, 212, 0.6)' : 'rgba(251, 113, 133, 0.6)';
        ctx.shadowBlur = selected ? cell * 0.5 : cell * 0.32;

        const gradient = ctx.createRadialGradient(
            x - radius * 0.3,
            y - radius * 0.35,
            radius * 0.18,
            x,
            y,
            radius);
        if (player) {
            gradient.addColorStop(0, '#a7f3d0');
            gradient.addColorStop(1, '#0f766e');
        } else {
            gradient.addColorStop(0, '#fecdd3');
            gradient.addColorStop(1, '#9f1239');
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = selected
            ? 'rgba(251, 191, 36, 0.95)'
            : player ? 'rgba(94, 234, 212, 0.75)' : 'rgba(251, 113, 133, 0.75)';
        ctx.lineWidth = selected ? 2 : 1.4;
        ctx.stroke();
        ctx.restore();

        if (king) {
            drawCrown(ctx, x, y, radius, player);
        }

        if (selected) {
            ctx.save();
            ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + 0.25 * Math.sin(now / 180)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(x, y, radius + cell * 0.1, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }
}

function drawCrown(ctx, x, y, radius, player) {
    ctx.save();
    ctx.translate(x, y - radius * 0.06);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.52, radius * 0.3);
    ctx.lineTo(-radius * 0.52, -radius * 0.12);
    ctx.lineTo(-radius * 0.22, radius * 0.12);
    ctx.lineTo(0, -radius * 0.34);
    ctx.lineTo(radius * 0.22, radius * 0.12);
    ctx.lineTo(radius * 0.52, -radius * 0.12);
    ctx.lineTo(radius * 0.52, radius * 0.3);
    ctx.closePath();
    ctx.fillStyle = player ? 'rgba(254, 240, 138, 0.95)' : 'rgba(253, 224, 71, 0.92)';
    ctx.shadowColor = 'rgba(250, 204, 21, 0.8)';
    ctx.shadowBlur = 8;
    ctx.fill();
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
