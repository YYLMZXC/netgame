// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹直升机渲染与输入层：物理、通道生成与碰撞都在 C# (HelicopterGame)，
// 这里只负责把岩壁采样数组画出来、把按住/松开转成推力指令。

const BOARD_W = 520;
const BOARD_H = 560;
const HELI_X = 110;
const STEP = 26;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null,
    prevStatus: 'ready',
    flash: null,
    stars: []
};

function makeStars() {
    view.stars = [];
    for (let i = 0; i < 40; i++) {
        view.stars.push({
            x: Math.random() * BOARD_W,
            y: Math.random() * BOARD_H,
            s: Math.random() * 1.4 + 0.4,
            speed: Math.random() * 0.6 + 0.2
        });
    }
}

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.prevStatus = 'ready';
    view.flash = null;
    makeStars();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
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
    view.flash = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('helicopter.best');
}

export function saveBest(best) {
    saveNumber('helicopter.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.18, volume: 0.032 });
            break;
        default:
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
        .catch(() => {})
        .finally(() => {
            if (!view.disposed) requestAnimationFrame(loop);
        });
}

function resize() {
    if (!view.canvas) return;
    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);
    if (view.lastFrame) render(view.lastFrame);
}

function render(frame) {
    if (!view.ctx || !frame) return;

    if (frame.status !== view.prevStatus) {
        if (frame.status === 'over') {
            view.flash = { kind: 'over', time: performance.now() };
        }
    }
    view.prevStatus = frame.status;
    view.lastFrame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bg.addColorStop(0, '#061226');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 星点
    const speed = frame.status === 'playing' ? 1 : 0.2;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    view.stars.forEach(st => {
        if (frame.status === 'playing') {
            st.x -= st.speed * speed;
            if (st.x < 0) st.x = BOARD_W;
        }
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.s, 0, Math.PI * 2);
        ctx.fill();
    });

    // 岩壁（顶）
    drawWall(ctx, frame.ceiling, true);
    // 岩壁（底）
    drawWall(ctx, frame.floor, false);

    // 直升机
    drawHeli(ctx, frame);

    // 分数
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.font = '700 16px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${frame.score}`, 14, 14);

    ctx.restore();

    if (view.flash) {
        const age = performance.now() - view.flash.time;
        if (age < 320) {
            const alpha = (1 - age / 320) * 0.4;
            ctx.fillStyle = `rgba(248, 113, 113, ${alpha})`;
            ctx.fillRect(0, 0, view.width, view.height);
        } else {
            view.flash = null;
        }
    }
}

function drawWall(ctx, samples, isTop) {
    if (!samples || samples.length === 0) return;
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    if (isTop) {
        grad.addColorStop(0, '#1e3a5f');
        grad.addColorStop(1, '#0b1f3a');
    } else {
        grad.addColorStop(0, '#0b1f3a');
        grad.addColorStop(1, '#1e3a5f');
    }
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    if (isTop) {
        ctx.moveTo(0, 0);
        for (let i = 0; i < samples.length; i++) ctx.lineTo(i * STEP, samples[i]);
        ctx.lineTo((samples.length - 1) * STEP, 0);
    } else {
        ctx.moveTo(0, BOARD_H);
        for (let i = 0; i < samples.length; i++) ctx.lineTo(i * STEP, samples[i]);
        ctx.lineTo((samples.length - 1) * STEP, BOARD_H);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function drawHeli(ctx, frame) {
    const x = HELI_X;
    const y = frame.heliY;
    const angle = Math.max(-0.5, Math.min(0.5, frame.heliVy / 600));

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // 尾焰
    if (frame.thrusting) {
        ctx.save();
        ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(-34 - Math.random() * 6, -4);
        ctx.lineTo(-34 - Math.random() * 6, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // 机身
    ctx.fillStyle = '#e2e8f0';
    ctx.shadowColor = 'rgba(125, 211, 252, 0.7)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 驾驶舱
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(6, -2, 4, 0, Math.PI * 2);
    ctx.fill();

    // 尾梁
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-28, -2);
    ctx.stroke();

    // 主旋翼
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(16, -10);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -10, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (frame && (frame.status === 'ready' || frame.status === 'over')) {
        send('start');
    } else {
        send('thrust:on');
    }
    event.preventDefault();
}

function onPointerUp() {
    send('thrust:off');
}

function onPointerLeave() {
    send('thrust:off');
}

function onContextMenu(event) {
    event.preventDefault();
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        send('thrust:off');
        send('start');
        return;
    }
    if (event.key === ' ' || event.key === 'ArrowUp') {
        event.preventDefault();
        const frame = view.lastFrame;
        if (frame && (frame.status === 'ready' || frame.status === 'over')) {
            send('start');
        } else {
            send('thrust:on');
        }
    }
}

function onKeyUp(event) {
    if (isEditable(event.target)) return;
    if (event.key === ' ' || event.key === 'ArrowUp') {
        send('thrust:off');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
