// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹点格棋渲染与输入层：落线合法性、围格计分、回合与电脑 AI 都在 C# (DotsBoxesGame)，
// 这里负责画点阵、方格、已画边与悬停提示，并把点击换算成最近的边。

const BOARD_W = 520;
const BOARD_H = 440;
const DOTS = 5;
const SPACING = 92;
const ORIGIN_X = (BOARD_W - (DOTS - 1) * SPACING) / 2;
const ORIGIN_Y = (BOARD_H - (DOTS - 1) * SPACING) / 2;
const EDGE_COUNT = 40;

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
    hoverEdge: -1
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hoverEdge = -1;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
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
    view.hoverEdge = -1;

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

export function loadBest() {
    return loadNumber('dotsboxes.best');
}

export function saveBest(best) {
    saveNumber('dotsboxes.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'place':
            playTone({ from: 520, to: 680, duration: 0.05, volume: 0.02 });
            break;
        case 'score':
            playTone({ from: 660, to: 990, duration: 0.11, volume: 0.034 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
            break;
        case 'win':
            playTone({ from: 660, to: 1180, duration: 0.32, volume: 0.048 });
            break;
        case 'lose':
            playTone({ from: 240, to: 80, duration: 0.35, volume: 0.045 });
            break;
        case 'tie':
            playTone({ from: 440, to: 440, duration: 0.16, volume: 0.03 });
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
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) requestAnimationFrame(loop);
        });
}

function resize() {
    if (!view.canvas) return;

    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);

    if (view.lastFrame) render(view.lastFrame);
}

function render(frame) {
    if (!view.ctx || !frame) return;
    view.lastFrame = frame;
    draw(frame);
}

function dot(col, row) {
    return {
        x: ORIGIN_X + col * SPACING,
        y: ORIGIN_Y + row * SPACING
    };
}

function edgePoints(id) {
    if (id < 20) {
        const row = Math.floor(id / 4);
        const col = id % 4;
        return [dot(col, row), dot(col + 1, row)];
    }

    const k = id - 20;
    const row = Math.floor(k / 5);
    const col = k % 5;
    return [dot(col, row), dot(col, row + 1)];
}

function draw(frame) {
    const ctx = view.ctx;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    ctx.fillStyle = '#03070f';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bg.addColorStop(0, '#081426');
    bg.addColorStop(1, '#03070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 顶部提示
    const statusText = frame.status === 'playing'
        ? (frame.turn === 0 ? '轮到你 · 点击两点之间画线' : '电脑思考中…')
        : (frame.status === 'over' ? '对局结束' : '');
    if (statusText) {
        ctx.fillStyle = frame.status === 'playing' && frame.turn === 1
            ? 'rgba(251, 113, 133, 0.9)'
            : 'rgba(125, 211, 252, 0.9)';
        ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(statusText, BOARD_W / 2, 17);
    }

    // 方格底色
    for (let box = 0; box < 16; box++) {
        const owner = frame.boxes ? frame.boxes[box] : -1;
        if (owner < 0) continue;
        const bx = box % 4;
        const by = Math.floor(box / 4);
        const x = ORIGIN_X + bx * SPACING;
        const y = ORIGIN_Y + by * SPACING;
        ctx.save();
        ctx.fillStyle = owner === 0 ? 'rgba(34, 211, 238, 0.15)' : 'rgba(251, 113, 133, 0.15)';
        ctx.strokeStyle = owner === 0 ? 'rgba(34, 211, 238, 0.35)' : 'rgba(251, 113, 133, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.rect(x + 5, y + 5, SPACING - 10, SPACING - 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    // 边
    for (let id = 0; id < EDGE_COUNT; id++) {
        const owner = frame.edges ? frame.edges[id] : -1;
        const [p1, p2] = edgePoints(id);
        const hover = view.hoverEdge === id && frame.status === 'playing' && frame.turn === 0 && owner === -1;

        ctx.save();
        if (owner === 0) {
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 5.5;
            ctx.shadowColor = 'rgba(34, 211, 238, 0.8)';
            ctx.shadowBlur = 12;
        } else if (owner === 1) {
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 5.5;
            ctx.shadowColor = 'rgba(251, 113, 133, 0.8)';
            ctx.shadowBlur = 12;
        } else {
            ctx.strokeStyle = hover ? 'rgba(125, 211, 252, 0.85)' : 'rgba(56, 189, 248, 0.15)';
            ctx.lineWidth = hover ? 4 : 2;
            if (hover) {
                ctx.shadowColor = 'rgba(56, 189, 248, 0.7)';
                ctx.shadowBlur = 10;
            }
        }

        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.restore();
    }

    // 点阵
    for (let row = 0; row < DOTS; row++) {
        for (let col = 0; col < DOTS; col++) {
            const p = dot(col, row);
            ctx.save();
            ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
            ctx.shadowBlur = 8;
            ctx.fillStyle = '#061426';
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, BOARD_W - 2, BOARD_H - 2);

    ctx.restore();
}

function boardPoint(event) {
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;
    return {
        x: ((event.clientX - rect.left) - ox) / scale,
        y: ((event.clientY - rect.top) - oy) / scale
    };
}

function distanceToSegment(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + dx * t;
    const cy = a.y + dy * t;
    return Math.hypot(px - cx, py - cy);
}

function findEdge(px, py, frame) {
    let bestId = -1;
    let bestDistance = 22;
    for (let id = 0; id < EDGE_COUNT; id++) {
        if (frame.edges && frame.edges[id] !== -1) continue;
        const [p1, p2] = edgePoints(id);
        const distance = distanceToSegment(px, py, p1, p2);
        if (distance < bestDistance) {
            bestDistance = distance;
            bestId = id;
        }
    }

    return bestId;
}

function onPointerMove(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame || frame.status !== 'playing' || frame.turn !== 0) {
        view.hoverEdge = -1;
        return;
    }

    const point = boardPoint(event);
    view.hoverEdge = findEdge(point.x, point.y, frame);
}

function onPointerLeave() {
    view.hoverEdge = -1;
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;

    event.preventDefault();
    if (frame.status !== 'playing' || frame.turn !== 0) {
        return;
    }

    const point = boardPoint(event);
    const edge = findEdge(point.x, point.y, frame);
    if (edge >= 0) {
        view.hoverEdge = -1;
        send(`edge:${edge}`);
    }
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

    if (event.key === 'Escape' || event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        send('restart');
        return;
    }

    const frame = view.lastFrame;
    if (frame && frame.status !== 'playing' && event.key === 'Enter') {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
