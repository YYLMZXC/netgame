// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹黑白棋的渲染与输入层：夹吃、跳过与电脑搜索都在 C# (ReversiGame)，
// 这里只负责画棋盘、棋子与可落点，并把点击/按键转成 place 指令。

const BEST_KEY = 'reversi.best';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    grid: null,
    cursor: -1
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.grid = null;
    view.cursor = -1;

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
    try {
        return Number(window.localStorage.getItem(BEST_KEY)) || 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem(BEST_KEY, String(Number(value) || 0));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function playSound(kind) {
    if (kind === 'place') {
        playTone({ from: 420, to: 300, duration: 0.07, volume: 0.028 });
    } else if (kind === 'illegal') {
        playTone({ from: 200, to: 150, duration: 0.09, volume: 0.022 });
    } else if (kind === 'over') {
        playTone({ from: 620, to: 260, duration: 0.28, volume: 0.038 });
    } else {
        playTone({ from: 420, to: 700, duration: 0.14, volume: 0.035 });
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
    const cssWidth = Math.max(1, Math.round(rect.width));
    const cssHeight = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(cssWidth * dpr);
    view.canvas.height = Math.round(cssHeight * dpr);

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
    const width = view.canvas.width;
    const height = view.canvas.height;
    const size = frame.size;
    const pad = Math.min(width, height) * 0.03;
    const cell = Math.min((width - pad * 2) / size, (height - pad * 2) / size);
    const offsetX = (width - cell * size) / 2;
    const offsetY = (height - cell * size) / 2;
    const now = frame.time || 0;

    view.grid = { size, cell, offsetX, offsetY };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#061021');
    bg.addColorStop(1, '#03060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 棋盘格
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dark = (x + y) % 2 === 0;
            ctx.fillStyle = dark ? 'rgba(11, 30, 49, 0.95)' : 'rgba(16, 42, 66, 0.95)';
            ctx.fillRect(offsetX + x * cell, offsetY + y * cell, cell, cell);
        }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = Math.max(1.5, cell * 0.05);
    ctx.strokeRect(offsetX, offsetY, size * cell, size * cell);

    // 可落点
    for (const index of frame.legal) {
        const cx = offsetX + ((index % size) + 0.5) * cell;
        const cy = offsetY + (Math.floor(index / size) + 0.5) * cell;
        const pulse = 0.45 + 0.35 * Math.abs(Math.sin(now / 420 + index));

        ctx.save();
        ctx.fillStyle = `rgba(125, 211, 252, ${pulse.toFixed(3)})`;
        ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
        ctx.shadowBlur = cell * 0.4;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 棋子
    for (let index = 0; index < frame.cells.length; index++) {
        const value = frame.cells[index];
        if (!value) {
            continue;
        }

        const cx = offsetX + ((index % size) + 0.5) * cell;
        const cy = offsetY + (Math.floor(index / size) + 0.5) * cell;
        drawDisc(ctx, cx, cy, cell * 0.4, value === 1, now);
    }

    // 最近两步
    drawLastRing(ctx, frame, frame.lastAi, cell, offsetX, offsetY, 'rgba(251, 191, 36, 0.85)');
    drawLastRing(ctx, frame, frame.lastPlayer, cell, offsetX, offsetY, 'rgba(56, 189, 248, 0.9)');

    if (view.cursor >= 0 && frame.status === 'running' && frame.current === 1) {
        const cx = offsetX + ((view.cursor % size) + 0.5) * cell;
        const cy = offsetY + (Math.floor(view.cursor / size) + 0.5) * cell;
        ctx.strokeStyle = 'rgba(148, 197, 255, 0.5)';
        ctx.lineWidth = Math.max(1.5, cell * 0.04);
        ctx.setLineDash([cell * 0.14, cell * 0.1]);
        ctx.strokeRect(cx - cell * 0.44, cy - cell * 0.44, cell * 0.88, cell * 0.88);
        ctx.setLineDash([]);
    }
}

function drawDisc(ctx, cx, cy, r, isBlack, now) {
    ctx.save();

    if (isBlack) {
        ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
        ctx.shadowBlur = r * 1.5;
        const gradient = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.12, cx, cy, r);
        gradient.addColorStop(0, '#1e3a5f');
        gradient.addColorStop(1, '#04070f');
        ctx.fillStyle = gradient;
    } else {
        ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
        ctx.shadowBlur = r * 1.4;
        const gradient = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.12, cx, cy, r);
        gradient.addColorStop(0, '#fff7ed');
        gradient.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = gradient;
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = isBlack ? 'rgba(125, 211, 252, 0.9)' : 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.stroke();

    // 高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.26, cy - r * 0.3, r * 0.3, r * 0.18, -0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawLastRing(ctx, frame, index, cell, offsetX, offsetY, color) {
    if (index < 0 || !frame.cells[index]) {
        return;
    }

    const size = frame.size;
    const cx = offsetX + ((index % size) + 0.5) * cell;
    const cy = offsetY + (Math.floor(index / size) + 0.5) * cell;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, cell * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

function hitTest(event) {
    if (!view.canvas || !view.grid) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const cell = Math.min(rect.width / view.grid.size, rect.height / view.grid.size);
    const offsetX = (rect.width - cell * view.grid.size) / 2;
    const offsetY = (rect.height - cell * view.grid.size) / 2;
    const px = event.clientX - rect.left - offsetX;
    const py = event.clientY - rect.top - offsetY;

    if (px < 0 || py < 0) {
        return -1;
    }

    const col = Math.floor(px / cell);
    const row = Math.floor(py / cell);
    if (col < 0 || col >= view.grid.size || row < 0 || row >= view.grid.size) {
        return -1;
    }

    return row * view.grid.size + col;
}

function onPointerDown(event) {
    const index = hitTest(event);
    if (index < 0) {
        return;
    }

    view.cursor = index;
    send(`place:${index}`);
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key === 'r') {
        event.preventDefault();
        view.cursor = -1;
        send('restart');
        return;
    }

    if (!view.grid || !view.lastFrame) {
        return;
    }

    const size = view.grid.size;

    if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        if (view.cursor < 0) {
            view.cursor = Math.floor(size / 2) * size + Math.floor(size / 2);
            return;
        }

        let col = view.cursor % size;
        let row = Math.floor(view.cursor / size);
        if (event.key === 'ArrowLeft' && col > 0) {
            col--;
        } else if (event.key === 'ArrowRight' && col < size - 1) {
            col++;
        } else if (event.key === 'ArrowUp' && row > 0) {
            row--;
        } else if (event.key === 'ArrowDown' && row < size - 1) {
            row++;
        }

        view.cursor = row * size + col;
        return;
    }

    if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        if (view.cursor < 0) {
            view.cursor = Math.floor(size / 2) * size + Math.floor(size / 2);
            return;
        }

        send(`place:${view.cursor}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
