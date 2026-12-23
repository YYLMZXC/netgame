// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹躲避方块渲染与输入层：方块生成、下落、碰撞与计分都在 C# (DodgeGame)，
// 这里只负责画出来，并把左右移动指令发给引擎。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    disposed: true,
    lastFrame: null,
    pointerActive: false
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.pointerActive = false;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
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
    view.pointerActive = false;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerUp);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('dodge.best');
}

export function saveBest(best) {
    saveNumber('dodge.best', best);
}

export function playSound(kind) {
    switch (kind) {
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

    const fw = view.lastFrame ? view.lastFrame.fieldW : 360;
    const fh = view.lastFrame ? view.lastFrame.fieldH : 640;
    view.scale = Math.min(view.width / fw, view.height / fh);
    view.offsetX = (view.width - fw * view.scale) / 2;
    view.offsetY = (view.height - fh * view.scale) / 2;
}

function render(frame) {
    view.lastFrame = frame;
    draw(frame);
    // 指针按住时持续朝指针方向移动
    if (view.pointerActive && view.lastPointerX != null) {
        updatePointerMove();
    }
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    const fw = frame.fieldW, fh = frame.fieldH;
    const scale = Math.min(view.width / fw, view.height / fh);
    const ox = (view.width - fw * scale) / 2;
    const oy = (view.height - fh * scale) / 2;
    view.scale = scale;
    view.offsetX = ox;
    view.offsetY = oy;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, fh);
    bg.addColorStop(0, '#0a0f1f');
    bg.addColorStop(1, '#05070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, fw, fh);

    // 滚动霓虹网格
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    const scroll = (frame.time * 120) % 40;
    for (let y = -40 + scroll; y < fh; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(fw, y);
        ctx.stroke();
    }
    for (let x = 0; x < fw; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, fh);
        ctx.stroke();
    }

    // 障碍物
    for (const o of frame.obstacles || []) {
        ctx.save();
        ctx.shadowColor = '#f87171';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(248, 113, 113, 0.85)';
        roundRect(ctx, o.X - o.Size / 2, o.Y - o.Size / 2, o.Size, o.Size, 6);
        ctx.fill();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }

    // 玩家
    const px = frame.playerX - frame.playerW / 2;
    const py = frame.playerY - frame.playerH / 2;
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#22d3ee';
    roundRect(ctx, px, py, frame.playerW, frame.playerH, 5);
    ctx.fill();
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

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

view.lastPointerX = null;

function pointerFieldX(event) {
    const rect = view.canvas.getBoundingClientRect();
    const px = event.clientX - rect.left - view.offsetX;
    return px / view.scale;
}

function onPointerDown(event) {
    if (view.disposed) return;
    view.canvas.setPointerCapture?.(event.pointerId);
    view.pointerActive = true;
    view.lastPointerX = pointerFieldX(event);
    updatePointerMove();
}

function onPointerMove(event) {
    if (!view.pointerActive) return;
    view.lastPointerX = pointerFieldX(event);
}

function updatePointerMove() {
    if (!view.lastFrame) return;
    const px = view.lastPointerX;
    const center = view.lastFrame.playerX;
    if (Math.abs(px - center) < 4) {
        send('stop');
    } else if (px < center) {
        send('left');
    } else {
        send('right');
    }
}

function onPointerUp() {
    view.pointerActive = false;
    view.lastPointerX = null;
    send('stop');
}

const keys = new Set();

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('start');
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
        return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        keys.add('left');
        event.preventDefault();
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
        keys.add('right');
        event.preventDefault();
    }
    applyKeys();
}

function onKeyUp(event) {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') keys.delete('left');
    else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') keys.delete('right');
    applyKeys();
}

function applyKeys() {
    if (keys.has('left') && !keys.has('right')) send('left');
    else if (keys.has('right') && !keys.has('left')) send('right');
    else send('stop');
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
