// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹反应测试的渲染与输入层：等待、计时、抢跑与轮次都在 C# (ReactionGame)，
// 这里只负责色块、成绩条与点击/按键映射。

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
    disposed: true,
    lastStatus: ''
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.lastStatus = '';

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
    return loadNumber('reaction.best');
}

export function saveBest(best) {
    saveNumber('reaction.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'hit':
            playTone({ from: 720, to: 1100, duration: 0.1, volume: 0.032 });
            break;
        case 'reject':
            playTone({ from: 220, to: 150, duration: 0.12, volume: 0.03 });
            break;
        case 'retry':
            playTone({ from: 380, to: 520, duration: 0.1, volume: 0.026 });
            break;
        default:
            playTone({ from: 470, to: 760, duration: 0.14, volume: 0.03 });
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

    if (frame.status === 'go' && view.lastStatus !== 'go') {
        playTone({ from: 660, to: 1320, duration: 0.16, volume: 0.045 });
    }

    view.lastStatus = frame.status;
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

function palette(status) {
    switch (status) {
        case 'waiting':
            return { from: '#7f1d1d', to: '#b91c1c', glow: 'rgba(248, 113, 113, 0.5)', text: '等待变绿…' };
        case 'go':
            return { from: '#15803d', to: '#22c55e', glow: 'rgba(74, 222, 128, 0.75)', text: '点！' };
        case 'toosoon':
            return { from: '#92400e', to: '#d97706', glow: 'rgba(251, 191, 36, 0.6)', text: '太早了，点击重来' };
        case 'over':
            return { from: '#0f2a3a', to: '#123a4d', glow: 'rgba(56, 189, 248, 0.35)', text: '五轮结束' };
        default:
            return { from: '#0f2a3a', to: '#123a4d', glow: 'rgba(56, 189, 248, 0.35)', text: '点击开始' };
    }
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

    const colors = palette(frame.status);

    // 主色块
    const panelX = 40;
    const panelY = 46;
    const panelW = 440;
    const panelH = 246;

    ctx.save();
    ctx.shadowColor = colors.glow;
    ctx.shadowBlur = 34;
    const fill = ctx.createLinearGradient(panelX, panelY, panelX + panelW, panelY + panelH);
    fill.addColorStop(0, colors.from);
    fill.addColorStop(1, colors.to);
    ctx.fillStyle = fill;
    roundRect(ctx, panelX, panelY, panelW, panelH, 26);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, panelX, panelY, panelW, panelH, 26);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 30px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(colors.text, 260, 160);

    // 等待时显示呼吸圆点，变绿后显示毫秒计时
    if (frame.status === 'waiting') {
        const time = frame.time || 0;
        const pulse = 0.55 + 0.45 * Math.sin(time / 260);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#fecaca';
        ctx.beginPath();
        ctx.arc(260, 108, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    } else if (frame.status === 'go') {
        ctx.fillStyle = 'rgba(240, 253, 244, 0.92)';
        ctx.font = '700 22px "Segoe UI", sans-serif';
        ctx.fillText(`${Math.round(frame.elapsed * 1000)} ms`, 260, 214);
    } else if (frame.status === 'toosoon') {
        ctx.fillStyle = 'rgba(255, 247, 237, 0.9)';
        ctx.font = '600 15px "Segoe UI", "PingFang SC", sans-serif';
        ctx.fillText('本轮成绩不算，点击重新等待', 260, 214);
    } else if (frame.status === 'over' && frame.average > 0) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
        ctx.font = '700 26px "Segoe UI", sans-serif';
        ctx.fillText(`${frame.average} ms`, 260, 214);
    }

    // 五轮成绩
    ctx.font = '600 13px "Segoe UI", sans-serif';
    for (let i = 0; i < frame.rounds; i++) {
        const chipW = 78;
        const gap = 12;
        const total = frame.rounds * chipW + (frame.rounds - 1) * gap;
        const x = (BOARD_W - total) / 2 + i * (chipW + gap);
        const y = 328;
        const value = frame.results[i];
        const isCurrent = i === frame.round - 1 && frame.status !== 'over';

        ctx.save();
        if (value > 0) {
            ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        } else if (isCurrent) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
        } else {
            ctx.fillStyle = 'rgba(12, 24, 38, 0.8)';
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
        }

        ctx.lineWidth = 1.2;
        roundRect(ctx, x, y, chipW, 40, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = value > 0 ? '#a5f3fc' : 'rgba(148, 163, 184, 0.6)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 12px "Segoe UI", sans-serif';
        ctx.fillText(value > 0 ? `${value} ms` : `第 ${i + 1} 轮`, x + chipW / 2, y + 20);
        ctx.restore();
    }

    ctx.fillStyle = 'rgba(226, 240, 247, 0.5)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('先等红灯变绿，再点击', 260, 398);

    ctx.restore();
}

function onPointerDown() {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    if (view.lastFrame.status === 'ready') {
        send('start');
    } else {
        send('press');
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

    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send(frame && frame.status === 'ready' ? 'start' : 'press');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
