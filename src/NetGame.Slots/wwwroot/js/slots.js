// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹老虎机渲染与输入层：随机、停轮时序与赔付判定都在 C# (SlotsGame)，
// 这里只负责把三个滚轮的当前符号画出来，并把拉杆动作转成 spin 指令。

const BOARD_W = 460;
const BOARD_H = 300;
const REELS = 3;

const SYMBOLS = [
    { glyph: '🍒', color: '#ef4444' },
    { glyph: '🍋', color: '#facc15' },
    { glyph: '🔔', color: '#fb923c' },
    { glyph: '⭐', color: '#fbbf24' },
    { glyph: '💎', color: '#38bdf8' },
    { glyph: '7', color: '#c084fc' }
];

const BET = 10;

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
    prevPayout: 0,
    flash: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.prevPayout = 0;
    view.flash = null;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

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
    return loadNumber('slots.best');
}

export function saveBest(best) {
    saveNumber('slots.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'spin':
            playTone({ from: 300, to: 600, duration: 0.12, volume: 0.04 });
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
    const ctx = view.ctx;
    if (!ctx || !frame) return;

    if (frame.lastPayout > view.prevPayout && frame.lastPayout > 0) {
        view.flash = { time: performance.now(), jackpot: frame.lastPayout > BET };
    }
    view.prevPayout = frame.lastPayout;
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

    // 机身背景
    const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bg.addColorStop(0, '#1a0b2e');
    bg.addColorStop(1, '#0a0612');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 顶部霓虹条
    ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
    ctx.shadowBlur = 16;
    ctx.fillRect(20, 22, BOARD_W - 40, 8);
    ctx.shadowBlur = 0;

    // 三个滚轮窗口
    const winW = 110;
    const winH = 150;
    const gap = 18;
    const totalW = REELS * winW + (REELS - 1) * gap;
    const startX = (BOARD_W - totalW) / 2;
    const winY = (BOARD_H - winH) / 2 + 10;

    const reels = frame.reels || [];
    for (let i = 0; i < REELS; i++) {
        const r = reels[i] || { index: 0, spinning: false };
        const x = startX + i * (winW + gap);
        drawReelWindow(ctx, x, winY, winW, winH, r.index, r.spinning, i);
    }

    // 积分显示
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 16px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`积分 ${frame.credits}`, BOARD_W / 2, BOARD_H - 22);

    ctx.restore();

    // 中奖闪光
    if (view.flash) {
        const age = performance.now() - view.flash.time;
        if (age < 420) {
            const alpha = (1 - age / 420) * (view.flash.jackpot ? 0.45 : 0.3);
            ctx.fillStyle = view.flash.jackpot
                ? `rgba(251, 191, 36, ${alpha})`
                : `rgba(74, 222, 128, ${alpha})`;
            ctx.fillRect(0, 0, view.width, view.height);
        } else {
            view.flash = null;
        }
    }
}

function drawReelWindow(ctx, x, y, w, h, index, spinning, reelIdx) {
    // 窗口框
    ctx.save();
    ctx.fillStyle = '#02060d';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
    ctx.shadowBlur = 10;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();

    // 裁剪到窗口内绘制符号
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const sym = SYMBOLS[index % SYMBOLS.length];
    const tile = 72;
    const cx = x + w / 2;
    const cy = y + h / 2;

    if (spinning) {
        // 运动模糊：上下各画一份半透明符号
        for (const off of [-tile, 0, tile]) {
            ctx.globalAlpha = off === 0 ? 0.95 : 0.3;
            drawSymbol(ctx, sym, cx, cy + off, tile);
        }
    } else {
        ctx.globalAlpha = 1;
        drawSymbol(ctx, sym, cx, cy, tile);
    }

    ctx.globalAlpha = 1;
    ctx.restore();

    // 滚轮编号
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.font = '600 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`REEL ${reelIdx + 1}`, x + w / 2, y - 7);
    ctx.restore();
}

function drawSymbol(ctx, sym, cx, cy, size) {
    ctx.save();
    ctx.shadowColor = sym.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = sym.color;
    roundRect(ctx, cx - size / 2, cy - size / 2, size, size, 12);
    ctx.globalAlpha *= 0.18;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = `${Math.floor(size * 0.7)}px "Segoe UI Emoji", "Segoe UI Symbol", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = sym.color;
    ctx.shadowBlur = 10;
    ctx.fillText(sym.glyph, cx, cy + 1);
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

function onPointerDown() {
    if (view.disposed) return;
    send('spin');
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
        send('start');
        return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('spin');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
