// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹抓娃娃机渲染与输入层：爪子移动、下爪、抓取判定都在 C# (ClawMachineGame)，
// 这里只画机箱、奖品和爪子，并把空格/点击转成 drop 指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true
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

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('clawmachine.best');
}

export function saveBest(best) {
    saveNumber('clawmachine.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'drop':
            playTone({ from: 600, to: 200, duration: 0.18, volume: 0.04 });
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

    // 机箱内部
    const grd = ctx.createLinearGradient(0, 0, 0, frame.fieldHeight);
    grd.addColorStop(0, '#0b1430');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, frame.fieldWidth, frame.fieldHeight);

    // 顶部导轨
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(0, frame.topY - 4, frame.fieldWidth, 4);

    // 奖品
    for (const p of frame.prizes || []) {
        if (p.grabbed) continue;
        drawPrize(ctx, p, frame.prizeY);
    }

    // 爪子
    drawClaw(ctx, frame.clawX, frame.clawY, frame.topY);

    ctx.restore();
}

function drawPrize(ctx, p, baseY) {
    const w = p.width;
    const h = 44;
    const x = p.x - w / 2;
    const y = baseY - h;
    ctx.save();
    ctx.shadowColor = '#a78bfa';
    ctx.shadowBlur = 10;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#c4b5fd');
    g.addColorStop(1, '#7c3aed');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#ddd6fe';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ede9fe';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${p.points}`, p.x, y + h / 2);
    ctx.restore();
}

function drawClaw(ctx, cx, cy, topY) {
    ctx.save();
    // 缆绳
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    // 顶盖
    ctx.fillStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 8;
    roundRect(ctx, cx - 14, cy, 28, 8, 3);
    ctx.fill();
    ctx.shadowBlur = 0;
    // 爪指
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 8);
    ctx.lineTo(cx - 14, cy + 22);
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx, cy + 24);
    ctx.moveTo(cx + 8, cy + 8);
    ctx.lineTo(cx + 14, cy + 22);
    ctx.stroke();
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
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('drop');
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
