// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹三消的渲染与输入层：交换判定、消除、下落与连锁计分都在 C# (Match3Game)，
// 这里只负责画棋盘、做交换/消除/下落的插值和把点击转成 swap 指令。

const BEST_KEY = 'match3.best';
const GEM_HUES = [0, 190, 266, 330, 52, 146, 24];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    selected: -1,
    drag: null,
    grid: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.selected = -1;
    view.drag = null;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.drag = null;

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
        playTone({ from: 520, to: 780, duration: 0.09, volume: 0.03 });
    } else if (kind === 'bad') {
        playTone({ from: 300, to: 220, duration: 0.08, volume: 0.025 });
    } else if (kind === 'over') {
        playTone({ from: 640, to: 320, duration: 0.24, volume: 0.04 });
    } else if (kind === 'start') {
        playTone({ from: 420, to: 700, duration: 0.14, volume: 0.035 });
    } else {
        playTone({ from: 480, to: 560, duration: 0.06, volume: 0.02 });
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
    const cols = frame.cols;
    const rows = frame.rows;

    const cell = Math.min(view.canvas.width / cols, view.canvas.height / rows);
    const offsetX = (view.canvas.width - cell * cols) / 2;
    const offsetY = (view.canvas.height - cell * rows) / 2;
    const progress = frame.progress;
    const now = frame.time || 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, view.canvas.width, view.canvas.height);

    const bg = ctx.createLinearGradient(0, 0, view.canvas.width, view.canvas.height);
    bg.addColorStop(0, '#071120');
    bg.addColorStop(1, '#040810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.canvas.width, view.canvas.height);

    view.grid = { cols, rows, cell, offsetX, offsetY };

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

    const fallMap = new Map();
    for (const fall of frame.falls) {
        fallMap.set(fall.to * cols + fall.c, fall);
    }
    const clearSet = new Set(frame.clears);
    const swapA = frame.swapA;
    const swapB = frame.swapB;

    for (let index = 0; index < frame.cells.length; index++) {
        const kind = frame.cells[index];
        if (!kind) {
            continue;
        }

        const col = index % cols;
        const row = Math.floor(index / cols);
        let x = offsetX + col * cell;
        let y = offsetY + row * cell;
        let scale = 1;
        let alpha = 1;

        if (frame.phase === 'falling') {
            const fall = fallMap.get(index);
            if (fall) {
                const current = fall.from + (fall.to - fall.from) * progress;
                y = offsetY + current * cell;
            }
        } else if (frame.phase === 'clearing' && clearSet.has(index)) {
            scale = Math.max(0.05, 1 - progress);
            alpha = 1 - progress * 0.45;
        } else if (frame.phase === 'swapping' && (index === swapA || index === swapB)) {
            const ax = offsetX + (swapA % cols) * cell;
            const ay = offsetY + Math.floor(swapA / cols) * cell;
            const bx = offsetX + (swapB % cols) * cell;
            const by = offsetY + Math.floor(swapB / cols) * cell;
            if (index === swapA) {
                x = bx + (ax - bx) * progress;
                y = by + (ay - by) * progress;
            } else {
                x = ax + (bx - ax) * progress;
                y = ay + (by - ay) * progress;
            }
        }

        drawGem(ctx, kind, x, y, cell, scale, alpha, now, frame.chain);
    }

    if (view.selected >= 0 && view.selected < frame.cells.length) {
        const col = view.selected % cols;
        const row = Math.floor(view.selected / cols);
        const pad = cell * 0.06;
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = Math.max(1.5, cell * 0.035);
        roundRect(ctx, offsetX + col * cell + pad, offsetY + row * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.22);
        ctx.stroke();
    }
}

