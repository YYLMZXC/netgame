// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹倒水排序的渲染与输入层：倒水规则、可解打乱、步数与纪录都在 C# (WaterSortGame)，
// 这里只负责瓶子与液体绘制、选中高亮，以及点击/按键到瓶号的映射。

const BOARD_W = 520;
const BOARD_H = 430;

const COLORS = ['#fb7185', '#38bdf8', '#34d399', '#fbbf24', '#c084fc', '#22d3ee'];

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
    layout: null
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
    const easy = loadNumber('watersort.easy');
    const normal = loadNumber('watersort.normal');
    const hard = loadNumber('watersort.hard');
    return `${easy}|${normal}|${hard}`;
}

export function saveBest(easy, normal, hard) {
    saveNumber('watersort.easy', easy);
    saveNumber('watersort.normal', normal);
    saveNumber('watersort.hard', hard);
}

export function playSound(kind) {
    switch (kind) {
        case 'select':
            playTone({ from: 560, to: 640, duration: 0.06, volume: 0.024 });
            break;
        case 'pour':
            playTone({ from: 420, to: 700, duration: 0.14, volume: 0.034 });
            break;
        case 'undo':
            playTone({ from: 480, to: 360, duration: 0.1, volume: 0.026 });
            break;
        case 'win':
            playTone({ from: 560, to: 1200, duration: 0.38, volume: 0.05 });
            break;
        case 'reject':
            playTone({ from: 240, to: 180, duration: 0.08, volume: 0.022 });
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

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#081726');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;
    view.layout = { scale, ox, oy };

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const count = frame.bottles.length;
    const bottleH = 210;
    const top = 118;
    const gap = 10;
    const bottleW = Math.min(62, (BOARD_W - 70 - gap * (count - 1)) / count);
    const total = count * bottleW + gap * (count - 1);
    const startX = (BOARD_W - total) / 2;

    const layout = { startX, top, bottleW, gap, bottleH };
    view.layout = { scale, ox, oy, ...layout };

    for (let i = 0; i < count; i++) {
        const x = startX + i * (bottleW + gap);
        drawBottle(ctx, x, top, bottleW, bottleH, frame.bottles[i], i, frame, time);
    }

    // 顶部提示
    ctx.fillStyle = 'rgba(226, 240, 247, 0.6)';
    ctx.font = '600 15px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tip = frame.status === 'playing'
        ? (frame.selected >= 0 ? '选择目标瓶' : '选择源瓶')
        : (frame.status === 'over' ? '全部理顺' : '点击开始');
    ctx.fillText(tip, BOARD_W / 2, 72);

    ctx.restore();
}

function drawBottle(ctx, x, top, w, h, liquids, index, frame, time) {
    const selected = frame.selected === index;
    const hovered = view.hover === index && frame.status === 'playing';

    // 玻璃瓶身
    ctx.save();
    roundRect(ctx, x, top, w, h, 14);
    ctx.fillStyle = 'rgba(9, 26, 42, 0.85)';
    ctx.fill();

    // 内容
    const innerPad = 4;
    const innerTop = top + innerPad;
    const innerH = h - innerPad * 2;
    const slot = innerH / 4;
    for (let level = 0; level < liquids.length; level++) {
        const color = COLORS[liquids[level]] ?? '#94a3b8';
        const y = innerTop + innerH - (level + 1) * slot;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.92;
        roundRect(ctx, x + innerPad, y + 0.5, w - innerPad * 2, slot - 1, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    // 高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, x + 6, top + 8, 5, h - 24, 3);
    ctx.fill();

    // 边框
    ctx.shadowColor = selected ? 'rgba(251, 191, 36, 0.95)' : 'rgba(56, 189, 248, 0.7)';
    ctx.shadowBlur = selected ? 20 : hovered ? 12 : 6;
    ctx.strokeStyle = selected
        ? 'rgba(251, 191, 36, 0.95)'
        : hovered ? 'rgba(94, 234, 212, 0.95)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = selected ? 2.6 : 1.6;
    roundRect(ctx, x, top, w, h, 14);
    ctx.stroke();
    ctx.restore();

    // 瓶号
    ctx.save();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), x + w / 2, top + h + 16);
    ctx.restore();
}

function bottleAt(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left - layout.ox) / layout.scale;
    const y = (event.clientY - rect.top - layout.oy) / layout.scale;

    if (y < layout.top - 12 || y > layout.top + layout.bottleH + 28) {
        return -1;
    }

    for (let i = 0; i < 8; i++) {
        const left = layout.startX + i * (layout.bottleW + layout.gap);
        if (x >= left - layout.gap / 2 && x <= left + layout.bottleW + layout.gap / 2) {
            return i;
        }
    }

    return -1;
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

    if (frame.status !== 'playing') {
        return;
    }

    const index = bottleAt(event);
    if (index < 0 || index >= frame.bottles.length) {
        return;
    }

    send(`bottle:${index}`);
    window.focus();
}

function onPointerMove(event) {
    const index = bottleAt(event);
    if (index !== view.hover) {
        view.hover = index;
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

    if (key >= '1' && key <= '8') {
        event.preventDefault();
        send(`bottle:${Number(key) - 1}`);
    } else if (lower === 'u') {
        event.preventDefault();
        send('undo');
    } else if (lower === 'r') {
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
