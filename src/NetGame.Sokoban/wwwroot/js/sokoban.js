// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹推箱子的渲染与输入层：移动、推动、撤销与过关判定都在 C# (SokobanGame)，
// 这里只负责格子绘制、键盘与滑动输入。

const BEST_KEY = 'sokoban.bests';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    state: null,
    disposed: true,
    pointer: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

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
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
    }

    view.canvas = null;
    view.ctx = null;
}

export function render(state) {
    if (!state) {
        return;
    }

    view.state = state;

    const board = view.canvas?.parentElement;
    if (board) {
        board.style.aspectRatio = `${state.width} / ${state.height}`;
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
    switch (kind) {
        case 'move':
            playTone({ from: 480, to: 420, duration: 0.04, volume: 0.02 });
            break;
        case 'undo':
            playTone({ from: 360, to: 520, duration: 0.06, volume: 0.025 });
            break;
        case 'restart':
            playTone({ from: 300, to: 200, duration: 0.1, volume: 0.03 });
            break;
        case 'solve':
            playTone({ from: 560, to: 880, duration: 0.2, volume: 0.045 });
            break;
        case 'level':
            playTone({ from: 620, to: 960, duration: 0.14, volume: 0.04 });
            break;
        default:
            playTone({ from: 420, to: 420, duration: 0.04, volume: 0.02 });
            break;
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
}

function draw(state, timestamp) {
    const ctx = view.ctx;
    if (!ctx) {
        return;
    }

    const cols = state.width;
    const rows = state.height;
    const scaleX = view.canvas.width / cols;
    const scaleY = view.canvas.height / rows;

    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, cols, rows);

    const bg = ctx.createLinearGradient(0, 0, cols, rows);
    bg.addColorStop(0, '#071019');
    bg.addColorStop(1, '#04070d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cols, rows);

    const walls = new Set(state.walls);
    const targets = new Set(state.targets);
    const boxes = new Set(state.boxes);
    const onTarget = new Set(state.onTarget);
    const pulse = 0.5 + 0.5 * Math.sin(timestamp / 420);

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const index = y * cols + x;

            if (walls.has(index)) {
                drawWall(ctx, x, y);
                continue;
            }

            ctx.fillStyle = 'rgba(94, 234, 212, 0.03)';
            roundRect(ctx, x + 0.08, y + 0.08, 0.84, 0.84, 0.12);
            ctx.fill();

            if (targets.has(index)) {
                drawTarget(ctx, x, y, pulse);
            }

            if (boxes.has(index)) {
                drawBox(ctx, x, y, onTarget.has(index));
            }
        }
    }

    drawPlayer(ctx, state.player, cols, timestamp);
}

function drawWall(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#123245';
    roundRect(ctx, x + 0.04, y + 0.04, 0.92, 0.92, 0.16);
    ctx.fill();

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.32)';
    ctx.lineWidth = 0.06;
    roundRect(ctx, x + 0.08, y + 0.08, 0.84, 0.84, 0.14);
    ctx.stroke();

    ctx.fillStyle = 'rgba(94, 234, 212, 0.1)';
    roundRect(ctx, x + 0.2, y + 0.2, 0.6, 0.18, 0.06);
    ctx.fill();
    ctx.restore();
}

function drawTarget(ctx, x, y, pulse) {
    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + pulse * 0.35})`;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.arc(x + 0.5, y + 0.5, 0.2 + pulse * 0.04, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(56, 189, 248, ${0.16 + pulse * 0.12})`;
    ctx.beginPath();
    ctx.arc(x + 0.5, y + 0.5, 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawBox(ctx, x, y, settled) {
    const color = settled ? '#34d399' : '#fbbf24';

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = settled ? '#0f766e' : '#92400e';
    roundRect(ctx, x + 0.14, y + 0.14, 0.72, 0.72, 0.12);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = color;
    ctx.lineWidth = 0.06;
    roundRect(ctx, x + 0.14, y + 0.14, 0.72, 0.72, 0.12);
    ctx.stroke();

    ctx.strokeStyle = settled ? 'rgba(52, 211, 153, 0.6)' : 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(x + 0.3, y + 0.5);
    ctx.lineTo(x + 0.7, y + 0.5);
    ctx.moveTo(x + 0.5, y + 0.3);
    ctx.lineTo(x + 0.5, y + 0.7);
    ctx.stroke();
}

function drawPlayer(ctx, index, cols, timestamp) {
    const x = (index % cols) + 0.5;
    const y = Math.floor(index / cols) + 0.5;
    const bob = Math.sin(timestamp / 300) * 0.03;

    ctx.save();
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(x, y + bob, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#04121b';
    ctx.beginPath();
    ctx.arc(x - 0.1, y + bob - 0.04, 0.05, 0, Math.PI * 2);
    ctx.arc(x + 0.1, y + bob - 0.04, 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(4, 18, 27, 0.65)';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.arc(x, y + bob + 0.02, 0.13, 0.2, Math.PI - 0.2);
    ctx.stroke();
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

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    switch (key) {
        case 'ArrowUp':
            event.preventDefault();
            send('up');
            return;
        case 'ArrowDown':
            event.preventDefault();
            send('down');
            return;
        case 'ArrowLeft':
            event.preventDefault();
            send('left');
            return;
        case 'ArrowRight':
            event.preventDefault();
            send('right');
            return;
        case 'Enter':
            event.preventDefault();
            send('start');
            return;
    }

    if (lower === 'w') {
        event.preventDefault();
        send('up');
    } else if (lower === 's') {
        event.preventDefault();
        send('down');
    } else if (lower === 'a') {
        event.preventDefault();
        send('left');
    } else if (lower === 'd') {
        event.preventDefault();
        send('right');
    } else if (lower === 'z' || lower === 'u' || key === 'Backspace') {
        event.preventDefault();
        send('undo');
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (lower === 'n') {
        event.preventDefault();
        send('next');
    }
}

function onPointerDown(event) {
    view.pointer = { x: event.clientX, y: event.clientY };
}

function onPointerCancel() {
    view.pointer = null;
}

function onPointerUp(event) {
    const start = view.pointer;
    view.pointer = null;
    if (!start) {
        return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 22) {
        return;
    }

    if (absX > absY) {
        send(dx > 0 ? 'right' : 'left');
    } else {
        send(dy > 0 ? 'down' : 'up');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
