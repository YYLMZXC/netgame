// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹投篮渲染与输入层：力度振荡、抛物线、重力与篮筐判定都在 C# (BasketballGame)，
// 这里只负责画出来，并把按下/松开转成 charge / shoot 指令。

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
    pointerHeld: false,
    lastMade: false,
    madeFlash: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.pointerHeld = false;
    view.lastMade = false;
    view.madeFlash = 0;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.pointerHeld = false;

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
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerUp);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('basketball.best');
}

export function saveBest(best) {
    saveNumber('basketball.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'shoot':
            playTone({ from: 520, to: 220, duration: 0.14, volume: 0.035 });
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
    view.lastFrame = frame;
    if (frame.lastMade && !view.lastMade) {
        view.madeFlash = performance.now();
    }
    view.lastMade = frame.lastMade;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const fw = frame.fieldW, fh = frame.fieldH;
    const scale = Math.min(view.width / fw, view.height / fh);
    const ox = (view.width - fw * scale) / 2;
    const oy = (view.height - fh * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, fh);
    bg.addColorStop(0, '#10142a');
    bg.addColorStop(1, '#05070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, fw, fh);

    // 地板线
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, frame.groundY + 1);
    ctx.lineTo(fw, frame.groundY + 1);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 篮筐：背板 + 篮圈
    const rimX = frame.rimX, rimY = frame.rimY, half = frame.rimHalf;
    // 背板
    ctx.fillStyle = 'rgba(229, 231, 235, 0.85)';
    ctx.fillRect(rimX + half + 4, rimY - 34, 6, 50);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rimX + half + 4, rimY - 34, 6, 50);
    // 篮圈
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f87171';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(rimX - half, rimY);
    ctx.lineTo(rimX + half, rimY);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // 网（几条竖线）
    ctx.strokeStyle = 'rgba(229, 231, 235, 0.4)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(rimX + i * (half / 2.5), rimY);
        ctx.lineTo(rimX + i * (half / 3.2), rimY + 14);
        ctx.stroke();
    }

    // 球（飞行中显示球位置，否则显示在起点）
    const bx = frame.ball.active ? frame.ball.x : frame.startX;
    const by = frame.ball.active ? frame.ball.y : frame.startY;
    ctx.save();
    ctx.shadowColor = '#fb923c';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(bx, by, frame.ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 球纹路
    ctx.beginPath();
    ctx.moveTo(bx - frame.ballR, by);
    ctx.lineTo(bx + frame.ballR, by);
    ctx.stroke();
    ctx.restore();

    // 充能条
    const meterW = fw - 60;
    const meterX = 30;
    const meterY = fh - 20;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, meterX, meterY, meterW, 10, 5);
    ctx.fill();
    if (frame.charging) {
        const p = frame.power;
        // 中段最佳区域高亮
        ctx.fillStyle = 'rgba(74, 222, 128, 0.5)';
        ctx.fillRect(meterX + meterW * 0.35, meterY, meterW * 0.3, 10);
        const fillW = meterW * p;
        const grd = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
        grd.addColorStop(0, '#22d3ee');
        grd.addColorStop(0.5, '#4ade80');
        grd.addColorStop(1, '#f87171');
        ctx.fillStyle = grd;
        roundRect(ctx, meterX, meterY, fillW, 10, 5);
        ctx.fill();
        // 游标
        ctx.fillStyle = '#fff';
        ctx.fillRect(meterX + fillW - 2, meterY - 2, 4, 14);
    }

    ctx.restore();

    // 进球闪光
    if (view.madeFlash) {
        const age = performance.now() - view.madeFlash;
        if (age < 380) {
            ctx.fillStyle = `rgba(74, 222, 128, ${0.3 * (1 - age / 380)})`;
            ctx.fillRect(0, 0, view.width, view.height);
        } else {
            view.madeFlash = 0;
        }
    }
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function onPointerDown(event) {
    if (view.disposed) return;
    view.canvas.setPointerCapture?.(event.pointerId);
    view.pointerHeld = true;
    send('charge');
}

function onPointerUp() {
    if (!view.pointerHeld) return;
    view.pointerHeld = false;
    send('shoot');
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

let spaceHeld = false;
function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
        return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!spaceHeld) {
            spaceHeld = true;
            send('charge');
        }
    }
}

function onKeyUp(event) {
    if (event.key === ' ' || event.key === 'Enter') {
        spaceHeld = false;
        send('shoot');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
