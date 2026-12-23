// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹点灯的渲染与输入层：翻转规则、通关判定与开局生成都在 C# (LightsGame)，
// 这里只负责画方格灯、翻转脉冲与照亮数量，并把点击/按键转成 tap 指令。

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
    grid: null,
    changedKey: '',
    changedAt: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.changedKey = '';
    view.changedAt = 0;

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

export function loadPerfect() {
    return loadNumber('lights.perfect');
}

export function savePerfect(value) {
    saveNumber('lights.perfect', value);
}

export function playSound(kind) {
    switch (kind) {
        case 'flip':
            playTone({ from: 520, to: 380, duration: 0.06, volume: 0.024 });
            break;
        case 'perfect':
            playTone({ from: 660, to: 1180, duration: 0.34, volume: 0.048 });
            break;
        case 'win':
            playTone({ from: 620, to: 1040, duration: 0.3, volume: 0.045 });
            break;
        default:
            playTone({ from: 460, to: 700, duration: 0.14, volume: 0.03 });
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
    trackChanges(frame);
    draw(frame);
}

// 记录最近一次翻转发生的时间，用来做一次短促的脉冲。
function trackChanges(frame) {
    const key = frame.changed.join(',');
    if (key !== view.changedKey) {
        view.changedKey = key;
        view.changedAt = performance.now();
    }
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const size = frame.size;
    const pad = Math.min(width, height) * 0.06;
    const cell = (Math.min(width, height) - pad * 2) / size;
    const offsetX = (width - cell * size) / 2;
    const offsetY = (height - cell * size) / 2;
    const now = performance.now();

    view.grid = { size, cell, offsetX, offsetY };

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#081420');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const gap = cell * 0.12;
    const radius = cell * 0.18;
    const pulse = Math.max(0, 1 - (now - view.changedAt) / 280);

    for (let index = 0; index < frame.cells.length; index++) {
        const row = Math.floor(index / size);
        const col = index % size;
        const x = offsetX + col * cell + gap / 2;
        const y = offsetY + row * cell + gap / 2;
        const side = cell - gap;
        const on = frame.cells[index] === 1;
        const touched = (frame.changed || []).includes(index);

        ctx.save();
        if (on) {
            const breath = 0.86 + 0.14 * Math.sin(now / 460 + index * 0.6);
            ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
            ctx.shadowBlur = cell * (0.36 + 0.3 * pulse) * breath;
            const fill = ctx.createLinearGradient(x, y, x + side, y + side);
            fill.addColorStop(0, '#67e8f9');
            fill.addColorStop(1, '#0ea5e9');
            ctx.fillStyle = fill;
            roundRect(ctx, x, y, side, side, radius);
            ctx.fill();

            ctx.strokeStyle = 'rgba(224, 255, 255, 0.7)';
            ctx.lineWidth = 1.2;
            roundRect(ctx, x + 0.6, y + 0.6, side - 1.2, side - 1.2, radius);
            ctx.stroke();
        } else {
            ctx.fillStyle = 'rgba(9, 18, 30, 0.92)';
            roundRect(ctx, x, y, side, side, radius);
            ctx.fill();

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
            ctx.lineWidth = 1;
            roundRect(ctx, x + 0.5, y + 0.5, side - 1, side - 1, radius);
            ctx.stroke();

            ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
            ctx.beginPath();
            ctx.arc(x + side / 2, y + side / 2, side * 0.08, 0, Math.PI * 2);
            ctx.fill();
        }

        if (touched && pulse > 0) {
            ctx.strokeStyle = `rgba(251, 191, 36, ${0.75 * pulse})`;
            ctx.lineWidth = 2;
            roundRect(ctx, x - 2 * pulse, y - 2 * pulse, side + 4 * pulse, side + 4 * pulse, radius);
            ctx.stroke();
        }

        ctx.restore();
    }
}

function roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function pointToIndex(event) {
    const grid = view.grid;
    if (!grid || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const col = Math.floor((x - grid.offsetX) / grid.cell);
    const row = Math.floor((y - grid.offsetY) / grid.cell);

    if (row < 0 || row >= grid.size || col < 0 || col >= grid.size) {
        return -1;
    }

    return row * grid.size + col;
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const index = pointToIndex(event);
    if (index >= 0) {
        send(`tap:${index}`);
    }

    window.focus();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (key === 'Enter') {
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
