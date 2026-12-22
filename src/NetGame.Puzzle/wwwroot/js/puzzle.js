// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹数字华容道的渲染与输入层：滑动判定、打乱与完成判定都在 C# (PuzzleGame)，
// 这里只负责棋盘绘制、点击命中与键盘方向键的采集。

const BEST_KEY = 'puzzle.bests';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    state: null,
    disposed: true,
    flashUntil: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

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
    view.state = null;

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

export function render(state) {
    if (!state) {
        return;
    }

    view.state = state;
    view.flashUntil = performance.now() + 160;

    const board = view.canvas?.parentElement;
    if (board) {
        board.style.aspectRatio = '1 / 1';
    }

    resize();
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
    if (kind === 'slide') {
        playTone({ from: 620, to: 520, duration: 0.04, volume: 0.02 });
    } else if (kind === 'solve') {
        playTone({ from: 560, to: 980, duration: 0.2, volume: 0.045 });
    } else {
        playTone({ from: 420, to: 300, duration: 0.08, volume: 0.03 });
    }
}

function loop(timestamp) {
    if (view.disposed) {
        return;
    }

    if (view.state) {
        draw(view.state, timestamp);
    }

    requestAnimationFrame(loop);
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

    if (view.state) {
        draw(view.state, performance.now());
    }
}

function draw(state, now) {
    const ctx = view.ctx;
    if (!ctx) {
        return;
    }

    const size = state.size;
    const scale = Math.min(view.canvas.width, view.canvas.height) / size;
    const offsetX = (view.canvas.width - scale * size) / 2;
    const offsetY = (view.canvas.height - scale * size) / 2;
    const flash = now < view.flashUntil;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, view.canvas.width, view.canvas.height);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, '#071120');
    bg.addColorStop(1, '#040810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.08)';
    ctx.lineWidth = 0.02;
    for (let i = 1; i < size; i++) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
    }

    for (let index = 0; index < state.tiles.length; index++) {
        const value = state.tiles[index];
        if (value <= 0) {
            continue;
        }

        const x = index % size;
        const y = Math.floor(index / size);
        drawTile(ctx, x, y, value, size, flash);
    }

    if (state.status === 'solved') {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 0.06;
        ctx.strokeRect(0.06, 0.06, size - 0.12, size - 0.12);
    }
}

function drawTile(ctx, x, y, value, size, flash) {
    const done = value === y * size + x + 1;
    const pad = 0.06;

    ctx.save();
    ctx.shadowColor = done ? '#34d399' : '#5eead4';
    ctx.shadowBlur = flash ? 18 : 10;
    ctx.fillStyle = done ? 'rgba(16, 74, 62, 0.95)' : 'rgba(15, 43, 66, 0.95)';
    roundRect(ctx, x + pad, y + pad, 1 - pad * 2, 1 - pad * 2, 0.14);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = done ? 'rgba(52, 211, 153, 0.75)' : 'rgba(94, 234, 212, 0.4)';
    ctx.lineWidth = 0.035;
    roundRect(ctx, x + pad, y + pad, 1 - pad * 2, 1 - pad * 2, 0.14);
    ctx.stroke();

    ctx.fillStyle = done ? '#a7f3d0' : '#d7f5ef';
    ctx.font = `600 ${value >= 10 ? 0.44 : 0.52}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value), x + 0.5, y + 0.54);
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
    if (!view.canvas || !view.state) {
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    const size = view.state.size;
    const scale = Math.min(rect.width, rect.height) / size;
    const offsetX = (rect.width - scale * size) / 2 + rect.left;
    const offsetY = (rect.height - scale * size) / 2 + rect.top;

    const x = Math.floor((event.clientX - offsetX) / scale);
    const y = Math.floor((event.clientY - offsetY) / scale);

    if (x < 0 || y < 0 || x >= size || y >= size) {
        return;
    }

    send(`cell:${x}:${y}`);
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowUp' || lower === 'w') {
        event.preventDefault();
        send('up');
    } else if (key === 'ArrowDown' || lower === 's') {
        event.preventDefault();
        send('down');
    } else if (key === 'ArrowLeft' || lower === 'a') {
        event.preventDefault();
        send('left');
    } else if (key === 'ArrowRight' || lower === 'd') {
        event.preventDefault();
        send('right');
    } else if (lower === 'r' || key === 'Enter') {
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
