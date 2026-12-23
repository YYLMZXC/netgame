// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹色彩泛滥渲染与输入层：泛洪、步数、胜负都在 C# (FloodGame)，
// 这里只画色块网格，并把按键/点击色块转成 flood 指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    frame: null,
    pulse: 0,
    lastColor: -1
};

const COLORS = ['#22d3ee', '#fb7185', '#fbbf24', '#4ade80', '#a78bfa', '#38bdf8'];

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.frame = null;
    view.pulse = 0;
    view.lastColor = -1;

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
    view.frame = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('flood.best');
}

export function saveBest(best) {
    saveNumber('flood.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'flood':
            playTone({ from: 480, to: 760, duration: 0.09, volume: 0.035 });
            break;
        case 'win':
            playTone({ from: 523, to: 1568, duration: 0.4, volume: 0.05 });
            break;
        case 'lose':
            playTone({ from: 320, to: 90, duration: 0.4, volume: 0.045, type: 'sawtooth' });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
            break;
        default:
            break;
    }
}

function loop(timestamp) {
    if (view.disposed) return;
    if (!view.dotNet) { requestAnimationFrame(loop); return; }
    view.dotNet
        .invokeMethodAsync('OnFrame', timestamp)
        .then(render)
        .catch(() => {})
        .finally(() => { if (!view.disposed) requestAnimationFrame(loop); });
}

function resize() {
    if (!view.canvas) return;
    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);
}

function render(frame) {
    if (frame.currentColor !== view.lastColor) {
        view.pulse = 1;
        view.lastColor = frame.currentColor;
    }
    view.frame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / frame.fieldWidth, view.height / frame.fieldHeight);
    const ox = (view.width - frame.fieldWidth * scale) / 2;
    const oy = (view.height - frame.fieldHeight * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#050d1a';
    ctx.fillRect(0, 0, frame.fieldWidth, frame.fieldHeight);

    if (view.pulse > 0) {
        view.pulse = Math.max(0, view.pulse - 0.05);
    }

    const cell = frame.cell;
    const gap = 2;
    for (let i = 0; i < frame.cells.length; i++) {
        const col = i % frame.size;
        const row = Math.floor(i / frame.size);
        const color = COLORS[frame.cells[i] % COLORS.length];
        ctx.fillStyle = color;
        roundRect(ctx, col * cell + gap / 2, row * cell + gap / 2, cell - gap, cell - gap, 4);
        ctx.fill();
    }

    // 左上角起点标记：呼吸光圈
    const glow = 0.35 + view.pulse * 0.5;
    ctx.strokeStyle = `rgba(226, 240, 247, ${glow.toFixed(3)})`;
    ctx.lineWidth = 2;
    roundRect(ctx, 2, 2, cell - 4, cell - 4, 4);
    ctx.stroke();

    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    if (event.key >= '1' && event.key <= '6') {
        event.preventDefault();
        send(`flood:${Number(event.key) - 1}`);
    } else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('start');
    } else if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function onPointerDown(event) {
    event.preventDefault();
    const frame = view.frame;
    if (!frame || frame.status !== 'Playing') return;
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / frame.fieldWidth, rect.height / frame.fieldHeight);
    const ox = (rect.width - frame.fieldWidth * scale) / 2;
    const oy = (rect.height - frame.fieldHeight * scale) / 2;
    const x = (event.clientX - rect.left - ox) / scale;
    const y = (event.clientY - rect.top - oy) / scale;
    const col = Math.floor(x / frame.cell);
    const row = Math.floor(y / frame.cell);
    if (col < 0 || col >= frame.size || row < 0 || row >= frame.size) return;
    const color = frame.cells[row * frame.size + col];
    if (color !== frame.currentColor) {
        send(`flood:${color}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
