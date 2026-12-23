// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹青蛙过河渲染与输入层：移动、碰撞、计分都在 C# (FroggerGame)，
// 这里只画车道/河道/青蛙，并把方向键、滑动转成移动指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    pointer: null
};

const CAR_COLORS = ['#fb7185', '#fbbf24', '#a78bfa'];

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.pointer = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
        view.canvas.removeEventListener('pointerup', onPointerUp);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('frogger.best');
}

export function saveBest(best) {
    saveNumber('frogger.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'hop':
            playTone({ from: 520, to: 700, duration: 0.05, volume: 0.025 });
            break;
        case 'score':
            playTone({ from: 660, to: 1320, duration: 0.14, volume: 0.04 });
            break;
        case 'die':
            playTone({ from: 320, to: 80, duration: 0.3, volume: 0.05, type: 'sawtooth' });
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

    const cell = frame.cell;

    // 各行底色
    for (let row = 0; row < frame.lanes.length; row++) {
        const kind = frame.lanes[row].kind;
        const y = row * cell;
        if (kind === 'Road') {
            ctx.fillStyle = '#0b1226';
            ctx.fillRect(0, y, frame.fieldWidth, cell);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            ctx.lineWidth = 1;
            ctx.setLineDash([10, 12]);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(frame.fieldWidth, y);
            ctx.stroke();
            ctx.setLineDash([]);
        } else if (kind === 'River') {
            ctx.fillStyle = row % 2 === 0 ? '#07203a' : '#082541';
            ctx.fillRect(0, y, frame.fieldWidth, cell);
        } else if (kind === 'Goal') {
            ctx.fillStyle = '#0a2e26';
            ctx.fillRect(0, y, frame.fieldWidth, cell);
            for (let i = 0; i < frame.slots.length; i++) {
                const filled = i < frame.homes;
                ctx.save();
                ctx.shadowColor = filled ? '#4ade80' : 'rgba(94, 234, 212, 0.4)';
                ctx.shadowBlur = filled ? 14 : 6;
                ctx.fillStyle = filled ? 'rgba(74, 222, 128, 0.85)' : 'rgba(94, 234, 212, 0.14)';
                ctx.beginPath();
                ctx.arc(frame.slots[i], y + cell / 2, cell * 0.32, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        } else {
            ctx.fillStyle = '#0d1b30';
            ctx.fillRect(0, y, frame.fieldWidth, cell);
        }
    }

    // 车辆与原木
    for (let row = 0; row < frame.lanes.length; row++) {
        const lane = frame.lanes[row];
        const y = row * cell;
        for (const mover of lane.movers) {
            if (lane.kind === 'Road') {
                drawCar(ctx, mover.x, y + cell * 0.2, mover.length, cell * 0.6, CAR_COLORS[mover.variant % CAR_COLORS.length]);
            } else {
                drawLog(ctx, mover.x, y + cell * 0.18, mover.length, cell * 0.64);
            }
        }
    }

    // 青蛙
    drawFrog(ctx, frame.frogX, frame.frogY, frame.frogRadius);

    ctx.restore();
}

function drawCar(ctx, x, y, w, h, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(5, 13, 26, 0.55)';
    roundRect(ctx, x + w * 0.22, y + h * 0.2, w * 0.3, h * 0.6, 3);
    ctx.fill();
    ctx.restore();
}

function drawLog(ctx, x, y, w, h) {
    ctx.save();
    ctx.shadowColor = 'rgba(180, 120, 60, 0.5)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#8a5a2b';
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(60, 36, 14, 0.8)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
        const lx = x + (w * i) / 4;
        ctx.beginPath();
        ctx.moveTo(lx, y + 3);
        ctx.lineTo(lx, y + h - 3);
        ctx.stroke();
    }
    ctx.restore();
}

function drawFrog(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#bbf7d0');
    g.addColorStop(1, '#16a34a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // 眼睛
    ctx.fillStyle = '#052e16';
    ctx.beginPath();
    ctx.arc(-r * 0.4, -r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.arc(r * 0.4, -r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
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
        case 'ArrowUp': case 'w': case 'W':
            event.preventDefault(); send('up'); break;
        case 'ArrowDown': case 's': case 'S':
            event.preventDefault(); send('down'); break;
        case 'ArrowLeft': case 'a': case 'A':
            event.preventDefault(); send('left'); break;
        case 'ArrowRight': case 'd': case 'D':
            event.preventDefault(); send('right'); break;
        case ' ': case 'Enter':
            event.preventDefault(); send('start'); break;
        case 'Escape':
            event.preventDefault(); send('restart'); break;
        default:
            break;
    }
}

function onPointerDown(event) {
    event.preventDefault();
    view.pointer = { x: event.clientX, y: event.clientY };
}

function onPointerUp(event) {
    if (!view.pointer) return;
    const dx = event.clientX - view.pointer.x;
    const dy = event.clientY - view.pointer.y;
    view.pointer = null;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) {
        send('up');
        return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
        send(dx > 0 ? 'right' : 'left');
    } else {
        send(dy > 0 ? 'down' : 'up');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
