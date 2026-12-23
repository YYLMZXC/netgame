// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹密码破译的渲染与输入层：密码生成、判定、次数与纪录都在 C# (MastermindGame)，
// 这里只负责密码行、历史行、色板与反馈点的绘制，以及点击/按键到指令的映射。

const BOARD_W = 480;
const BOARD_H = 560;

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
    hoverPalette: -1,
    hoverSlot: -1,
    layout: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hoverPalette = -1;
    view.hoverSlot = -1;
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
    view.hoverPalette = -1;
    view.hoverSlot = -1;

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
    return loadNumber('mastermind.best');
}

export function saveBest(best) {
    saveNumber('mastermind.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'place':
            playTone({ from: 620, to: 660, duration: 0.06, volume: 0.026 });
            break;
        case 'remove':
            playTone({ from: 360, to: 300, duration: 0.06, volume: 0.022 });
            break;
        case 'submit':
            playTone({ from: 480, to: 640, duration: 0.12, volume: 0.03 });
            break;
        case 'win':
            playTone({ from: 560, to: 1200, duration: 0.36, volume: 0.05 });
            break;
        case 'lose':
            playTone({ from: 320, to: 110, duration: 0.36, volume: 0.045, type: 'sawtooth' });
            break;
        case 'reject':
            playTone({ from: 240, to: 190, duration: 0.07, volume: 0.022 });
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

    drawSecret(ctx, frame);
    drawCurrent(ctx, frame);
    drawHistory(ctx, frame);
    drawPalette(ctx, frame, time);

    ctx.restore();
}

function label(ctx, text, x, y) {
    ctx.fillStyle = 'rgba(226, 240, 247, 0.55)';
    ctx.font = '600 18px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
}

function drawSecret(ctx, frame) {
    label(ctx, '密码', 30, 44);

    for (let i = 0; i < 4; i++) {
        const cx = 165 + i * 58;
        const cy = 44;
        const revealed = frame.status === 'over';
        const color = COLORS[frame.secret[i]] ?? '#334155';

        ctx.save();
        if (revealed) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 12;
            ctx.fillStyle = color;
        } else {
            ctx.fillStyle = 'rgba(10, 28, 44, 0.9)';
        }

        ctx.beginPath();
        ctx.arc(cx, cy, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = revealed ? 'rgba(255, 255, 255, 0.28)' : 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        if (!revealed) {
            ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
            ctx.font = '700 20px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', cx, cy + 1);
        }

        ctx.restore();
    }
}

