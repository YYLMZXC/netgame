// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹迷宫的渲染与输入层：迷宫生成、移动判定、宝石与计时都在 C# (MazeGame)，
// 这里只负责画墙、宝石、出口与玩家，并把按键/滑动转成方向指令。

const BEST_KEY = 'maze.best';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    pointer: null,
    grid: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.pointer = null;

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
    view.lastFrame = null;
    view.pointer = null;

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
    if (kind === 'move') {
        playTone({ from: 320, to: 280, duration: 0.035, volume: 0.012 });
    } else if (kind === 'gem') {
        playTone({ from: 720, to: 1080, duration: 0.12, volume: 0.03 });
    } else if (kind === 'clear') {
        playTone({ from: 520, to: 900, duration: 0.18, volume: 0.035 });
    } else if (kind === 'locked') {
        playTone({ from: 220, to: 160, duration: 0.12, volume: 0.03 });
    } else if (kind === 'over') {
        playTone({ from: 480, to: 140, duration: 0.3, volume: 0.04 });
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
    const cols = frame.cols;
    const rows = frame.rows;
    const pad = Math.min(width, height) * 0.03;
    const cell = Math.min((width - pad * 2) / cols, (height - pad * 2) / rows);
    const offsetX = (width - cell * cols) / 2;
    const offsetY = (height - cell * rows) / 2;
    const now = frame.time || 0;

    view.grid = { cols, rows, cell, offsetX, offsetY };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#061021');
    bg.addColorStop(1, '#03060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 地面
    const floor = ctx.createRadialGradient(
        offsetX + (cols * cell) / 2,
        offsetY + (rows * cell) / 2,
        cell,
        offsetX + (cols * cell) / 2,
        offsetY + (rows * cell) / 2,
        Math.max(cols, rows) * cell * 0.62
    );
    floor.addColorStop(0, 'rgba(14, 38, 62, 0.95)');
    floor.addColorStop(1, 'rgba(6, 14, 26, 0.95)');
    ctx.fillStyle = floor;
    ctx.fillRect(offsetX, offsetY, cols * cell, rows * cell);

    drawWalls(ctx, frame, cell, offsetX, offsetY, width);

    // 宝石
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if (!frame.gems[y * cols + x]) {
                continue;
            }

            const cx = offsetX + (x + 0.5) * cell;
            const cy = offsetY + (y + 0.5) * cell;
            drawGem(ctx, cx, cy, cell * 0.26, now + (x + y) * 220);
        }
    }

    // 出口
    const exitCx = offsetX + (frame.exitX + 0.5) * cell;
    const exitCy = offsetY + (frame.exitY + 0.5) * cell;
    drawExit(ctx, exitCx, exitCy, cell, frame.gemsLeft === 0, now);

    // 玩家
    const px = offsetX + (frame.px + 0.5) * cell;
    const py = offsetY + (frame.py + 0.5) * cell;
    drawPlayer(ctx, px, py, cell * 0.3, now);
}

function drawWalls(ctx, frame, cell, offsetX, offsetY, width) {
    const cols = frame.cols;
    const rows = frame.rows;

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = Math.max(1.5, width * 0.004);
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(34, 211, 238, 0.75)';
    ctx.shadowBlur = Math.max(4, cell * 0.3);

    ctx.beginPath();
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const cellIndex = y * cols + x;
            if (frame.right[cellIndex]) {
                const wx = offsetX + (x + 1) * cell;
                ctx.moveTo(wx, offsetY + y * cell);
                ctx.lineTo(wx, offsetY + (y + 1) * cell);
            }

            if (frame.down[cellIndex]) {
                const wy = offsetY + (y + 1) * cell;
                ctx.moveTo(offsetX + x * cell, wy);
                ctx.lineTo(offsetX + (x + 1) * cell, wy);
            }
        }
    }

    ctx.stroke();
    ctx.restore();
}

function drawGem(ctx, cx, cy, r, phase) {
    const pulse = 0.82 + 0.18 * Math.sin(phase / 260);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
    ctx.shadowBlur = r * 1.6;

    const gradient = ctx.createLinearGradient(-r, -r, r, r);
    gradient.addColorStop(0, '#fde68a');
    gradient.addColorStop(1, '#f59e0b');
    ctx.fillStyle = gradient;
    ctx.fillRect(-r * pulse, -r * pulse, r * 2 * pulse, r * 2 * pulse);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.strokeRect(-r * pulse, -r * pulse, r * 2 * pulse, r * 2 * pulse);
    ctx.restore();
}

function drawExit(ctx, cx, cy, cell, open, now) {
    const r = cell * 0.34;
    const pulse = 0.72 + 0.28 * Math.sin(now / 320);
    const color = open ? 'rgba(94, 234, 212' : 'rgba(251, 113, 133';

    ctx.save();
    ctx.shadowColor = `${color}, 0.9)`;
    ctx.shadowBlur = cell * 0.5;

    ctx.fillStyle = `${color}, ${(0.16 + pulse * 0.16).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1 + pulse * 0.12), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `${color}, ${(0.55 + pulse * 0.4).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.6, cell * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = `${color}, 0.85)`;
    ctx.lineWidth = Math.max(1.2, cell * 0.05);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.36, cy);
    ctx.lineTo(cx + r * 0.36, cy);
    ctx.moveTo(cx, cy - r * 0.36);
    ctx.lineTo(cx, cy + r * 0.36);
    ctx.stroke();

    ctx.restore();
}

function drawPlayer(ctx, cx, cy, r, now) {
    const pulse = 0.9 + 0.1 * Math.sin(now / 180);

    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.95)';
    ctx.shadowBlur = r * 2.2;

    const gradient = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r);
    gradient.addColorStop(0, '#e0f2fe');
    gradient.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
}

function onPointerDown(event) {
    view.pointer = { x: event.clientX, y: event.clientY };
}

function onPointerUp(event) {
    const start = view.pointer;
    view.pointer = null;
    if (!start) {
        return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) {
        return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
        send(dx > 0 ? 'right' : 'left');
    } else {
        send(dy > 0 ? 'down' : 'up');
    }
}

function onPointerCancel() {
    view.pointer = null;
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key === 'ArrowUp' || key === 'w') {
        event.preventDefault();
        send('up');
        return;
    }

    if (key === 'ArrowDown' || key === 's') {
        event.preventDefault();
        send('down');
        return;
    }

    if (key === 'ArrowLeft' || key === 'a') {
        event.preventDefault();
        send('left');
        return;
    }

    if (key === 'ArrowRight' || key === 'd') {
        event.preventDefault();
        send('right');
        return;
    }

    if (key === 'r') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (key === ' ' || key === 'Enter') {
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
