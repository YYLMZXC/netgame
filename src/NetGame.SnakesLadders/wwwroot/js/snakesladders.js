// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹蛇棋渲染与输入层：棋盘布局、梯子/蛇、胜负判定都在 C# (SnakesLaddersGame)，
// 这里只负责把 10×10 棋盘和两枚棋子画出来，并把掷骰动作转成 roll 指令。

const COLS = 10;
const ROWS = 10;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null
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
    view.lastFrame = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('snakesladders.best');
}

export function saveBest(best) {
    saveNumber('snakesladders.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'roll':
            playTone({ from: 200, to: 500, duration: 0.1, volume: 0.035 });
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
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const board = Math.min(view.width, view.height);
    const cell = board / COLS;
    const ox = (view.width - board) / 2;
    const oy = (view.height - board) / 2;

    ctx.save();
    ctx.translate(ox, oy);

    // 棋盘格
    for (let n = 1; n <= 100; n++) {
        const { x, y } = cellCenter(n, cell);
        const gx = x - cell / 2, gy = y - cell / 2;
        const row = Math.floor((n - 1) / 10);
        ctx.fillStyle = (row % 2 === 0) ? 'rgba(7,18,32,0.6)' : 'rgba(11,22,40,0.6)';
        ctx.fillRect(gx, gy, cell, cell);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(gx, gy, cell, cell);
        // 格号
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = `${Math.floor(cell * 0.22)}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(n), gx + 3, gy + 2);
    }

    // 梯子 / 蛇
    for (const s of frame.shortcuts || []) {
        const a = cellCenter(s.from, cell);
        const b = cellCenter(s.to, cell);
        if (s.ladder) {
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 3;
            ctx.shadowColor = 'rgba(74, 222, 128, 0.7)';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            // 梯蹬
            const steps = 4;
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const mx = a.x + (b.x - a.x) * t;
                const my = a.y + (b.y - a.y) * t;
                ctx.beginPath();
                ctx.moveTo(mx - 7, my);
                ctx.lineTo(mx + 7, my);
                ctx.stroke();
            }
            ctx.shadowBlur = 0;
        } else {
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 3;
            ctx.shadowColor = 'rgba(248, 113, 113, 0.7)';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            const mx = (a.x + b.x) / 2 + (a.y - b.y) * 0.2;
            const my = (a.y + b.y) / 2;
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }
    }

    // 棋子
    const same = frame.playerPos === frame.aiPos && frame.playerPos > 0;
    if (frame.playerPos > 0) {
        const p = cellCenter(frame.playerPos, cell);
        drawToken(ctx, p.x + (same ? -8 : 0), p.y + (same ? -6 : 0), '#22d3ee', cell);
    }
    if (frame.aiPos > 0) {
        const p = cellCenter(frame.aiPos, cell);
        drawToken(ctx, p.x + (same ? 8 : 0), p.y + (same ? 6 : 0), '#f472b6', cell);
    }

    // 起点标记（格 1）与终点（格 100）
    const c1 = cellCenter(1, cell);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.2)';
    ctx.fillRect(c1.x - cell / 2, c1.y - cell / 2, cell, cell);
    const c100 = cellCenter(100, cell);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
    ctx.fillRect(c100.x - cell / 2, c100.y - cell / 2, cell, cell);

    ctx.restore();

    // 骰子（画面右上角）
    drawDie(ctx, view.width - 70, 14, frame.lastPlayerDie, '#22d3ee');
    drawDie(ctx, view.width - 34, 14, frame.lastAiDie, '#f472b6');
}

function cellCenter(n, cell) {
    const row = Math.floor((n - 1) / 10);
    let col = (n - 1) % 10;
    if (row % 2 === 1) col = 9 - col;
    const x = col * cell + cell / 2;
    const y = (9 - row) * cell + cell / 2;
    return { x, y };
}

function drawToken(ctx, x, y, color, cell) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, cell * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
}

function drawDie(ctx, x, y, value, color) {
    const s = 26;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 18, 32, 0.85)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, s, s, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    const pips = diePips(value || 0);
    for (const [px, py] of pips) {
        ctx.beginPath();
        ctx.arc(x + 5 + px * (s - 10), y + 5 + py * (s - 10), 2.4, 0, Math.PI * 2);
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
