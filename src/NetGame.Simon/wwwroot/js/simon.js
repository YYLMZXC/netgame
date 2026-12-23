// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹西蒙记忆的渲染与输入层：序列生成、播放节奏、输入校验与纪录都在 C# (SimonGame)，
// 这里只负责四个灯键的绘制、点亮发光、点击命中与按键音。

const PAD_COLORS = ['#fb7185', '#5eead4', '#fbbf24', '#c084fc'];
const PAD_TONES = [392, 523, 659, 784];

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
    layout: null,
    lastActive: -1,
    lastFlash: -1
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
    view.lastActive = -1;
    view.lastFlash = -1;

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
    view.lastActive = -1;
    view.lastFlash = -1;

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
    return loadNumber('simon.best');
}

export function saveBest(best) {
    saveNumber('simon.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.2, volume: 0.035 });
            break;
        case 'clear':
            playTone({ from: 660, to: 990, duration: 0.22, volume: 0.045 });
            break;
        case 'wrong':
            playTone({ from: 200, to: 90, duration: 0.36, volume: 0.05, type: 'sawtooth' });
            break;
        case 'reject':
            playTone({ from: 260, to: 200, duration: 0.08, volume: 0.022 });
            break;
        default:
            playTone({ from: 480, to: 620, duration: 0.12, volume: 0.03 });
            break;
    }
}

function padTone(pad) {
    const tone = PAD_TONES[pad] ?? 480;
    playTone({ from: tone, to: tone, duration: 0.18, volume: 0.045 });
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

    if (frame.activePad >= 0 && frame.activePad !== view.lastActive) {
        padTone(frame.activePad);
    }

    if (frame.flashPad >= 0 && frame.flashPad !== view.lastFlash) {
        padTone(frame.flashPad);
    }

    view.lastActive = frame.activePad;
    view.lastFlash = frame.flashPad;
    view.lastFrame = frame;
    draw(frame);
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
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
    bg.addColorStop(0, '#081726');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const size = Math.min(width, height) * 0.86;
    const ox = (width - size) / 2;
    const oy = (height - size) / 2;
    const gap = size * 0.05;
    const cell = (size - gap) / 2;
    view.layout = { ox, oy, size, gap, cell };

    for (let pad = 0; pad < 4; pad++) {
        const col = pad % 2;
        const row = Math.floor(pad / 2);
        const x = ox + col * (cell + gap);
        const y = oy + row * (cell + gap);

        let intensity = 0;
        if (frame.activePad === pad) {
            intensity = 1;
        } else if (frame.flashPad === pad) {
            intensity = Math.max(0.35, Math.min(1, frame.flash || 0));
        } else if (view.hover === pad && frame.phase === 'input') {
            intensity = 0.22;
        }

        const color = PAD_COLORS[pad];
        ctx.save();
        roundRect(ctx, x, y, cell, cell, cell * 0.16);

        const fill = ctx.createLinearGradient(x, y, x + cell, y + cell);
        if (intensity > 0) {
            fill.addColorStop(0, hexAlpha(color, 0.35 + 0.55 * intensity));
            fill.addColorStop(1, hexAlpha(color, 0.16 + 0.4 * intensity));
            ctx.shadowColor = color;
            ctx.shadowBlur = 26 * intensity;
        } else {
            fill.addColorStop(0, hexAlpha(color, 0.16));
            fill.addColorStop(1, hexAlpha(color, 0.07));
        }

        ctx.fillStyle = fill;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = hexAlpha(color, intensity > 0 ? 0.95 : 0.42);
        ctx.lineWidth = intensity > 0 ? 2.4 : 1.4;
        ctx.stroke();

        // 高光条
        ctx.save();
        roundRect(ctx, x, y, cell, cell, cell * 0.16);
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x, y, cell, cell * 0.18);
        ctx.restore();

        // 键位数字
        ctx.fillStyle = hexAlpha(color, intensity > 0 ? 0.95 : 0.5);
        ctx.font = `600 ${Math.max(12, Math.round(cell * 0.16))}px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(pad + 1), x + cell / 2, y + cell / 2);
        ctx.restore();
    }

    // 中央视窗：显示序列长度与阶段提示
    const hub = Math.max(52, cell * 0.42);
    ctx.save();
    roundRect(ctx, width / 2 - hub / 2, height / 2 - hub / 2, hub, hub, hub * 0.24);
    ctx.fillStyle = 'rgba(4, 11, 20, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#e2f0f7';
    ctx.font = `700 ${Math.max(16, Math.round(hub * 0.36))}px "Segoe UI", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(1, frame.round)), width / 2, height / 2 - hub * 0.08);

    ctx.fillStyle = frame.phase === 'input' ? 'rgba(94, 234, 212, 0.9)' : 'rgba(251, 191, 36, 0.85)';
    ctx.font = `600 ${Math.max(9, Math.round(hub * 0.16))}px "Segoe UI", "PingFang SC", sans-serif`;
    ctx.fillText(phaseLabel(frame.phase), width / 2, height / 2 + hub * 0.22);
    ctx.restore();
}

function phaseLabel(phase) {
    switch (phase) {
        case 'playback':
            return '请记住';
        case 'input':
            return '请复现';
        case 'over':
            return '已结束';
        default:
            return '待开始';
    }
}

function hexAlpha(hex, alpha) {
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function padAt(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (x < layout.ox || x > layout.ox + layout.size || y < layout.oy || y > layout.oy + layout.size) {
        return -1;
    }

    const col = x - layout.ox < layout.cell + layout.gap / 2 ? 0 : 1;
    const row = y - layout.oy < layout.cell + layout.gap / 2 ? 0 : 1;
    return row * 2 + col;
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.phase === 'ready') {
        send('start');
        window.focus();
        return;
    }

    if (frame.phase !== 'input') {
        return;
    }

    const pad = padAt(event);
    if (pad < 0) {
        return;
    }

    send(`pad:${pad}`);
    window.focus();
}

function onPointerMove(event) {
    const pad = padAt(event);
    if (pad !== view.hover) {
        view.hover = pad;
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

    if (key >= '1' && key <= '4') {
        event.preventDefault();
        send(`pad:${Number(key) - 1}`);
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
