// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹弹珠台的渲染与输入层：重力、钉子碰撞、槽位结算、球数与纪录都在 C# (PachinkoGame)，
// 这里只负责弹珠台绘制、瞄准线、落槽闪光，以及键盘/点击到指令的映射。

const BOARD_W = 420;
const BOARD_H = 560;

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
    layout: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.layout = null;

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
    view.layout = null;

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
    return loadNumber('pachinko.best');
}

export function saveBest(best) {
    saveNumber('pachinko.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'launch':
            playTone({ from: 300, to: 620, duration: 0.16, volume: 0.04 });
            break;
        case 'peg':
            playTone({ from: 900, to: 1100, duration: 0.04, volume: 0.02 });
            break;
        case 'slot':
            playTone({ from: 520, to: 760, duration: 0.16, volume: 0.036 });
            break;
        case 'jackpot':
            playTone({ from: 620, to: 1320, duration: 0.34, volume: 0.05 });
            break;
        case 'over':
            playTone({ from: 480, to: 220, duration: 0.4, volume: 0.04 });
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
    bg.addColorStop(0, '#050d16');
    bg.addColorStop(1, '#02060b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;
    view.layout = { scale, ox, oy };

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 台面
    const table = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    table.addColorStop(0, '#0a1c2c');
    table.addColorStop(1, '#061220');
    ctx.fillStyle = table;
    roundRect(ctx, 0, 0, BOARD_W, BOARD_H, 14);
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, 0, 0, BOARD_W, BOARD_H, 14);
    ctx.stroke();

    drawSlots(ctx, frame, time);
    drawPegs(ctx, frame, time);
    drawLauncher(ctx, frame, time);

    if (frame.ballActive) {
        drawBall(ctx, frame, time);
    }

    ctx.restore();
}

function drawPegs(ctx, frame, time) {
    for (const peg of frame.pegs) {
        const pulse = 0.7 + 0.3 * Math.abs(Math.sin(time / 700 + peg.x * 0.05));
        ctx.save();
        ctx.shadowColor = peg.big ? 'rgba(251, 191, 36, 0.9)' : 'rgba(94, 234, 212, 0.9)';
        ctx.shadowBlur = (peg.big ? 16 : 10) * pulse;
        ctx.fillStyle = peg.big ? 'rgba(251, 191, 36, 0.95)' : 'rgba(94, 234, 212, 0.9)';
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(peg.x - peg.r * 0.28, peg.y - peg.r * 0.3, peg.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function drawSlots(ctx, frame, time) {
    const top = BOARD_H - 44;
    const height = 44;

    for (const slot of frame.slots) {
        const hot = slot.score >= 100;
        const mid = slot.score >= 20;
        const base = hot ? '251, 191, 36' : mid ? '56, 189, 248' : '100, 116, 139';
        const landed = frame.lastSlot >= 0
            && frame.ballX >= slot.x && frame.ballX <= slot.x + slot.w
            && frame.flash > 0;

        ctx.save();
        const fill = ctx.createLinearGradient(0, top, 0, top + height);
        fill.addColorStop(0, `rgba(${base}, ${landed ? 0.55 : 0.18})`);
        fill.addColorStop(1, `rgba(${base}, ${landed ? 0.3 : 0.07})`);
        ctx.fillStyle = fill;
        roundRect(ctx, slot.x + 3, top + 4, slot.w - 6, height - 8, 6);
        ctx.fill();

        ctx.strokeStyle = `rgba(${base}, ${landed ? 0.95 : 0.5})`;
        ctx.lineWidth = landed ? 2 : 1.2;
        roundRect(ctx, slot.x + 3, top + 4, slot.w - 6, height - 8, 6);
        ctx.stroke();

        ctx.fillStyle = `rgba(${base}, ${hot ? 1 : 0.85})`;
        ctx.font = `700 ${hot ? 17 : 15}px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(slot.score), slot.x + slot.w / 2, top + height / 2);
        ctx.restore();
    }
}

function drawLauncher(ctx, frame, time) {
    const x = frame.launcherX;
    const y = 50;
    const aimed = frame.status === 'aiming';
    const pulse = 0.6 + 0.4 * Math.abs(Math.sin(time / 320));

    ctx.save();
    // 瞄准虚线
    if (aimed) {
        ctx.strokeStyle = `rgba(94, 234, 212, ${(0.35 + 0.25 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(x, y + 12);
        ctx.lineTo(x, 132);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // 发射器
    ctx.shadowColor = 'rgba(94, 234, 212, 0.85)';
    ctx.shadowBlur = aimed ? 14 : 6;
    ctx.fillStyle = aimed ? 'rgba(94, 234, 212, 0.95)' : 'rgba(94, 234, 212, 0.45)';
    roundRect(ctx, x - 13, y - 8, 26, 18, 6);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(4, 16, 24, 0.85)';
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 2);
    ctx.lineTo(x + 6, y + 2);
    ctx.lineTo(x, y + 12);
    ctx.closePath();
    ctx.fill();

    // 剩余球数
    ctx.fillStyle = 'rgba(226, 240, 247, 0.75)';
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`× ${frame.ballsLeft}`, x, y - 20);
    ctx.restore();
}

function drawBall(ctx, frame, time) {
    const x = frame.ballX;
    const y = frame.ballY;

    ctx.save();
    ctx.shadowColor = 'rgba(251, 241, 200, 0.95)';
    ctx.shadowBlur = 16;

    const trail = ctx.createRadialGradient(x, y, 1, x, y, 12);
    trail.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    trail.addColorStop(0.55, 'rgba(255, 236, 179, 0.85)');
    trail.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff8e1';
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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

    if (frame.status !== 'aiming') {
        return;
    }

    const point = toVirtual(event);
    if (!point) {
        return;
    }

    send(`aim:${point.x.toFixed(1)}`);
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

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowLeft' || lower === 'a') {
        event.preventDefault();
        send('left');
    } else if (key === 'ArrowRight' || lower === 'd') {
        event.preventDefault();
        send('right');
    } else if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        if (view.lastFrame?.status === 'ready') {
            send('start');
        } else if (view.lastFrame?.status === 'aiming') {
            send('launch');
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
