// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹记忆翻牌的渲染与输入层：翻牌判定、配对与计时都在 C# (MemoryGame)，
// 这里只负责牌面绘制与点击命中。

const BEST_KEY = 'memory.bests';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    hitAreas: []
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

export function loadBests() {
    try {
        const raw = window.localStorage.getItem(BEST_KEY);
        if (!raw) {
            return [];
        }

        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map((value) => Number(value) || 0) : [];
    } catch {
        return [];
    }
}

export function saveBests(values) {
    try {
        window.localStorage.setItem(BEST_KEY, JSON.stringify(values));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function playSound(kind) {
    if (kind === 'flip') {
        playTone({ from: 560, to: 700, duration: 0.05, volume: 0.02 });
    } else if (kind === 'solve') {
        playTone({ from: 600, to: 980, duration: 0.2, volume: 0.045 });
    } else {
        playTone({ from: 420, to: 320, duration: 0.08, volume: 0.03 });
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

    const board = view.canvas.parentElement;
    if (board) {
        board.style.aspectRatio = `${frame.columns} / ${frame.rows}`;
    }

    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    const columns = frame.columns;
    const rows = frame.rows;

    const cell = Math.min(view.canvas.width / columns, view.canvas.height / rows);
    const offsetX = (view.canvas.width - cell * columns) / 2;
    const offsetY = (view.canvas.height - cell * rows) / 2;
    const now = frame.time || 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, view.canvas.width, view.canvas.height);

    const bg = ctx.createLinearGradient(0, 0, view.canvas.width, view.canvas.height);
    bg.addColorStop(0, '#071120');
    bg.addColorStop(1, '#040810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.canvas.width, view.canvas.height);

    ctx.translate(offsetX, offsetY);
    view.hitAreas = [];

    for (let index = 0; index < frame.cards.length; index++) {
        const card = frame.cards[index];
        const x = (index % columns) * cell;
        const y = Math.floor(index / columns) * cell;
        view.hitAreas.push({ index, x: x + offsetX, y: y + offsetY, size: cell });
        drawCard(ctx, card, x, y, cell, now, frame.status === 'solved');
    }
}

function drawCard(ctx, card, x, y, cell, now, solved) {
    const pad = cell * 0.06;
    const size = cell - pad * 2;
    const hidden = card.s === 0;
    const matched = card.s === 2;

    ctx.save();
    ctx.translate(x + pad, y + pad);

    if (hidden) {
        ctx.shadowColor = 'rgba(56, 189, 248, 0.5)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = 'rgba(13, 43, 70, 0.95)';
        roundRect(ctx, 0, 0, size, size, cell * 0.14);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = Math.max(1, cell * 0.02);
        roundRect(ctx, x + pad, y + pad, size, size, cell * 0.14);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)';
        ctx.lineWidth = Math.max(1, cell * 0.016);
        ctx.beginPath();
        ctx.moveTo(x + cell * 0.32, y + cell * 0.32);
        ctx.lineTo(x + cell * 0.68, y + cell * 0.68);
        ctx.moveTo(x + cell * 0.68, y + cell * 0.32);
        ctx.lineTo(x + cell * 0.32, y + cell * 0.68);
        ctx.stroke();
        return;
    }

    const hue = (card.v * 47 + 170) % 360;
    const color = `hsl(${hue}, 85%, 62%)`;

    ctx.shadowColor = color;
    ctx.shadowBlur = matched ? 20 : 14;
    ctx.fillStyle = matched ? 'rgba(16, 74, 62, 0.95)' : 'rgba(12, 32, 52, 0.98)';
    roundRect(ctx, 0, 0, size, size, cell * 0.14);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, cell * 0.022);
    roundRect(ctx, x + pad, y + pad, size, size, cell * 0.14);
    ctx.stroke();

    const pulse = matched ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(now / 260)) : 1;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = color;
    ctx.font = `700 ${cell * 0.4}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(card.v + 1), x + cell / 2, y + cell * 0.54);
    ctx.restore();

    if (matched && solved) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
        ctx.lineWidth = Math.max(1, cell * 0.02);
        roundRect(ctx, x + pad, y + pad, size, size, cell * 0.14);
        ctx.stroke();
    }
}

function roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

function onPointerDown(event) {
    if (!view.canvas) {
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    const scaleX = view.canvas.width / Math.max(1, rect.width);
    const scaleY = view.canvas.height / Math.max(1, rect.height);
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;

    for (const area of view.hitAreas) {
        if (px >= area.x && py >= area.y && px < area.x + area.size && py < area.y + area.size) {
            send(`flip:${area.index}`);
            return;
        }
    }
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const lower = event.key.length === 1 ? event.key.toLowerCase() : '';
    if (lower === 'r' || event.key === 'Enter') {
        event.preventDefault();
        send('restart');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
