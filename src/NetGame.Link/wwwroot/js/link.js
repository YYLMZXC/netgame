// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹连连看的渲染与输入层：连线判定、计时、连击与重排都在 C# (LinkGame)，
// 这里只负责画棋盘、图案、连线特效，并把点击/按键转成命令。

const BEST_KEY = 'link.best';
const HUES = [190, 322, 46, 152, 268, 14, 210, 96, 342, 174];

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
    if (kind === 'match') {
        playTone({ from: 520, to: 820, duration: 0.1, volume: 0.03 });
    } else if (kind === 'block') {
        playTone({ from: 280, to: 200, duration: 0.08, volume: 0.022 });
    } else if (kind === 'over') {
        playTone({ from: 680, to: 320, duration: 0.26, volume: 0.038 });
    } else if (kind === 'start') {
        playTone({ from: 420, to: 700, duration: 0.14, volume: 0.035 });
    } else if (kind === 'hint') {
        playTone({ from: 760, to: 920, duration: 0.08, volume: 0.026 });
    } else if (kind === 'shuffle') {
        playTone({ from: 340, to: 600, duration: 0.16, volume: 0.028 });
    } else if (kind === 'cancel') {
        playTone({ from: 380, to: 300, duration: 0.05, volume: 0.018 });
    } else {
        playTone({ from: 600, to: 660, duration: 0.04, volume: 0.018 });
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
    const cell = Math.min(width / cols, height / rows);
    const offsetX = (width - cell * cols) / 2;
    const offsetY = (height - cell * rows) / 2;
    const now = frame.time || 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#071120');
    bg.addColorStop(1, '#040810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    view.grid = { cols, rows, cell, offsetX, offsetY };

    // 棋盘格底纹
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let col = 1; col < cols; col++) {
        ctx.beginPath();
        ctx.moveTo(offsetX + col * cell, offsetY);
        ctx.lineTo(offsetX + col * cell, offsetY + rows * cell);
        ctx.stroke();
    }
    for (let row = 1; row < rows; row++) {
        ctx.beginPath();
        ctx.moveTo(offsetX, offsetY + row * cell);
        ctx.lineTo(offsetX + cols * cell, offsetY + row * cell);
        ctx.stroke();
    }

    for (let index = 0; index < frame.cells.length; index++) {
        const kind = frame.cells[index];
        if (!kind) {
            continue;
        }

        const col = index % cols;
        const row = Math.floor(index / cols);
        drawTile(ctx, kind, offsetX + col * cell, offsetY + row * cell, cell, 1, 1, now);
    }

    if (frame.selected >= 0 && frame.selected < frame.cells.length) {
        drawFrame(ctx, frame.selected, cell, offsetX, offsetY, 'rgba(125, 211, 252, 0.95)', Math.max(2, cell * 0.05), false, now);
    }

    if (frame.hintTime > 0) {
        const alpha = 0.35 + 0.35 * Math.abs(Math.sin(now / 220));
        const color = `rgba(251, 191, 36, ${alpha.toFixed(3)})`;
        const lw = Math.max(2, cell * 0.05);
        if (frame.hintA >= 0 && frame.hintA < frame.cells.length) {
            drawFrame(ctx, frame.hintA, cell, offsetX, offsetY, color, lw, true, now);
        }
        if (frame.hintB >= 0 && frame.hintB < frame.cells.length) {
            drawFrame(ctx, frame.hintB, cell, offsetX, offsetY, color, lw, true, now);
        }
    }

    if (view.cursor >= 0 && frame.status === 'running' && view.cursor < frame.cells.length) {
        drawFrame(ctx, view.cursor, cell, offsetX, offsetY, 'rgba(148, 197, 255, 0.42)', Math.max(1.5, cell * 0.03), true, now);
    }

    if (frame.effect > 0 && frame.path && frame.path.length >= 2) {
        drawPath(ctx, frame, cell, offsetX, offsetY);
    }
}

function drawFrame(ctx, index, cell, offsetX, offsetY, color, lineWidth, dashed, now) {
    const cols = view.grid.cols;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const pad = cell * 0.06;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (dashed) {
        ctx.setLineDash([cell * 0.16, cell * 0.12]);
        ctx.lineDashOffset = -now / 60;
    }
    roundRect(ctx, offsetX + col * cell + pad, offsetY + row * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.2);
    ctx.stroke();
    ctx.restore();
}

