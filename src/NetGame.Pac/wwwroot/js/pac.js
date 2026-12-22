// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹吃豆人的渲染与输入层：迷宫推进、幽灵 AI、吃豆与掉命都在 C# (PacGame)，
// 这里只负责迷宫/豆子/幽灵的绘制以及方向键、滑动的采集。

const LOGICAL_WIDTH = 19;
const LOGICAL_HEIGHT = 15;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    walls: new Set(),
    powers: new Set(),
    pellets: new Set(),
    pointer: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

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
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
    }

    view.canvas = null;
    view.ctx = null;
}

export function setMaze(walls, powers) {
    view.walls = new Set(walls ?? []);
    view.powers = new Set(powers ?? []);
}

export function setPellets(pellets) {
    view.pellets = new Set(pellets ?? []);
}

export function loadBest() {
    return loadNumber('pac.best');
}

export function saveBest(value) {
    saveNumber('pac.best', value);
}

export function playSound(kind) {
    switch (kind) {
        case 'eat':
            playTone({ from: 720, to: 560, duration: 0.05, volume: 0.02, type: 'square' });
            break;
        case 'ghost':
            playTone({ from: 400, to: 900, duration: 0.12, volume: 0.04 });
            break;
        case 'hit':
            playTone({ from: 300, to: 90, duration: 0.28, volume: 0.05 });
            break;
        case 'clear':
            playTone({ from: 620, to: 1000, duration: 0.22, volume: 0.045 });
            break;
        case 'over':
            playTone({ from: 260, to: 70, duration: 0.4, volume: 0.05 });
            break;
        default:
            playTone({ from: 520, to: 420, duration: 0.05, volume: 0.02 });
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
    const cssWidth = Math.max(1, Math.round(rect.width));
    const cssHeight = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(cssWidth * dpr);
    view.canvas.height = Math.round(cssHeight * dpr);

    if (view.lastFrame) {
        render(view.lastFrame);
    }
}

function render(frame) {
    if (!view.ctx || !frame) {
        return;
    }

    view.lastFrame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    const scaleX = view.canvas.width / LOGICAL_WIDTH;
    const scaleY = view.canvas.height / LOGICAL_HEIGHT;
    const now = frame.time || 0;

    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const bg = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    bg.addColorStop(0, '#050b18');
    bg.addColorStop(1, '#03060e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    drawWalls(ctx);
    drawPellets(ctx, now);
    drawGhosts(ctx, frame, now);
    drawPlayer(ctx, frame, now);
}

function drawWalls(ctx) {
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
    ctx.shadowBlur = 6;

    for (const index of view.walls) {
        const x = index % LOGICAL_WIDTH;
        const y = Math.floor(index / LOGICAL_WIDTH);

        ctx.fillStyle = 'rgba(14, 60, 110, 0.85)';
        roundRect(ctx, x + 0.06, y + 0.06, 0.88, 0.88, 0.16);
        ctx.fill();
    }

    ctx.restore();

    ctx.strokeStyle = 'rgba(96, 165, 250, 0.45)';
    ctx.lineWidth = 0.05;
    for (const index of view.walls) {
        const x = index % LOGICAL_WIDTH;
        const y = Math.floor(index / LOGICAL_WIDTH);
        roundRect(ctx, x + 0.12, y + 0.12, 0.76, 0.76, 0.12);
        ctx.stroke();
    }
}

function drawPellets(ctx, now) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 220);

    for (const index of view.pellets) {
        const x = index % LOGICAL_WIDTH + 0.5;
        const y = Math.floor(index / LOGICAL_WIDTH) + 0.5;

        if (view.powers.has(index)) {
            ctx.save();
            ctx.shadowColor = '#fde68a';
            ctx.shadowBlur = 14;
            ctx.fillStyle = `rgba(253, 230, 138, ${0.65 + pulse * 0.35})`;
            ctx.beginPath();
            ctx.arc(x, y, 0.16 + pulse * 0.04, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            ctx.fillStyle = 'rgba(253, 230, 138, 0.85)';
            ctx.beginPath();
            ctx.arc(x, y, 0.075, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function drawPlayer(ctx, frame, now) {
    const x = frame.player.x + 0.5;
    const y = frame.player.y + 0.5;
    const radius = 0.36;

    const angles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
    const angle = angles[frame.player.dir] ?? 0;
    const moving = frame.player.dir !== 'none';
    const mouth = moving
        ? 0.06 + 0.24 * Math.abs(Math.sin(now / 110))
        : 0.22;

    ctx.save();
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, radius, angle + mouth, angle - mouth);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(x - 0.06, y - 0.16, 0.04, 0, Math.PI * 2);
    ctx.fill();
}

function drawGhosts(ctx, frame, now) {
    for (const ghost of frame.ghosts) {
        if (ghost.hidden) {
            continue;
        }

        const x = ghost.x + 0.5;
        const y = ghost.y + 0.5;
        const radius = 0.33;

        let body = ghostColor(ghost.kind);
        if (ghost.fright) {
            const flashing = ghost.timer < 2 && Math.floor(now / 160) % 2 === 0;
            body = flashing ? '#e2f0f7' : '#2563eb';
        }

        ctx.save();
        ctx.shadowColor = body;
        ctx.shadowBlur = 12;
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.arc(x, y - 0.02, radius, Math.PI, 0);
        ctx.lineTo(x + radius, y + radius * 0.72);
        ctx.lineTo(x + radius * 0.5, y + radius);
        ctx.lineTo(x, y + radius * 0.72);
        ctx.lineTo(x - radius * 0.5, y + radius);
        ctx.lineTo(x - radius, y + radius * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (ghost.fright) {
            ctx.fillStyle = '#0b1220';
            ctx.beginPath();
            ctx.arc(x - 0.11, y - 0.04, 0.05, 0, Math.PI * 2);
            ctx.arc(x + 0.11, y - 0.04, 0.05, 0, Math.PI * 2);
            ctx.fill();
            continue;
        }

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(x - 0.12, y - 0.06, 0.1, 0.12, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 0.12, y - 0.06, 0.1, 0.12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0b1220';
        ctx.beginPath();
        ctx.arc(x - 0.09, y - 0.05, 0.05, 0, Math.PI * 2);
        ctx.arc(x + 0.15, y - 0.05, 0.05, 0, Math.PI * 2);
        ctx.fill();
    }
}

function ghostColor(kind) {
    switch (kind) {
        case 0:
            return '#fb7185';
        case 1:
            return '#f472b6';
        case 2:
            return '#38bdf8';
        default:
            return '#fb923c';
    }
}

function roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowUp' || lower === 'w') {
        event.preventDefault();
        send('up');
    } else if (key === 'ArrowDown' || lower === 's') {
        event.preventDefault();
        send('down');
    } else if (key === 'ArrowLeft' || lower === 'a') {
        event.preventDefault();
        send('left');
    } else if (key === 'ArrowRight' || lower === 'd') {
        event.preventDefault();
        send('right');
    } else if (lower === 'p' || key === 'Escape') {
        event.preventDefault();
        send('pause');
    } else if (key === 'Enter' || lower === 'r') {
        event.preventDefault();
        send('start');
    }
}

function onPointerDown(event) {
    view.pointer = { x: event.clientX, y: event.clientY };
}

function onPointerCancel() {
    view.pointer = null;
}

function onPointerUp(event) {
    const start = view.pointer;
    view.pointer = null;
    if (!start) {
        return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 16) {
        return;
    }

    if (absX > absY) {
        send(dx > 0 ? 'right' : 'left');
    } else {
        send(dy > 0 ? 'down' : 'up');
    }
}

function onVisibilityChange() {
    if (document.hidden) {
        send('auto-pause');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
