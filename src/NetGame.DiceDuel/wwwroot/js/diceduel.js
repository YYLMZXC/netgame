// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹骰子比大小渲染与输入层：点数、胜负、筹码都在 C# (DiceDuelGame)，
// 这里只画四枚骰子（你 2 枚 + 电脑 2 枚）和点数和，并把空格转成 roll 指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastRound: -1,
    spinUntil: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastRound = -1;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('diceduel.best');
}

export function saveBest(best) {
    saveNumber('diceduel.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'roll':
            playTone({ from: 180, to: 520, duration: 0.12, volume: 0.04 });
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
        .then(f => render(f, timestamp))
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

function render(frame, timestamp) {
    if (frame.round > view.lastRound) {
        view.lastRound = frame.round;
        view.spinUntil = timestamp + 420;
    }
    draw(frame, timestamp);
}

function draw(frame, timestamp) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const w = view.width, h = view.height;
    const cx = w / 2;
    const die = Math.min(w, h) * 0.2;
    const gap = die * 0.3;
    const playerY = h * 0.32;
    const dealerY = h * 0.72;

    const spinning = timestamp < view.spinUntil;
    const rnd = (seed) => { let x = Math.sin(seed + timestamp * 0.05) * 10000; return 1 + Math.floor((x - Math.floor(x)) * 6); };

    // 你
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('你', cx, playerY - die - 8);
    const p1 = spinning ? rnd(1) : frame.playerDie1;
    const p2 = spinning ? rnd(2) : frame.playerDie2;
    drawDie(ctx, cx - die - gap / 2, playerY, die, p1, '#22d3ee');
    drawDie(ctx, cx + gap / 2, playerY, die, p2, '#22d3ee');
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillText(`合计 ${spinning ? '·' : frame.playerSum}`, cx, playerY + die + 22);

    // 分隔
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.15, h / 2);
    ctx.lineTo(w * 0.85, h / 2);
    ctx.stroke();

    // 电脑
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.fillText('电脑', cx, dealerY - die - 8);
    const d1 = spinning ? rnd(3) : frame.dealerDie1;
    const d2 = spinning ? rnd(4) : frame.dealerDie2;
    drawDie(ctx, cx - die - gap / 2, dealerY, die, d1, '#f472b6');
    drawDie(ctx, cx + gap / 2, dealerY, die, d2, '#f472b6');
    ctx.fillStyle = '#f9a8d4';
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillText(`合计 ${spinning ? '·' : frame.dealerSum}`, cx, dealerY + die + 22);
}

function drawDie(ctx, cx, cy, size, value, color) {
    const s = size;
    const x = cx - s / 2, y = cy - s / 2;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(7, 18, 32, 0.95)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, s, s, Math.max(6, s * 0.14));
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    const pips = diePips(value || 0);
    const pad = s * 0.26;
    for (const [px, py] of pips) {
        ctx.beginPath();
        ctx.arc(x + pad + px * (s - 2 * pad), y + pad + py * (s - 2 * pad), Math.max(2, s * 0.08), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function diePips(v) {
    const map = {
        0: [],
        1: [[0.5, 0.5]],
        2: [[0.2, 0.2], [0.8, 0.8]],
        3: [[0.2, 0.2], [0.5, 0.5], [0.8, 0.8]],
        4: [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]],
        5: [[0.2, 0.2], [0.8, 0.2], [0.5, 0.5], [0.2, 0.8], [0.8, 0.8]],
        6: [[0.2, 0.15], [0.8, 0.15], [0.2, 0.5], [0.8, 0.5], [0.2, 0.85], [0.8, 0.85]]
    };
    return map[v] || [];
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
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('roll');
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