function drawPath(ctx, frame, cell, offsetX, offsetY) {
    const t = frame.effect;
    const px = (p) => offsetX + (p.x + 0.5) * cell;
    const py = (p) => offsetY + (p.y + 0.5) * cell;

    ctx.save();
    ctx.globalAlpha = 0.25 + t * 0.75;
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = Math.max(2, cell * 0.1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = cell * 0.8;

    ctx.beginPath();
    ctx.moveTo(px(frame.path[0]), py(frame.path[0]));
    for (let i = 1; i < frame.path.length; i++) {
        ctx.lineTo(px(frame.path[i]), py(frame.path[i]));
    }
    ctx.stroke();

    // 拐点亮点
    for (let i = 1; i < frame.path.length - 1; i++) {
        ctx.beginPath();
        ctx.arc(px(frame.path[i]), py(frame.path[i]), cell * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
        ctx.fill();
    }

    // 两端爆闪
    const last = frame.path[frame.path.length - 1];
    for (const point of [frame.path[0], last]) {
        ctx.beginPath();
        ctx.arc(px(point), py(point), cell * (0.28 + (1 - t) * 0.36), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(125, 211, 252, ${(t * 0.8).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, cell * 0.05);
        ctx.stroke();
    }

    ctx.restore();
}

function drawTile(ctx, kind, x, y, cell, scale, alpha, now) {
    const hue = HUES[(kind - 1) % HUES.length];
    const size = cell * 0.82;
    const half = size / 2;
    const cx = x + cell / 2;
    const cy = y + cell / 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // 牌底
    const gradient = ctx.createLinearGradient(-half, -half, half, half);
    gradient.addColorStop(0, `hsla(${hue}, 62%, 26%, 0.95)`);
    gradient.addColorStop(1, `hsla(${hue}, 70%, 14%, 0.95)`);
    ctx.fillStyle = gradient;
    roundRect(ctx, -half, -half, size, size, cell * 0.18);
    ctx.fill();

    ctx.strokeStyle = `hsla(${hue}, 92%, 66%, 0.55)`;
    ctx.lineWidth = Math.max(1, cell * 0.02);
    roundRect(ctx, -half, -half, size, size, cell * 0.18);
    ctx.stroke();

    // 图案
    ctx.shadowColor = `hsla(${hue}, 95%, 66%, 0.9)`;
    ctx.shadowBlur = cell * 0.28;
    ctx.strokeStyle = `hsl(${hue}, 95%, 72%)`;
    ctx.fillStyle = `hsl(${hue}, 95%, 70%)`;
    ctx.lineWidth = Math.max(1.5, cell * 0.055);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    drawGlyph(ctx, kind, cell * 0.24, now + kind);

    ctx.restore();
}

function drawGlyph(ctx, kind, r, phase) {
    const spin = 0;
    ctx.beginPath();

    switch (kind) {
        case 1:
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
            break;
        case 2:
            roundRect(ctx, -r, -r, r * 2, r * 2, r * 0.3);
            ctx.stroke();
            break;
        case 3:
            ctx.moveTo(0, -r);
            ctx.lineTo(r, r * 0.82);
            ctx.lineTo(-r, r * 0.82);
            ctx.closePath();
            ctx.stroke();
            break;
        case 4:
            ctx.moveTo(0, -r);
            ctx.lineTo(r, 0);
            ctx.lineTo(0, r);
            ctx.lineTo(-r, 0);
            ctx.closePath();
            ctx.fill();
            break;
        case 5:
            starPath(ctx, 0, 0, r, r * 0.45, 5, -Math.PI / 2);
            ctx.fill();
            break;
        case 6:
            polygonPath(ctx, 0, 0, r, 6, spin);
            ctx.stroke();
            break;
        case 7:
            ctx.moveTo(-r, 0);
            ctx.lineTo(r, 0);
            ctx.moveTo(0, -r);
            ctx.lineTo(0, r);
            ctx.stroke();
            break;
        case 8:
            ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 9:
            heartPath(ctx, r);
            ctx.fill();
            break;
        default:
            ctx.moveTo(0, -r);
            ctx.bezierCurveTo(r * 1.1, -r * 0.1, r * 0.62, r, 0, r);
            ctx.bezierCurveTo(-r * 0.62, r, -r * 1.1, -r * 0.1, 0, -r);
            ctx.closePath();
            ctx.fill();
            break;
    }
}

function starPath(ctx, cx, cy, outer, inner, points, rotation) {
    for (let i = 0; i < points * 2; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = rotation + (i * Math.PI) / points;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }
    ctx.closePath();
}

function polygonPath(ctx, cx, cy, radius, sides, rotation) {
    for (let i = 0; i < sides; i++) {
        const angle = rotation + (i * Math.PI * 2) / sides;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }
    ctx.closePath();
}

function heartPath(ctx, r) {
    ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 1.45, -r * 0.15, -r * 0.72, -r * 1.1, 0, -r * 0.42);
    ctx.bezierCurveTo(r * 0.72, -r * 1.1, r * 1.45, -r * 0.15, 0, r * 0.9);
    ctx.closePath();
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

function hitTest(event) {
    if (!view.canvas || !view.grid) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const cell = Math.min(rect.width / view.grid.cols, rect.height / view.grid.rows);
    const offsetX = (rect.width - cell * view.grid.cols) / 2;
    const offsetY = (rect.height - cell * view.grid.rows) / 2;
    const px = event.clientX - rect.left - offsetX;
    const py = event.clientY - rect.top - offsetY;

    if (px < 0 || py < 0) {
        return -1;
    }

    const col = Math.floor(px / cell);
    const row = Math.floor(py / cell);
    if (col < 0 || col >= view.grid.cols || row < 0 || row >= view.grid.rows) {
        return -1;
    }

    return row * view.grid.cols + col;
}

function onPointerDown(event) {
    const index = hitTest(event);
    if (index < 0) {
        return;
    }

    view.cursor = index;
    const kind = view.lastFrame?.cells?.[index] ?? 0;
    if (!kind) {
        return;
    }

    send(`pick:${index}`);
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

    if (key === 'h') {
        event.preventDefault();
        send('hint');
        return;
    }

    if (key === 's') {
        event.preventDefault();
        send('shuffle');
        return;
    }

    if (!view.grid || !view.lastFrame) {
        return;
    }

    const cols = view.grid.cols;
    const rows = view.grid.rows;

    if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        if (view.cursor < 0) {
            view.cursor = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
            return;
        }

        let col = view.cursor % cols;
        let row = Math.floor(view.cursor / cols);
        if (event.key === 'ArrowLeft' && col > 0) {
            col--;
        } else if (event.key === 'ArrowRight' && col < cols - 1) {
            col++;
        } else if (event.key === 'ArrowUp' && row > 0) {
            row--;
        } else if (event.key === 'ArrowDown' && row < rows - 1) {
            row++;
        }

        view.cursor = row * cols + col;
        return;
    }

    if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        if (view.cursor < 0) {
            view.cursor = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
            return;
        }

        if (view.lastFrame.cells?.[view.cursor]) {
            send(`pick:${view.cursor}`);
        }
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