function drawGem(ctx, kind, x, y, cell, scale, alpha, now, chain) {
    const hue = GEM_HUES[kind] || 190;
    const glow = chain > 1 ? 16 + chain * 3 : 12;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x + cell / 2, y + cell / 2);
    ctx.scale(scale, scale);

    const size = cell * 0.78;
    const half = size / 2;
    const radius = cell * 0.2;

    ctx.shadowColor = `hsla(${hue}, 92%, 62%, 0.75)`;
    ctx.shadowBlur = glow;

    const gradient = ctx.createLinearGradient(-half, -half, half, half);
    gradient.addColorStop(0, `hsl(${hue}, 88%, 62%)`);
    gradient.addColorStop(1, `hsl(${hue}, 82%, 38%)`);
    ctx.fillStyle = gradient;
    roundRect(ctx, -half, -half, size, size, radius);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = `hsla(${hue}, 95%, 82%, 0.85)`;
    ctx.lineWidth = Math.max(1, cell * 0.02);
    roundRect(ctx, -half, -half, size, size, radius);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.14, -size * 0.2, size * 0.2, size * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fill();

    const pulse = 0.4 + 0.3 * Math.sin(now / 520 + kind);
    ctx.fillStyle = `hsla(${hue}, 100%, 90%, ${0.25 + pulse * 0.2})`;
    ctx.beginPath();
    ctx.arc(size * 0.12, size * 0.14, size * 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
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

    if (view.canvas?.setPointerCapture) {
        try {
            view.canvas.setPointerCapture(event.pointerId);
        } catch {
            // 某些浏览器在取消后调用会抛错，忽略。
        }
    }

    view.drag = { index, x: event.clientX, y: event.clientY, moved: false };
}

function onPointerMove(event) {
    const drag = view.drag;
    if (!drag || drag.moved || !view.grid) {
        return;
    }

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 16) {
        return;
    }

    drag.moved = true;
    const cols = view.grid.cols;
    const col = drag.index % cols;
    const row = Math.floor(drag.index / cols);
    let nextCol = col;
    let nextRow = row;

    if (Math.abs(dx) > Math.abs(dy)) {
        nextCol += dx > 0 ? 1 : -1;
    } else {
        nextRow += dy > 0 ? 1 : -1;
    }

    if (nextCol < 0 || nextCol >= view.grid.cols || nextRow < 0 || nextRow >= view.grid.rows) {
        return;
    }

    view.selected = -1;
    send(`swap:${drag.index}:${nextRow * cols + nextCol}`);
}

function onPointerUp() {
    const drag = view.drag;
    view.drag = null;
    if (!drag || drag.moved) {
        return;
    }

    handleTap(drag.index);
}

function handleTap(index) {
    if (view.selected < 0) {
        view.selected = index;
        return;
    }

    if (view.selected === index) {
        view.selected = -1;
        return;
    }

    if (isAdjacent(view.selected, index)) {
        send(`swap:${view.selected}:${index}`);
        view.selected = -1;
        return;
    }

    view.selected = index;
}

function isAdjacent(a, b) {
    if (!view.grid) {
        return false;
    }

    const cols = view.grid.cols;
    const rowA = Math.floor(a / cols);
    const colA = a % cols;
    const rowB = Math.floor(b / cols);
    const colB = b % cols;
    return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1;
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const lower = event.key.length === 1 ? event.key.toLowerCase() : '';
    if (lower === 'r') {
        event.preventDefault();
        view.selected = -1;
        send('restart');
        return;
    }

    if (!view.grid) {
        return;
    }

    const cols = view.grid.cols;
    const rows = view.grid.rows;
    const center = Math.floor(rows / 2) * cols + Math.floor(cols / 2);

    if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        if (view.selected < 0) {
            view.selected = center;
            return;
        }

        const col = view.selected % cols;
        const row = Math.floor(view.selected / cols);
        let nextCol = col;
        let nextRow = row;

        if (event.key === 'ArrowLeft') {
            nextCol--;
        } else if (event.key === 'ArrowRight') {
            nextCol++;
        } else if (event.key === 'ArrowUp') {
            nextRow--;
        } else {
            nextRow++;
        }

        if (nextCol < 0 || nextCol >= cols || nextRow < 0 || nextRow >= rows) {
            return;
        }

        send(`swap:${view.selected}:${nextRow * cols + nextCol}`);
        view.selected = nextRow * cols + nextCol;
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
