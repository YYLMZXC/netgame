// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹四子棋的渲染与输入层：落子、胜负判定与搜索都在 C# (Connect4Game)，
// 这里只负责画棋盘与棋子、做落子下落动画、把点按转成 drop 指令。

const BEST_KEY = 'connect4.bestStreak';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    hover: -1,
    lastIndex: -1,
    lastStart: 0,
    grid: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hover = 3;
    view.lastIndex = -1;
    view.lastStart = 0;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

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
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBestStreak() {
    try {
        return Number(window.localStorage.getItem(BEST_KEY)) || 0;
    } catch {
        return 0;
    }
}

export function saveBestStreak(value) {
    try {
        window.localStorage.setItem(BEST_KEY, String(Number(value) || 0));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function playSound(kind) {
    if (kind === 'drop') {
        playTone({ from: 340, to: 260, duration: 0.07, volume: 0.03 });
    } else if (kind === 'win') {
        playTone({ from: 520, to: 900, duration: 0.22, volume: 0.045 });
    } else if (kind === 'lose') {
        playTone({ from: 420, to: 220, duration: 0.24, volume: 0.04 });
    } else if (kind === 'draw') {
        playTone({ from: 420, to: 420, duration: 0.18, volume: 0.03 });
    } else if (kind === 'start') {
        playTone({ from: 420, to: 620, duration: 0.12, volume: 0.035 });
    } else {
        playTone({ from: 260, to: 200, duration: 0.06, volume: 0.02 });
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

    const cols = frame.cols;
    const rows = frame.rows;
    const lastIndex = frame.lastRow >= 0 ? frame.lastRow * cols + frame.lastCol : -1;
    if (lastIndex !== view.lastIndex) {
        view.lastIndex = lastIndex;
        view.lastStart = frame.time || 0;
    }

    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    const cols = frame.cols;
    const rows = frame.rows;

    const cell = Math.min(view.canvas.width / cols, view.canvas.height / rows);
    const offsetX = (view.canvas.width - cell * cols) / 2;
    const offsetY = (view.canvas.height - cell * rows) / 2;
    const now = frame.time || 0;
    const running = frame.status === 'running';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, view.canvas.width, view.canvas.height);

    const bg = ctx.createLinearGradient(0, 0, view.canvas.width, view.canvas.height);
    bg.addColorStop(0, '#071120');
    bg.addColorStop(1, '#040810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.canvas.width, view.canvas.height);

    view.grid = { cols, rows, cell, offsetX, offsetY };

    const panelRadius = cell * 0.24;
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(8, 24, 42, 0.95)';
    roundRect(ctx, offsetX, offsetY, cell * cols, cell * rows, panelRadius);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = Math.max(1, cell * 0.012);
    roundRect(ctx, offsetX, offsetY, cell * cols, cell * rows, panelRadius);
    ctx.stroke();

    if (running && view.hover >= 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        roundRect(ctx, offsetX + view.hover * cell, offsetY, cell, cell * rows, cell * 0.2);
        ctx.fill();

        const landing = landingRow(frame, view.hover);
        if (landing >= 0) {
            const gx = offsetX + view.hover * cell + cell / 2;
            const gy = offsetY + landing * cell + cell / 2;
            ctx.save();
            ctx.globalAlpha = 0.28 + 0.14 * Math.sin(now / 240);
            drawDisc(ctx, gx, gy, cell, 1);
            ctx.restore();
        }

        ctx.fillStyle = 'rgba(125, 211, 252, 0.7)';
        const tipX = offsetX + view.hover * cell + cell / 2;
        ctx.beginPath();
        ctx.moveTo(tipX - cell * 0.16, offsetY * 0.72);
        ctx.lineTo(tipX + cell * 0.16, offsetY * 0.72);
        ctx.lineTo(tipX, offsetY * 0.44);
        ctx.closePath();
        ctx.fill();
    }

    const winning = new Set(frame.winning);
    const fallAge = now - view.lastStart;
    const fallProgress = frame.lastRow >= 0 ? Math.min(1, Math.max(0, fallAge / 220)) : 1;

    for (let index = 0; index < frame.cells.length; index++) {
        const kind = frame.cells[index];
        const col = index % cols;
        const row = Math.floor(index / cols);
        const cx = offsetX + col * cell + cell / 2;
        let cy = offsetY + row * cell + cell / 2;

        ctx.save();
        if (index === view.lastIndex && fallProgress < 1) {
            const fromY = offsetY - cell * 0.5;
            cy = fromY + (cy - fromY) * easeOut(fallProgress);
        }

        // 空洞底
        ctx.fillStyle = 'rgba(3, 10, 20, 0.95)';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.36, 0, Math.PI * 2);
        ctx.fill();

        if (kind) {
            drawDisc(ctx, cx, cy, cell, kind, winning.has(index) ? 0.6 + 0.4 * Math.sin(now / 220) : 1);
        }

        ctx.restore();
    }

    if (frame.thinking) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.font = `600 ${Math.max(10, cell * 0.26)}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText('电脑思考中…', offsetX + cell * cols - cell * 0.2, offsetY - cell * 0.62);
    }
}

function landingRow(frame, col) {
    for (let row = frame.rows - 1; row >= 0; row--) {
        if (!frame.cells[row * frame.cols + col]) {
            return row;
        }
    }

    return -1;
}

function drawDisc(ctx, cx, cy, cell, kind, glow = 1) {
    const radius = cell * 0.34;
    const player = kind === 1;
    const inner = player ? '#7dd3fc' : '#fda4af';
    const outer = player ? '#0284c7' : '#be123c';

    ctx.save();
    ctx.shadowColor = player ? 'rgba(56, 189, 248, 0.8)' : 'rgba(251, 113, 133, 0.8)';
    ctx.shadowBlur = cell * 0.28 * glow;

    const gradient = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.4, radius * 0.2, cx, cy, radius);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = player ? 'rgba(224, 242, 254, 0.55)' : 'rgba(255, 228, 230, 0.55)';
    ctx.lineWidth = Math.max(1, cell * 0.018);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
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

function easeOut(t) {
    return 1 - (1 - t) * (1 - t);
}

function columnAt(event) {
    if (!view.canvas || !view.grid) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const cell = Math.min(rect.width / view.grid.cols, rect.height / view.grid.rows);
    const offsetX = (rect.width - cell * view.grid.cols) / 2;
    const offsetY = (rect.height - cell * view.grid.rows) / 2;

    const px = event.clientX - rect.left - offsetX;
    const py = event.clientY - rect.top - offsetY;
    if (px < 0 || py < 0 || py > cell * view.grid.rows) {
        return -1;
    }

    const col = Math.floor(px / cell);
    return col >= 0 && col < view.grid.cols ? col : -1;
}

function onPointerDown(event) {
    const col = columnAt(event);
    if (col < 0) {
        return;
    }

    view.hover = col;
    send(`drop:${col}`);
}

function onPointerMove(event) {
    const col = columnAt(event);
    if (col >= 0) {
        view.hover = col;
    }
}

function onPointerLeave() {
    view.hover = -1;
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const lower = event.key.length === 1 ? event.key.toLowerCase() : '';

    if (lower === 'r') {
        event.preventDefault();
        view.hover = 3;
        send('restart');
        return;
    }

    if (event.key === 'ArrowLeft') {
        event.preventDefault();
        view.hover = view.hover <= 0 ? 0 : view.hover - 1;
        return;
    }

    if (event.key === 'ArrowRight') {
        event.preventDefault();
        view.hover = view.hover < 0 ? 3 : Math.min(6, view.hover + 1);
        return;
    }

    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (view.hover >= 0) {
            send(`drop:${view.hover}`);
        }
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
