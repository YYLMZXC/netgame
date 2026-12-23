// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹消灭星星渲染与输入层：连通判定、消除、下落与收拢都在 C# (PopStarGame)，
// 这里只负责按引擎给的扁平网格把彩色星星画出来，点击坐标换算成格子交给引擎。

const COLS = 10;
const ROWS = 10;
const PAD = 14;

// 与引擎颜色索引一一对应
const COLORS = [
    { fill: '#ef4444', glow: 'rgba(239, 68, 68, 0.55)' },
    { fill: '#fbbf24', glow: 'rgba(251, 191, 36, 0.55)' },
    { fill: '#22c55e', glow: 'rgba(34, 197, 94, 0.55)' },
    { fill: '#3b82f6', glow: 'rgba(59, 130, 246, 0.55)' },
    { fill: '#a855f7', glow: 'rgba(168, 85, 247, 0.55)' }
];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null,
    layout: null,
    hover: -1,
    float: null // { text, x, y, time }
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.hover = -1;
    view.float = null;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    fetchFrame();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.float = null;
    view.hover = -1;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('popstar.best');
}

export function saveBest(best) {
    saveNumber('popstar.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'clear':
            playTone({ from: 660, to: 1320, duration: 0.12, volume: 0.035 });
            setTimeout(() => playTone({ from: 880, to: 1560, duration: 0.1, volume: 0.03 }), 60);
            break;
        case 'noop':
            playTone({ from: 220, to: 180, duration: 0.06, volume: 0.02 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
            break;
        default:
            break;
    }
}

function loop() {
    if (view.disposed) {
        return;
    }
    render(view.lastFrame);
    requestAnimationFrame(loop);
}

function fetchFrame() {
    if (!view.dotNet) {
        return;
    }
    view.dotNet
        .invokeMethodAsync('OnFrame')
        .then(frame => { view.lastFrame = frame; })
        .catch(() => {});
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
    computeLayout();
}

function computeLayout() {
    const gridSize = Math.min(view.width, view.height) - PAD * 2;
    const cell = gridSize / COLS;
    const ox = (view.width - cell * COLS) / 2;
    const oy = (view.height - cell * ROWS) / 2;
    view.layout = { ox, oy, cell };
}

function render(frame) {
    const ctx = view.ctx;
    if (!ctx) {
        return;
    }

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const bg = ctx.createLinearGradient(0, 0, 0, view.height);
    bg.addColorStop(0, '#061226');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.width, view.height);

    drawGrid(frame);
    drawFloat();
}

function drawGrid(frame) {
    const ctx = view.ctx;
    const { ox, oy, cell } = view.layout;

    // 悬停连通块预览
    const hoverSet = frame && frame.status === 'playing' ? hoverCluster(frame, view.hover) : null;

    // 盘面底框
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox - 2, oy - 2, cell * COLS + 4, cell * ROWS + 4);
    ctx.restore();

    const gap = Math.max(2, cell * 0.08);
    const radius = Math.max(3, cell * 0.18);

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const idx = r * COLS + c;
            const color = frame ? frame.grid[idx] : -1;
            if (color < 0 || color >= COLORS.length) {
                continue;
            }

            const x = ox + c * cell;
            const y = oy + r * cell;
            const isHover = hoverSet && hoverSet.has(idx);

            ctx.save();
            ctx.shadowColor = COLORS[color].glow;
            ctx.shadowBlur = isHover ? 18 : 10;
            ctx.fillStyle = COLORS[color].fill;
            if (isHover) {
                ctx.globalAlpha = 0.55;
            }
            roundRect(ctx, x + gap, y + gap, cell - gap * 2, cell - gap * 2, radius);
            ctx.fill();
            ctx.restore();

            // 高光
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            roundRect(ctx, x + gap + cell * 0.12, y + gap + cell * 0.1, cell * 0.3, cell * 0.12, radius * 0.6);
            ctx.fill();
            ctx.restore();
        }
    }
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function hoverCluster(frame, index) {
    if (index < 0 || !frame || !frame.grid) {
        return null;
    }
    const color = frame.grid[index];
    if (color < 0) {
        return null;
    }
    const visited = new Set();
    const stack = [index];
    while (stack.length) {
        const cur = stack.pop();
        if (visited.has(cur)) continue;
        if (cur < 0 || cur >= COLS * ROWS) continue;
        if (frame.grid[cur] !== color) continue;
        visited.add(cur);
        const r = Math.floor(cur / COLS);
        const c = cur % COLS;
        if (r > 0) stack.push(cur - COLS);
        if (r < ROWS - 1) stack.push(cur + COLS);
        if (c > 0) stack.push(cur - 1);
        if (c < COLS - 1) stack.push(cur + 1);
    }
    return visited.size >= 2 ? visited : null;
}

function drawFloat() {
    if (!view.float) {
        return;
    }
    const age = performance.now() - view.float.time;
    if (age > 750) {
        view.float = null;
        return;
    }
    const ctx = view.ctx;
    const t = age / 750;
    const alpha = 1 - t;
    const y = view.float.y - t * 26;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.7)';
    ctx.shadowBlur = 12;
    ctx.font = '700 18px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(view.float.text, view.float.x, y);
    ctx.restore();
}

function cellFromEvent(event) {
    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const { ox, oy, cell } = view.layout;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) {
        return -1;
    }
    return r * COLS + c;
}

function onPointerDown(event) {
    if (view.disposed || !view.dotNet) {
        return;
    }
    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status !== 'playing') {
        send('start');
        return;
    }

    const index = cellFromEvent(event);
    if (index < 0) {
        return;
    }

    view.dotNet
        .invokeMethodAsync('OnClick', index)
        .then(f => {
            view.lastFrame = f;
            if (f && f.lastClearScore > 0) {
                const { ox, oy, cell } = view.layout;
                const r = Math.floor(index / COLS);
                const c = index % COLS;
                view.float = {
                    text: `+${f.lastClearScore}`,
                    x: ox + c * cell + cell / 2,
                    y: oy + r * cell + cell / 2,
                    time: performance.now()
                };
            }
        })
        .catch(() => {});

    window.focus();
}

function onPointerMove(event) {
    if (view.disposed) {
        return;
    }
    view.hover = cellFromEvent(event);
}

function onPointerLeave() {
    view.hover = -1;
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }
    view.dotNet
        .invokeMethodAsync('OnCommand', command)
        .then(() => fetchFrame())
        .catch(() => {});
}
