// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹水管的渲染与输入层：管道旋转、水流推进、过关与超时都在 C# (PipesGame)，
// 这里只负责网格与管件绘制、水流发光、悬停高亮，并把点击换算成格号。

const UP = 1;
const RIGHT = 2;
const DOWN = 4;
const LEFT = 8;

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
    hover: -1,
    cursor: 35,
    layout: null,
    lastLevel: 1
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hover = -1;
    view.layout = null;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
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
    view.layout = null;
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
    return loadNumber('pipes.best');
}

export function saveBest(best) {
    saveNumber('pipes.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'rotate':
            playTone({ from: 520, to: 640, duration: 0.05, volume: 0.022 });
            break;
        case 'reject':
            playTone({ from: 220, to: 180, duration: 0.06, volume: 0.018 });
            break;
        case 'water':
            playTone({ from: 320, to: 760, duration: 0.3, volume: 0.04 });
            break;
        case 'clear':
            playTone({ from: 620, to: 1180, duration: 0.3, volume: 0.045 });
            break;
        case 'leak':
            playTone({ from: 260, to: 110, duration: 0.34, volume: 0.045, type: 'sawtooth' });
            break;
        case 'timeout':
            playTone({ from: 200, to: 90, duration: 0.4, volume: 0.045, type: 'sawtooth' });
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
    draw(frame);
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const time = frame.time || 0;
    const cols = frame.cols;
    const rows = frame.rows;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#081726');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const pad = Math.min(width * 0.04, height * 0.05);
    const cell = Math.min((width - pad * 2) / cols, (height - pad * 2) / rows);
    const boardW = cell * cols;
    const boardH = cell * rows;
    const ox = (width - boardW) / 2;
    const oy = (height - boardH) / 2;
    view.layout = { ox, oy, cell, cols, rows };

    // 底板
    ctx.save();
    roundRect(ctx, ox - 6, oy - 6, boardW + 12, boardH + 12, 16);
    ctx.fillStyle = 'rgba(8, 22, 36, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // 网格
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let c = 1; c < cols; c++) {
        ctx.beginPath();
        ctx.moveTo(ox + c * cell, oy);
        ctx.lineTo(ox + c * cell, oy + boardH);
        ctx.stroke();
    }

    for (let r = 1; r < rows; r++) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + r * cell);
        ctx.lineTo(ox + boardW, oy + r * cell);
        ctx.stroke();
    }

    // 悬停高亮
    if (view.hover >= 0 && (frame.status === 'placing' || frame.status === 'flowing')
        && !frame.fixedCells[view.hover] && !frame.wet[view.hover]) {
        const hc = view.hover % cols;
        const hr = Math.floor(view.hover / cols);
        ctx.save();
        ctx.fillStyle = 'rgba(94, 234, 212, 0.09)';
        roundRect(ctx, ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4, 8);
        ctx.fill();
        ctx.restore();
    }

    // 键盘光标
    if (view.cursor >= 0 && (frame.status === 'placing' || frame.status === 'flowing')) {
        const cc = view.cursor % cols;
        const cr = Math.floor(view.cursor / cols);
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        roundRect(ctx, ox + cc * cell + 3.5, oy + cr * cell + 3.5, cell - 7, cell - 7, 8);
        ctx.stroke();
        ctx.restore();
    }

    // 管件
    for (let i = 0; i < frame.masks.length; i++) {
        const mask = frame.masks[i];
        const wet = frame.wet[i];
        const isFixed = frame.fixedCells[i];
        const cx = ox + (i % cols) * cell + cell / 2;
        const cy = oy + Math.floor(i / cols) * cell + cell / 2;

        if (wet) {
            ctx.save();
            ctx.fillStyle = 'rgba(94, 234, 212, 0.1)';
            roundRect(ctx, cx - cell / 2 + 2, cy - cell / 2 + 2, cell - 4, cell - 4, 8);
            ctx.fill();
            ctx.restore();
        }

        let color = wet ? '#5eead4' : 'rgba(56, 189, 248, 0.62)';
        if (isFixed) {
            color = '#fbbf24';
        }

        drawPipe(ctx, cx, cy, cell, mask, color, wet || isFixed);
    }

    // 水头
    if (frame.status === 'flowing' && frame.waterIndex >= 0) {
        const cx = ox + (frame.waterIndex % cols) * cell + cell / 2;
        const cy = oy + Math.floor(frame.waterIndex / cols) * cell + cell / 2;
        const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time / 180));
        ctx.save();
        ctx.fillStyle = `rgba(226, 255, 250, ${(0.5 + 0.5 * pulse).toFixed(3)})`;
        ctx.shadowColor = 'rgba(94, 234, 212, 0.95)';
        ctx.shadowBlur = 16 * pulse;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.13 * (0.85 + 0.25 * pulse), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawPorts(ctx, ox, oy, cell, cols, rows, frame, time);
}

