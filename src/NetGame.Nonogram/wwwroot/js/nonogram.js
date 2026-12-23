// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹数织的渲染与输入层：提示计算、行列完成判定与通关判定都在 C# (NonogramGame)，
// 这里只负责画提示数字与格子、拖动涂色，并把操作转成 set 指令。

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
    hintKey: '',
    hintAt: 0
};

const paint = { active: false, value: 0, lastIndex: -1 };

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hintKey = '';
    view.hintAt = 0;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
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
    view.grid = null;
    paint.active = false;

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

export function loadBest(difficulty) {
    return loadNumber(`nonogram.best.${difficulty}`);
}

export function saveBest(difficulty, seconds) {
    saveNumber(`nonogram.best.${difficulty}`, seconds);
}

export function playSound(kind) {
    switch (kind) {
        case 'paint':
            playTone({ from: 520, to: 430, duration: 0.05, volume: 0.022 });
            break;
        case 'mark':
            playTone({ from: 360, to: 300, duration: 0.045, volume: 0.018 });
            break;
        case 'clear':
            playTone({ from: 300, to: 240, duration: 0.045, volume: 0.016 });
            break;
        case 'hint':
            playTone({ from: 640, to: 860, duration: 0.12, volume: 0.03 });
            break;
        case 'win':
            playTone({ from: 620, to: 1080, duration: 0.3, volume: 0.045 });
            break;
        default:
            playTone({ from: 470, to: 700, duration: 0.14, volume: 0.03 });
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

    const key = `${frame.size}:${frame.hint}`;
    if (key !== view.hintKey) {
        view.hintKey = key;
        view.hintAt = performance.now();
    }

    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const size = frame.size;
    const now = performance.now();

    let maxRow = 1;
    for (const clue of frame.rowClues || []) {
        maxRow = Math.max(maxRow, clue.length);
    }

    let maxCol = 1;
    for (const clue of frame.colClues || []) {
        maxCol = Math.max(maxCol, clue.length);
    }

    const pad = Math.min(width, height) * 0.03;
    const unit = Math.min(
        (width - pad * 2) / (maxRow + size),
        (height - pad * 2) / (maxCol + size));
    const cell = Math.max(6, unit);
    const totalW = cell * (maxRow + size);
    const totalH = cell * (maxCol + size);
    const startX = (width - totalW) / 2;
    const startY = (height - totalH) / 2;
    const left = startX + cell * maxRow;
    const top = startY + cell * maxCol;

    view.grid = { size, cell, left, top };

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#081420');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawCells(ctx, frame, cell, left, top);
    drawGrid(ctx, frame, cell, left, top);
    drawClues(ctx, frame, cell, left, top, maxRow, maxCol);
    drawHint(ctx, frame, cell, left, top, now);
}

function drawCells(ctx, frame, cell, left, top) {
    const size = frame.size;

    for (let index = 0; index < frame.state.length; index++) {
        const row = Math.floor(index / size);
        const col = index % size;
        const x = left + col * cell;
        const y = top + row * cell;
        const value = frame.state[index];

        if (value === 1) {
            const fill = ctx.createLinearGradient(x, y, x + cell, y + cell);
            fill.addColorStop(0, '#67e8f9');
            fill.addColorStop(1, '#0ea5e9');
            ctx.fillStyle = fill;
            ctx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        } else {
            ctx.fillStyle = 'rgba(8, 17, 27, 0.92)';
            ctx.fillRect(x, y, cell, cell);

            if (value === 2) {
                ctx.save();
                ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
                ctx.lineWidth = Math.max(1.4, cell * 0.07);
                const inset = cell * 0.28;
                ctx.beginPath();
                ctx.moveTo(x + inset, y + inset);
                ctx.lineTo(x + cell - inset, y + cell - inset);
                ctx.moveTo(x + cell - inset, y + inset);
                ctx.lineTo(x + inset, y + cell - inset);
                ctx.stroke();
                ctx.restore();
            }
        }
    }
}

function drawGrid(ctx, frame, cell, left, top) {
    const size = frame.size;

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < size; i++) {
        const x = left + i * cell;
        const y = top + i * cell;
        ctx.moveTo(x, top);
        ctx.lineTo(x, top + size * cell);
        ctx.moveTo(left, y);
        ctx.lineTo(left + size * cell, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 5; i < size; i += 5) {
        const x = left + i * cell;
        const y = top + i * cell;
        ctx.moveTo(x, top);
        ctx.lineTo(x, top + size * cell);
        ctx.moveTo(left, y);
        ctx.lineTo(left + size * cell, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(left, top, size * cell, size * cell);
    ctx.restore();
}

function drawClues(ctx, frame, cell, left, top, maxRow, maxCol) {
    const size = frame.size;
    const font = Math.max(8, Math.round(cell * 0.46));

    ctx.save();
    ctx.font = `600 ${font}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillStyle = 'rgba(148, 231, 255, 0.92)';
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'right';
    for (let row = 0; row < size; row++) {
        const clue = frame.rowClues[row] || [];
        const y = top + row * cell + cell / 2;
        for (let i = 0; i < clue.length; i++) {
            const x = left - (clue.length - i - 0.32) * cell;
            ctx.fillText(String(clue[i]), x, y);
        }
    }

    ctx.textAlign = 'center';
    for (let col = 0; col < size; col++) {
        const clue = frame.colClues[col] || [];
        const x = left + col * cell + cell / 2;
        for (let i = 0; i < clue.length; i++) {
            const y = top - (clue.length - i - 0.5) * cell;
            ctx.fillText(String(clue[i]), x, y);
        }
    }

    ctx.restore();
}

function drawHint(ctx, frame, cell, left, top, now) {
    if (frame.hint < 0) {
        return;
    }

    const elapsed = now - view.hintAt;
    if (elapsed > 1600) {
        return;
    }

    const alpha = 1 - elapsed / 1600;
    const row = Math.floor(frame.hint / frame.size);
    const col = frame.hint % frame.size;
    const x = left + col * cell;
    const y = top + row * cell;

    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.9 * alpha})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
    ctx.shadowBlur = 10;
    ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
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
    const col = Math.floor((x - grid.left) / grid.cell);
    const row = Math.floor((y - grid.top) / grid.cell);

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
    if (index < 0) {
        return;
    }

    const frame = view.lastFrame;
    const current = frame ? frame.state[index] : 0;
    const base = event.button === 2 ? 2 : (frame ? frame.mode : 1);
    paint.value = current === base ? 0 : base;
    paint.active = true;
    paint.lastIndex = index;

    send(`set:${index}:${paint.value}`);

    if (view.canvas.setPointerCapture && event.pointerId !== undefined) {
        try {
            view.canvas.setPointerCapture(event.pointerId);
        } catch {
            /* 某些浏览器不支持捕获，忽略 */
        }
    }

    window.focus();
}

function onPointerMove(event) {
    if (!paint.active || view.disposed) {
        return;
    }

    const index = pointToIndex(event);
    if (index < 0 || index === paint.lastIndex) {
        return;
    }

    paint.lastIndex = index;
    send(`set:${index}:${paint.value}`);
}

function onPointerUp() {
    paint.active = false;
    paint.lastIndex = -1;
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

    if (lower === 'm') {
        event.preventDefault();
        send('mode');
    } else if (lower === 'h') {
        event.preventDefault();
        send('hint');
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
