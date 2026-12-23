// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹打字测试的渲染与输入层：计时、判定、连击与最佳都在 C# (TypingGame)，
// 这里只负责单词高亮、时间条与按键映射。

const BOARD_W = 560;
const BOARD_H = 360;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    lastFrame: null,
    disposed: true
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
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

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('typing.best');
}

export function saveBest(best) {
    saveNumber('typing.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'type':
            playTone({ from: 680, to: 760, duration: 0.03, volume: 0.014 });
            break;
        case 'error':
            playTone({ from: 220, to: 170, duration: 0.08, volume: 0.022 });
            break;
        case 'back':
            playTone({ from: 400, to: 330, duration: 0.04, volume: 0.014 });
            break;
        default:
            playTone({ from: 500, to: 760, duration: 0.12, volume: 0.026 });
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

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#08131f');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 时间条
    const ratio = Math.max(0, Math.min(1, frame.remaining / frame.duration));
    const barX = 48;
    const barY = 54;
    const barW = BOARD_W - 96;
    ctx.fillStyle = 'rgba(12, 24, 38, 0.9)';
    roundRect(ctx, barX, barY, barW, 12, 6);
    ctx.fill();

    const fill = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    fill.addColorStop(0, ratio < 0.3 ? '#f87171' : '#22d3ee');
    fill.addColorStop(1, ratio < 0.3 ? '#fbbf24' : '#4ade80');
    ctx.fillStyle = fill;
    roundRect(ctx, barX, barY, Math.max(4, barW * ratio), 12, 6);
    ctx.fill();

    ctx.fillStyle = 'rgba(226, 240, 247, 0.7)';
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${frame.remaining.toFixed(1)}s`, barX + barW, barY + 30);

    // 单词：已敲部分青色、剩余部分白色
    const word = frame.word || 'ready';
    const input = frame.input || '';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 46px "Consolas", "Segoe UI", monospace';

    const totalWidth = ctx.measureText(word).width;
    let x = BOARD_W / 2 - totalWidth / 2;

    for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const done = i < input.length;
        ctx.fillStyle = done ? '#22d3ee' : 'rgba(248, 250, 252, 0.9)';
        ctx.textAlign = 'left';
        ctx.fillText(ch, x, 158);

        if (done) {
            ctx.save();
            ctx.globalAlpha = 0.16;
            ctx.fillStyle = '#22d3ee';
            ctx.fillRect(x - 2, 132, ctx.measureText(ch).width + 4, 54);
            ctx.restore();
        }

        x += ctx.measureText(ch).width;
    }

    // 光标
    const caretX = BOARD_W / 2 - totalWidth / 2 + ctx.measureText(word.slice(0, input.length)).width;
    const blink = 0.45 + 0.55 * Math.abs(Math.sin((frame.time || 0) / 420));
    ctx.globalAlpha = frame.status === 'running' ? blink : 0.3;
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(caretX + 2, 134, 3, 48);
    ctx.globalAlpha = 1;

    // 统计
    const stats = [
        { label: '词数', value: String(frame.words) },
        { label: '错误', value: String(frame.errors) },
        { label: '连击', value: String(frame.combo) },
        { label: '词/分', value: String(frame.wpm) }
    ];

    stats.forEach((item, index) => {
        const chipW = 108;
        const gap = 12;
        const total = stats.length * chipW + (stats.length - 1) * gap;
        const cx = (BOARD_W - total) / 2 + index * (chipW + gap);
        const cy = 246;

        ctx.save();
        ctx.fillStyle = 'rgba(12, 24, 38, 0.8)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
        ctx.lineWidth = 1;
        roundRect(ctx, cx, cy, chipW, 54, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.font = '600 11px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.label, cx + chipW / 2, cy + 16);

        ctx.fillStyle = '#e0f2fe';
        ctx.font = '700 19px "Segoe UI", sans-serif';
        ctx.fillText(item.value, cx + chipW / 2, cy + 37);
        ctx.restore();
    });

    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.status === 'running' ? '敲对最后一个字母自动换词' : '按 Enter 开始', BOARD_W / 2, 330);

    ctx.restore();
}

function onPointerDown() {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    if (view.lastFrame.status !== 'running') {
        send('start');
    }

    window.focus();
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const frame = view.lastFrame;

    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        if (!frame || frame.status !== 'running') {
            send('start');
        }

        return;
    }

    if (!frame || frame.status !== 'running') {
        return;
    }

    if (event.key === 'Backspace') {
        event.preventDefault();
        send('back');
    } else if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        send(`key:${event.key.toLowerCase()}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