function drawPipe(ctx, cx, cy, cell, mask, color, glow) {
    const reach = cell * 0.5;
    const radius = cell * 0.15;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(4, cell * 0.19);
    ctx.lineCap = 'round';
    if (glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
    }

    if (mask & UP) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - reach);
        ctx.stroke();
    }

    if (mask & RIGHT) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + reach, cy);
        ctx.stroke();
    }

    if (mask & DOWN) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + reach);
        ctx.stroke();
    }

    if (mask & LEFT) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - reach, cy);
        ctx.stroke();
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawPorts(ctx, ox, oy, cell, cols, rows, frame, time) {
    const pulse = 0.6 + 0.4 * Math.abs(Math.sin(time / 300));

    // 入水口
    ctx.save();
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.5 + 0.5 * pulse).toFixed(3)})`;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(ox - 4, oy + cell / 2);
    ctx.lineTo(ox + 8, oy + cell / 2 - 5);
    ctx.lineTo(ox + 8, oy + cell / 2 + 5);
    ctx.closePath();
    ctx.fill();

    // 出水口
    const endX = ox + (cols - 1) * cell + cell;
    const endY = oy + (rows - 1) * cell + cell / 2;
    ctx.fillStyle = `rgba(94, 234, 212, ${(0.5 + 0.5 * pulse).toFixed(3)})`;
    ctx.shadowColor = 'rgba(94, 234, 212, 0.9)';
    ctx.beginPath();
    ctx.moveTo(endX + 4, endY);
    ctx.lineTo(endX - 8, endY - 5);
    ctx.lineTo(endX - 8, endY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function cellAt(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - layout.ox;
    const y = event.clientY - rect.top - layout.oy;
    if (x < 0 || y < 0 || x >= layout.cell * layout.cols || y >= layout.cell * layout.rows) {
        return -1;
    }

    return Math.floor(y / layout.cell) * layout.cols + Math.floor(x / layout.cell);
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status === 'ready') {
        send('start');
        window.focus();
        return;
    }

    if (frame.status !== 'placing' && frame.status !== 'flowing') {
        return;
    }

    const cell = cellAt(event);
    if (cell < 0) {
        return;
    }

    send(`cell:${cell}`);
    window.focus();
}

function onPointerMove(event) {
    const cell = cellAt(event);
    if (cell !== view.hover) {
        view.hover = cell;
    }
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

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        event.preventDefault();
        const cols = view.lastFrame?.cols ?? 8;
        const rows = view.lastFrame?.rows ?? 6;
        let col = view.cursor % cols;
        let row = Math.floor(view.cursor / cols);
        if (key === 'ArrowLeft') {
            col = Math.max(0, col - 1);
        } else if (key === 'ArrowRight') {
            col = Math.min(cols - 1, col + 1);
        } else if (key === 'ArrowUp') {
            row = Math.max(0, row - 1);
        } else {
            row = Math.min(rows - 1, row + 1);
        }

        view.cursor = row * cols + col;
    } else if (key === 'Enter') {
        event.preventDefault();
        if (view.lastFrame?.status === 'ready') {
            send('start');
        } else {
            send(`cell:${view.cursor}`);
        }
    } else if (key === ' ') {
        event.preventDefault();
        send('water');
    } else if (lower === 'r') {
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