function drawCurrent(ctx, frame) {
    const top = 82;
    ctx.save();
    roundRect(ctx, 20, top, 440, 62, 14);
    ctx.fillStyle = 'rgba(12, 32, 52, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    label(ctx, '当前', 30, top + 31);

    for (let i = 0; i < 4; i++) {
        const cx = 165 + i * 58;
        const cy = top + 31;
        const value = frame.current[i];
        const hovered = view.hoverSlot === i && frame.status === 'guessing' && value >= 0;

        ctx.save();
        if (value >= 0) {
            const color = COLORS[value];
            ctx.shadowColor = color;
            ctx.shadowBlur = 14;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(cx, cy, 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = 'rgba(6, 16, 26, 0.9)';
            ctx.beginPath();
            ctx.arc(cx, cy, 24, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.strokeStyle = hovered ? 'rgba(251, 191, 36, 0.95)' : 'rgba(94, 234, 212, 0.5)';
        ctx.lineWidth = hovered ? 2.2 : 1.3;
        ctx.stroke();
        ctx.restore();
    }
}

function drawHistory(ctx, frame) {
    const startY = 168;
    const rowH = 32;

    for (let row = 0; row < 10; row++) {
        const y = startY + row * rowH;
        const current = row === frame.history.length && frame.status === 'guessing';

        ctx.save();
        ctx.fillStyle = current ? 'rgba(94, 234, 212, 0.08)' : 'rgba(255, 255, 255, 0.015)';
        roundRect(ctx, 20, y - 15, 440, 29, 8);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.font = '600 14px "Segoe UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(row + 1), 44, y);

        const record = frame.history[row];
        for (let slot = 0; slot < 4; slot++) {
            const cx = 165 + slot * 46;
            const value = record ? record.slots[slot] : -1;

            ctx.save();
            if (value >= 0) {
                ctx.fillStyle = COLORS[value];
                ctx.shadowColor = COLORS[value];
                ctx.shadowBlur = 7;
                ctx.beginPath();
                ctx.arc(cx, y, 12, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(cx, y, 12, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.restore();
        }

        if (record) {
            for (let dot = 0; dot < record.exact; dot++) {
                drawDot(ctx, 352 + (dot % 2) * 16, y - 7 + Math.floor(dot / 2) * 14, '#5eead4', true);
            }

            for (let dot = 0; dot < record.partial; dot++) {
                drawDot(ctx, 392 + (dot % 2) * 16, y - 7 + Math.floor(dot / 2) * 14, '#fbbf24', false);
            }
        }
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('● 位置对', 332, 500);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.7)';
    ctx.fillText('○ 颜色对', 402, 500);
}

function drawDot(ctx, x, y, color, filled) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 4.4, 0, Math.PI * 2);
    if (filled) {
        ctx.fill();
    } else {
        ctx.stroke();
    }

    ctx.restore();
}

function drawPalette(ctx, frame, time) {
    for (let i = 0; i < 6; i++) {
        const cx = 70 + i * 68;
        const cy = 528;
        const hovered = view.hoverPalette === i;
        const active = frame.status === 'guessing';

        ctx.save();
        const pulse = active ? 0.75 + 0.25 * Math.abs(Math.sin(time / 420 + i)) : 0.4;
        ctx.globalAlpha = active ? 1 : 0.5;
        ctx.shadowColor = COLORS[i];
        ctx.shadowBlur = hovered ? 22 : 12 * pulse;
        ctx.fillStyle = COLORS[i];
        ctx.beginPath();
        ctx.arc(cx, cy, hovered ? 27 : 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = hovered ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = hovered ? 2.2 : 1.2;
        ctx.stroke();

        ctx.fillStyle = 'rgba(4, 12, 20, 0.75)';
        ctx.font = '700 15px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), cx, cy + 1);
        ctx.restore();
    }
}

function toVirtual(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return null;
    }

    const rect = view.canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left - layout.ox) / layout.scale,
        y: (event.clientY - rect.top - layout.oy) / layout.scale
    };
}

function paletteAt(point) {
    for (let i = 0; i < 6; i++) {
        const cx = 70 + i * 68;
        const dx = point.x - cx;
        const dy = point.y - 528;
        if (dx * dx + dy * dy <= 30 * 30) {
            return i;
        }
    }

    return -1;
}

function slotAt(point) {
    for (let i = 0; i < 4; i++) {
        const cx = 165 + i * 58;
        const dx = point.x - cx;
        const dy = point.y - 113;
        if (dx * dx + dy * dy <= 30 * 30) {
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

    if (frame.status !== 'guessing') {
        return;
    }

    const point = toVirtual(event);
    if (!point) {
        return;
    }

    const palette = paletteAt(point);
    if (palette >= 0) {
        send(`color:${palette}`);
        window.focus();
        return;
    }

    const slot = slotAt(point);
    if (slot >= 0) {
        send(`slot:${slot}`);
        window.focus();
    }
}

function onPointerMove(event) {
    const point = toVirtual(event);
    if (!point) {
        return;
    }

    const palette = paletteAt(point);
    const slot = slotAt(point);
    if (palette !== view.hoverPalette) {
        view.hoverPalette = palette;
    }

    if (slot !== view.hoverSlot) {
        view.hoverSlot = slot;
    }
}

function onPointerLeave() {
    view.hoverPalette = -1;
    view.hoverSlot = -1;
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

    if (key >= '1' && key <= '6') {
        event.preventDefault();
        send(`color:${Number(key) - 1}`);
    } else if (key === 'Backspace') {
        event.preventDefault();
        send('clear');
    } else if (key === 'Enter') {
        event.preventDefault();
        if (view.lastFrame?.status === 'ready') {
            send('start');
        } else {
            send('submit');
        }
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
