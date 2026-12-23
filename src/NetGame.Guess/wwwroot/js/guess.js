// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹猜数字的渲染与输入层：答案、区间收窄与次数都在 C# (GuessGame)，
// 这里只负责大号输入、提示、区间条与历史格子，以及数字键映射。

const BOARD_W = 520;
const BOARD_H = 420;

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
    return loadNumber('guess.best');
}

export function saveBest(best) {
    saveNumber('guess.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'type':
            playTone({ from: 620, to: 700, duration: 0.04, volume: 0.018 });
            break;
        case 'low':
            playTone({ from: 420, to: 520, duration: 0.12, volume: 0.028 });
            break;
        case 'high':
            playTone({ from: 520, to: 400, duration: 0.12, volume: 0.028 });
            break;
        case 'win':
            playTone({ from: 580, to: 1180, duration: 0.32, volume: 0.048 });
            break;
        case 'back':
            playTone({ from: 420, to: 340, duration: 0.05, volume: 0.016 });
            break;
        case 'reject':
            playTone({ from: 240, to: 170, duration: 0.09, volume: 0.024 });
            break;
        default:
            playTone({ from: 470, to: 720, duration: 0.14, volume: 0.03 });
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

    // 大号输入框
    const boxX = 110;
    const boxY = 58;
    const boxW = 300;
    const boxH = 96;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 22, 36, 0.85)';
    ctx.strokeStyle = frame.status === 'playing' ? 'rgba(56, 189, 248, 0.6)' : 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
    ctx.shadowBlur = 14;
    roundRect(ctx, boxX, boxY, boxW, boxH, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const shown = frame.status === 'won' ? String(frame.answer) : (frame.input || '?');
    ctx.fillStyle = frame.status === 'won' ? '#4ade80' : (frame.input ? '#f8fafc' : 'rgba(148, 163, 184, 0.45)');
    ctx.font = '700 56px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shown, boxX + boxW / 2, boxY + boxH / 2 + 2);

    // 提示
    let tip = '输入 1~100 的整数';
    let color = 'rgba(226, 240, 247, 0.65)';
    if (frame.status === 'won') {
        tip = `猜中！用了 ${frame.attempts} 次`;
        color = '#4ade80';
    } else if (frame.lastHint === 'low') {
        tip = `${frame.lastGuess} 太小了，再大一点`;
        color = '#22d3ee';
    } else if (frame.lastHint === 'high') {
        tip = `${frame.lastGuess} 太大了，再小一点`;
        color = '#fbbf24';
    }

    ctx.fillStyle = color;
    ctx.font = '700 20px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(tip, BOARD_W / 2, 194);

    // 区间条
    const barX = 60;
    const barY = 238;
    const barW = BOARD_W - 120;
    ctx.fillStyle = 'rgba(12, 24, 38, 0.9)';
    roundRect(ctx, barX, barY, barW, 14, 7);
    ctx.fill();

    const lowRatio = (frame.low - 1) / 99;
    const highRatio = (frame.high - 1) / 99;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
    roundRect(ctx, barX + barW * lowRatio, barY, Math.max(4, barW * (highRatio - lowRatio)), 14, 7);
    ctx.fill();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1', barX, barY + 30);
    ctx.textAlign = 'right';
    ctx.fillText('100', barX + barW, barY + 30);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#a5f3fc';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(`还剩 ${frame.low} ~ ${frame.high}`, BOARD_W / 2, barY + 52);

    // 历史
    const history = frame.history.slice(-10);
    history.forEach((record, index) => {
        const chipW = 42;
        const gap = 6;
        const total = history.length * chipW + (history.length - 1) * gap;
        const x = (BOARD_W - total) / 2 + index * (chipW + gap);
        const y = 320;

        ctx.save();
        ctx.fillStyle = record.hint === 'correct'
            ? 'rgba(74, 222, 128, 0.18)'
            : record.hint === 'low'
                ? 'rgba(34, 211, 238, 0.14)'
                : 'rgba(251, 191, 36, 0.14)';
        ctx.strokeStyle = record.hint === 'correct'
            ? 'rgba(74, 222, 128, 0.65)'
            : record.hint === 'low'
                ? 'rgba(34, 211, 238, 0.5)'
                : 'rgba(251, 191, 36, 0.5)';
        ctx.lineWidth = 1.1;
        roundRect(ctx, x, y, chipW, 30, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = record.hint === 'correct'
            ? '#86efac'
            : record.hint === 'low'
                ? '#a5f3fc'
                : '#fde68a';
        ctx.font = '600 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(record.value), x + chipW / 2, y + 15);
        ctx.restore();
    });

    ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('数字键输入 · Enter 提交 · Backspace 退格', BOARD_W / 2, 380);

    ctx.restore();
}

function onPointerDown() {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    if (view.lastFrame.status !== 'playing') {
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

    if (!frame) {
        return;
    }

    if (frame.status !== 'playing') {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            send('start');
        }

        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        send('enter');
    } else if (event.key === 'Backspace') {
        event.preventDefault();
        send('back');
    } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        send(`digit:${event.key}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
