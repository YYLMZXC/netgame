// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹接金币渲染与输入层：所有物理、生成、碰撞、计分都在 C# (CoinCatchGame)，
// 这里只把场地、篮子和下落物画出来，并把按键/指针转成移动指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    pointerActive: false
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.pointerActive = false;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
        view.canvas.removeEventListener('pointermove', onPointerMove);
        view.canvas.removeEventListener('pointerup', onPointerUp);
        view.canvas.removeEventListener('pointerleave', onPointerUp);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('coincatch.best');
}

export function saveBest(best) {
    saveNumber('coincatch.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'coin':
            playTone({ from: 880, to: 1320, duration: 0.08, volume: 0.035 });
            break;
        case 'bomb':
            playTone({ from: 220, to: 60, duration: 0.18, volume: 0.05 });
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
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    // contain 缩放：逻辑场地 frame.fieldWidth x fieldHeight
    const scale = Math.min(view.width / frame.fieldWidth, view.height / frame.fieldHeight);
    const ox = (view.width - frame.fieldWidth * scale) / 2;
    const oy = (view.height - frame.fieldHeight * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景渐变
    const grd = ctx.createLinearGradient(0, 0, 0, frame.fieldHeight);
    grd.addColorStop(0, '#0a1426');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, frame.fieldWidth, frame.fieldHeight);

    // 顶部危险提示线（篮子位置参考）
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, frame.basketY);
    ctx.lineTo(frame.fieldWidth, frame.basketY);
    ctx.stroke();

    // 下落物
    for (const it of frame.items || []) {
        if (it.bomb) drawBomb(ctx, it.x, it.y, frame.itemRadius);
        else drawCoin(ctx, it.x, it.y, frame.itemRadius);
    }

    // 篮子
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#22d3ee';
    roundRect(ctx, frame.basketX, frame.basketY, frame.basketWidth, frame.basketHeight, 6);
    ctx.fill();
    ctx.restore();

    ctx.restore();
}

function drawCoin(ctx, x, y, r) {
    ctx.save();
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 10;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, '#fde68a');
    g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.font = `bold ${Math.floor(r * 1.1)}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('¥', x, y + 1);
    ctx.restore();
}

function drawBomb(ctx, x, y, r) {
    ctx.save();
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 引线
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.6, y - r * 1.6, x + r * 0.2, y - r * 1.9);
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(x + r * 0.2, y - r * 1.9, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    switch (event.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
            event.preventDefault();
            send('left');
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            event.preventDefault();
            send('right');
            break;
        case ' ':
            event.preventDefault();
            send('start');
            break;
        case 'Escape':
            event.preventDefault();
            send('restart');
            break;
        default:
            break;
    }
}

function onKeyUp(event) {
    switch (event.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
        case 'ArrowRight':
        case 'd':
        case 'D':
            send('stop');
            break;
        default:
            break;
    }
}

function pointerRelative(event) {
    const rect = view.canvas.getBoundingClientRect();
    // 场地被 contain 居中，换算成逻辑场地上的相对位置
    const scale = Math.min(rect.width / 400, rect.height / 600);
    const ox = (rect.width - 400 * scale) / 2;
    const x = (event.clientX - rect.left - ox) / scale;
    return Math.max(0, Math.min(1, x / 400));
}

function onPointerDown(event) {
    view.pointerActive = true;
    view.canvas?.setPointerCapture?.(event.pointerId);
    send('stop');
    send(`mx:${pointerRelative(event)}`);
}

function onPointerMove(event) {
    if (!view.pointerActive) return;
    send(`mx:${pointerRelative(event)}`);
}

function onPointerUp(event) {
    view.pointerActive = false;
    try { view.canvas?.releasePointerCapture?.(event.pointerId); } catch (_) {}
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
