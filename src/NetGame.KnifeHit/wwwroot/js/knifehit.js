// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹见缝插针渲染与输入层：圆盘旋转、飞刀飞行与碰撞判定都在 C# (KnifeHitGame)，
// 这里只负责按引擎给的角度与距离把圆盘、刀画出来，并把点击/空格转成掷刀指令。

const BOARD_W = 520;
const BOARD_H = 560;

const CX = 260;
const CY = 200;
const WHEEL_R = 70;     // 与引擎一致
const KNIFE_LEN = 46;   // 与引擎一致
const FLY_START = 220;  // 与引擎一致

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
    prevStatus: 'ready',
    flash: null // { kind, time }
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.prevStatus = 'ready';
    view.flash = null;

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
    view.flash = null;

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
    return loadNumber('knifehit.best');
}

export function saveBest(best) {
    saveNumber('knifehit.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'throw':
            playTone({ from: 880, to: 1320, duration: 0.05, volume: 0.018 });
            break;
        case 'stick':
            playTone({ from: 520, to: 380, duration: 0.05, volume: 0.02 });
            break;
        case 'next':
            playTone({ from: 520, to: 1040, duration: 0.2, volume: 0.035 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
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

    if (frame.status !== view.prevStatus) {
        if (frame.status === 'gameover') {
            view.flash = { kind: 'over', time: performance.now() };
        } else if (frame.status === 'levelcomplete') {
            view.flash = { kind: 'clear', time: performance.now() };
        }
    }
    view.prevStatus = frame.status;

    view.lastFrame = frame;
    draw(frame);
}

function drawKnife(ctx, tipX, tipY, angle, len, color, glow) {
    const tailX = tipX + Math.cos(angle) * len;
    const tailY = tipY + Math.sin(angle) * len;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();

    // 刀柄（尾部小方块）
    ctx.fillStyle = glow;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(tailX, tailY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#061226');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 圆盘
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#0b1f3a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CX, CY, WHEEL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 圆盘上的旋转标记（局部角度 0 → 世界角度 wheelAngle）
    const markX = CX + Math.cos(frame.wheelAngle) * (WHEEL_R - 14);
    const markY = CY + Math.sin(frame.wheelAngle) * (WHEEL_R - 14);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(markX, markY, 6, 0, Math.PI * 2);
    ctx.fill();

    // 中心小圆
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(CX, CY, 10, 0, Math.PI * 2);
    ctx.fill();

    // 已钉住的刀
    (frame.stuckAngles || []).forEach((local) => {
        const world = local + frame.wheelAngle;
        const tipX = CX + Math.cos(world) * WHEEL_R;
        const tipY = CY + Math.sin(world) * WHEEL_R;
        drawKnife(ctx, tipX, tipY, world, KNIFE_LEN, '#e2e8f0', '#38bdf8');
    });

    // 飞行中的刀
    if (frame.flying >= 0) {
        const tipY = CY + frame.flying;
        drawKnife(ctx, CX, tipY, Math.PI / 2, KNIFE_LEN, '#fef3c7', '#fbbf24');
    }

    // 底部剩余刀队列
    const queueTop = 430;
    for (let i = 0; i < frame.remaining; i++) {
        const y = queueTop + i * 18;
        if (y > BOARD_H - 16) break;
        ctx.save();
        ctx.globalAlpha = 0.55 - i * 0.02;
        drawKnife(ctx, CX, y, Math.PI / 2, 30, '#cbd5e1', '#64748b');
        ctx.restore();
    }

    // 提示文字
    ctx.fillStyle = frame.status === 'playing' ? 'rgba(125, 211, 252, 0.8)' : 'rgba(148, 163, 184, 0.5)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`第 ${frame.level} 关 · 还需 ${frame.remaining} 刀`, BOARD_W / 2, 30);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText('点击棋盘 / 空格 掷刀', BOARD_W / 2, 538);

    ctx.restore();

    // 反馈闪色
    if (view.flash) {
        const age = performance.now() - view.flash.time;
        if (age < 320) {
            const alpha = (1 - age / 320) * 0.4;
            ctx.fillStyle = view.flash.kind === 'over'
                ? `rgba(248, 113, 113, ${alpha})`
                : `rgba(74, 222, 128, ${alpha})`;
            ctx.fillRect(0, 0, width, height);
        } else {
            view.flash = null;
        }
    }
}

function onPointerDown() {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status === 'playing') {
        send('throw');
    } else if (frame.status === 'ready') {
        send('start');
    } else if (frame.status === 'levelcomplete') {
        send('next');
    } else if (frame.status === 'gameover') {
        send('restart');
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
    if (!frame) {
        return;
    }

    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (event.key === ' ' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (frame.status === 'playing') {
            send('throw');
        } else if (frame.status === 'ready') {
            send('start');
        } else if (frame.status === 'levelcomplete') {
            send('next');
        } else if (frame.status === 'gameover') {
            send('restart');
        }

        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        if (frame.status === 'levelcomplete') {
            send('next');
        } else {
            send('restart');
        }
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
