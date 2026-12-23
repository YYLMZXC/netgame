// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹打靶场渲染与输入层：靶子生成、存活、命中判定、计分都在 C# (ShootingGalleryGame)，
// 这里只画靶子、准星和时间条，并把点击/空格转成 fire 指令（逻辑场地坐标）。

const FIELD_W = 400;
const FIELD_H = 520;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    pointer: { x: FIELD_W / 2, y: FIELD_H / 2 }
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    if (view.canvas) {
        view.canvas.removeEventListener('pointermove', onPointerMove);
        view.canvas.removeEventListener('pointerdown', onPointerDown);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('shootinggallery.best');
}

export function saveBest(best) {
    saveNumber('shootinggallery.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'hit':
            playTone({ from: 900, to: 1400, duration: 0.09, volume: 0.04 });
            break;
        case 'miss':
            playTone({ from: 180, to: 90, duration: 0.08, volume: 0.025 });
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

    const scale = Math.min(view.width / frame.fieldWidth, view.height / frame.fieldHeight);
    const ox = (view.width - frame.fieldWidth * scale) / 2;
    const oy = (view.height - frame.fieldHeight * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景
    const grd = ctx.createLinearGradient(0, 0, 0, frame.fieldHeight);
    grd.addColorStop(0, '#0c1730');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, frame.fieldWidth, frame.fieldHeight);

    // 靶子
    for (const t of frame.targets || []) {
        drawTarget(ctx, t);
    }

    // 准星
    drawCrosshair(ctx, view.pointer.x, view.pointer.y);

    ctx.restore();
}

function drawTarget(ctx, t) {
    const fade = 1 - Math.max(0, (t.age / t.ttl) - 0.6) / 0.4;
    const alpha = Math.max(0.25, fade);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = '#f87171';
    ctx.shadowBlur = 12;
    // 外环
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.radius * 0.66, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.radius * 0.33, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawCrosshair(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.moveTo(x - 18, y); ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 6, y); ctx.lineTo(x + 18, y);
    ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 6);
    ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 18);
    ctx.stroke();
    ctx.restore();
}

function toLogical(event) {
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD_W, rect.height / FIELD_H);
    const ox = (rect.width - FIELD_W * scale) / 2;
    const oy = (rect.height - FIELD_H * scale) / 2;
    const x = (event.clientX - rect.left - ox) / scale;
    const y = (event.clientY - rect.top - oy) / scale;
    return { x, y };
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onPointerMove(event) {
    const p = toLogical(event);
    view.pointer.x = Math.max(0, Math.min(FIELD_W, p.x));
    view.pointer.y = Math.max(0, Math.min(FIELD_H, p.y));
}

function onPointerDown(event) {
    const p = toLogical(event);
    fire(p.x, p.y);
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    if (event.key === ' ') {
        event.preventDefault();
        fire(view.pointer.x, view.pointer.y);
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function fire(x, y) {
    send(`fire:${x.toFixed(2)},${y.toFixed(2)}`);
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
