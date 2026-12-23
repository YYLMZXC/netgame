// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹井字棋的渲染与输入层：胜负判定、Minimax 电脑、战绩与连胜都在 C# (TicTacToeGame)，
// 这里只负责 3×3 棋盘的绘制、悬停高亮，并把点击换算成 cell 指令。

const X_COLOR = '#fb7185';
const O_COLOR = '#5eead4';
const HOVER_COLOR = 'rgba(94, 234, 212, 0.1)';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    lastFrame: null,
    disposed: true,
    hover: -1,
    layout: null,
    marks: new Map()
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hover = -1;
    view.layout = null;
    view.marks = new Map();

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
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
    view.layout = null;
    view.hover = -1;
    view.marks = new Map();

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadRecords() {
    const wins = loadNumber('tictactoe.wins');
    const draws = loadNumber('tictactoe.draws');
    const losses = loadNumber('tictactoe.losses');
    const best = loadNumber('tictactoe.best');
    return `${wins}|${draws}|${losses}|${best}`;
}

export function saveRecords(wins, draws, losses, best) {
    saveNumber('tictactoe.wins', wins);
    saveNumber('tictactoe.draws', draws);
    saveNumber('tictactoe.losses', losses);
    saveNumber('tictactoe.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'place':
            playTone({ from: 620, to: 520, duration: 0.07, volume: 0.03 });
            break;
        case 'reject':
            playTone({ from: 240, to: 170, duration: 0.1, volume: 0.026 });
            break;
        case 'win':
            playTone({ from: 560, to: 1180, duration: 0.36, volume: 0.05 });
            break;
        case 'lose':
            playTone({ from: 380, to: 140, duration: 0.32, volume: 0.042 });
            break;
        case 'draw':
            playTone({ from: 520, to: 480, duration: 0.22, volume: 0.03 });
            break;
        default:
            playTone({ from: 470, to: 700, duration: 0.14, volume: 0.03 });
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
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) {
                requestAnimationFrame(loop);
            }
        });
}

function resize() {
    if (!view.canvas) {
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);

    if (view.lastFrame) {
        render(view.lastFrame);
    }
}

function render(frame) {
    if (!view.ctx || !frame) {
        return;
    }

    view.lastFrame = frame;
    trackMarks(frame);
    draw(frame);
}

function trackMarks(frame) {
    const now = frame.time || 0;
    for (let i = 0; i < frame.cells.length; i++) {
        if (frame.cells[i] !== 0 && !view.marks.has(i)) {
            view.marks.set(i, now);
        }
    }

    if (frame.cells.every((value) => value === 0)) {
        view.marks.clear();
    }
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const time = frame.time || 0;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#081726');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const size = Math.min(width, height) * 0.9;
    const ox = (width - size) / 2;
    const oy = (height - size) / 2;
    const cell = size / 3;
    view.layout = { ox, oy, size, cell };

    // 棋盘底板
    ctx.save();
    roundRect(ctx, ox, oy, size, size, 18);
    const panel = ctx.createLinearGradient(ox, oy, ox + size, oy + size);
    panel.addColorStop(0, 'rgba(10, 26, 44, 0.92)');
    panel.addColorStop(1, 'rgba(5, 13, 24, 0.92)');
    ctx.fillStyle = panel;
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // 悬停高亮
    if (view.hover >= 0 && frame.status === 'running' && frame.cells[view.hover] === 0) {
        const col = view.hover % 3;
        const row = Math.floor(view.hover / 3);
        ctx.save();
        ctx.fillStyle = HOVER_COLOR;
        roundRect(ctx, ox + col * cell + 3, oy + row * cell + 3, cell - 6, cell - 6, 12);
        ctx.fill();
        ctx.restore();
    }

    // 井字格线
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = Math.max(2, size * 0.006);
    ctx.lineCap = 'round';
    for (let i = 1; i < 3; i++) {
        const offset = i * cell;
        ctx.beginPath();
        ctx.moveTo(ox + offset, oy + size * 0.06);
        ctx.lineTo(ox + offset, oy + size * 0.94);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(ox + size * 0.06, oy + offset);
        ctx.lineTo(ox + size * 0.94, oy + offset);
        ctx.stroke();
    }
    ctx.restore();

    // 棋子
    const radius = cell * 0.27;
    for (let i = 0; i < frame.cells.length; i++) {
        const value = frame.cells[i];
        if (value === 0) {
            continue;
        }

        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = ox + col * cell + cell / 2;
        const cy = oy + row * cell + cell / 2;
        const started = view.marks.get(i);
        const progress = started === undefined ? 1 : Math.min(1, Math.max(0, (time - started) / 180));
        const eased = 1 - Math.pow(1 - progress, 3);
        const winning = Array.isArray(frame.winning) && frame.winning.includes(i);

        if (value === 1) {
            drawX(ctx, cx, cy, radius * (0.6 + 0.4 * eased), eased, winning);
        } else {
            drawO(ctx, cx, cy, radius * (0.6 + 0.4 * eased), eased, winning);
        }
    }

    // 三连连线
    if (Array.isArray(frame.winning) && frame.winning.length === 3) {
        const start = centerOf(ox, oy, cell, frame.winning[0]);
        const end = centerOf(ox, oy, cell, frame.winning[2]);
        const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time / 320));

        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(3)})`;
        ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
        ctx.shadowBlur = 18;
        ctx.lineWidth = Math.max(4, cell * 0.07);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        ctx.restore();
    }
}

function centerOf(ox, oy, cell, index) {
    return {
        x: ox + (index % 3) * cell + cell / 2,
        y: oy + Math.floor(index / 3) * cell + cell / 2
    };
}

function drawX(ctx, cx, cy, r, progress, winning) {
    const arm = r * Math.min(1, progress + 0.2);
    ctx.save();
    ctx.strokeStyle = winning ? '#fecdd3' : X_COLOR;
    ctx.shadowColor = X_COLOR;
    ctx.shadowBlur = winning ? 22 : 12;
    ctx.lineWidth = Math.max(4, r * 0.34);
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(cx - arm, cy - arm);
    ctx.lineTo(cx + arm, cy + arm);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + arm, cy - arm);
    ctx.lineTo(cx - arm, cy + arm);
    ctx.stroke();
    ctx.restore();
}

function drawO(ctx, cx, cy, r, progress, winning) {
    const sweep = Math.PI * 2 * Math.min(1, progress + 0.05);
    ctx.save();
    ctx.strokeStyle = winning ? '#ccfbf1' : O_COLOR;
    ctx.shadowColor = O_COLOR;
    ctx.shadowBlur = winning ? 22 : 12;
    ctx.lineWidth = Math.max(4, r * 0.32);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + sweep);
    ctx.stroke();
    ctx.restore();
}

function indexAt(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (x < layout.ox || x > layout.ox + layout.size || y < layout.oy || y > layout.oy + layout.size) {
        return -1;
    }

    const col = Math.floor((x - layout.ox) / layout.cell);
    const row = Math.floor((y - layout.oy) / layout.cell);
    return row * 3 + col;
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status === 'ready') {
        send('start');
        window.focus();
        return;
    }

    if (frame.status !== 'running') {
        return;
    }

    const index = indexAt(event);
    if (index < 0) {
        return;
    }

    send(`cell:${index}`);
    window.focus();
}

function onPointerMove(event) {
    const index = indexAt(event);
    if (index !== view.hover) {
        view.hover = index;
    }
}

function onPointerLeave() {
    view.hover = -1;
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key >= '1' && key <= '9') {
        event.preventDefault();
        send(`cell:${Number(key) - 1}`);
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (key === 'Enter') {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
