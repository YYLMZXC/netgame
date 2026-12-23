// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹颠球渲染与输入层：重力、反弹、计分、结束都在 C# (JuggleGame)，
// 这里只画球和场地，并把点击/空格转成 tap 指令（带场地相对 x 控制方向）。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    spin: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.spin = 0;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('juggle.best');
}

export function saveBest(best) {
    saveNumber('juggle.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'tap':
            playTone({ from: 700, to: 1100, duration: 0.07, volume: 0.04 });
            break;
        case 'soft':
            playTone({ from: 500, to: 650, duration: 0.05, volume: 0.02 });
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
    grd.addColorStop(0, '#0a1430');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, frame.fieldWidth, frame.fieldHeight);

    // 计分线（下半区起点，淡色）
    const lineY = frame.fieldHeight * frame.scoreLine;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(frame.fieldWidth, lineY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 地面
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, frame.groundY);
    ctx.lineTo(frame.fieldWidth, frame.groundY);
    ctx.stroke();

    // 球
    view.spin += frame.ballVX * 0.002;
    drawBall(ctx, frame.ballX, frame.ballY, frame.ballRadius, view.spin, frame.ballY >= lineY);

    ctx.restore();
}

function drawBall(ctx, x, y, r, rot, hot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.shadowColor = hot ? '#fbbf24' : '#22d3ee';
    ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, hot ? '#fde68a' : '#a5f3fc');
    g.addColorStop(1, hot ? '#f59e0b' : '#0891b2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // 花纹
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
    ctx.moveTo(0, -r); ctx.lineTo(0, r);
    ctx.stroke();
    ctx.restore();
}

function toLogicalX(event) {
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 400, rect.height / 520);
    const ox = (rect.width - 400 * scale) / 2;
    const x = (event.clientX - rect.left - ox) / scale;
    return Math.max(0, Math.min(1, x / 400));
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('tap');
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function onPointerDown(event) {
    event.preventDefault();
    const rx = toLogicalX(event);
    send(`tap:${rx.toFixed(3)}`);
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
