// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹堆叠塔的渲染与输入层：移动、裁切、完美判定与纪录都在 C# (StackGame)，
// 这里只负责世界坐标到屏幕的换算、镜头跟随、方块绘制与点击/空格落下。

const WORLD_WIDTH = 100;
const BLOCK_HEIGHT = 9;

const PALETTE = ['#38bdf8', '#5eead4', '#c084fc', '#fb7185', '#fbbf24', '#4ade80'];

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
    camY: 0,
    camReady: false,
    lastTime: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.camReady = false;
    view.camY = 0;
    view.lastTime = 0;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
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
    return loadNumber('stack.best');
}

export function saveBest(height) {
    saveNumber('stack.best', height);
}

export function playSound(kind) {
    switch (kind) {
        case 'place':
            playTone({ from: 460, to: 320, duration: 0.08, volume: 0.03 });
            break;
        case 'perfect':
            playTone({ from: 660, to: 980, duration: 0.14, volume: 0.04 });
            break;
        case 'fail':
            playTone({ from: 300, to: 120, duration: 0.3, volume: 0.045 });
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
    draw(frame);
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
    const now = performance.now();
    const dt = view.lastTime > 0 ? Math.min(0.05, (now - view.lastTime) / 1000) : 0.016;
    view.lastTime = now;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#071624');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const pad = width * 0.06;
    const scale = (width - pad * 2) / WORLD_WIDTH;
    const visibleWorld = height / scale;
    const topWorld = (frame.score + 1) * BLOCK_HEIGHT;
    const targetCam = Math.max(0, topWorld - visibleWorld * 0.42);

    if (!view.camReady) {
        view.camY = frame.status === 'ready' ? 0 : targetCam;
        view.camReady = true;
    } else {
        view.camY += (targetCam - view.camY) * Math.min(1, dt * 6);
    }

    const camY = view.camY;
    const toY = (worldY) => height - (worldY - camY) * scale;
    const toX = (worldX) => pad + worldX * scale;

    drawBackdrop(ctx, width, height, scale, camY);

    const blocks = frame.blocks || [];
    for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        const y = toY((i + 1) * BLOCK_HEIGHT);
        const color = PALETTE[i % PALETTE.length];
        drawBlock(ctx, toX(block.x), y, block.w * scale, BLOCK_HEIGHT * scale, color, i === blocks.length - 1);
    }

    if (frame.status === 'running') {
        const y = toY((frame.score + 2) * BLOCK_HEIGHT);
        drawBlock(ctx, toX(frame.moving.x), y, frame.moving.w * scale, BLOCK_HEIGHT * scale, PALETTE[frame.blocks.length % PALETTE.length], true);
        drawGuides(ctx, toX(frame.moving.x), y, frame.moving.w * scale, BLOCK_HEIGHT * scale);
    }

    if (frame.flash > 0.01) {
        drawPerfect(ctx, frame, toX, toY, scale);
    }

    drawEdges(ctx, width, height);
}

function drawBackdrop(ctx, width, height, scale, camY) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;

    const step = 18 * scale;
    const offset = (camY * scale) % step;
    for (let y = height - offset; y > -step; y -= step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    for (let x = width * 0.5 % step; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }

    ctx.restore();
}

function drawBlock(ctx, x, y, w, h, color, active) {
    if (w <= 0.5 || h <= 0.5) {
        return;
    }

    ctx.save();
    if (active) {
        ctx.shadowColor = color;
        ctx.shadowBlur = Math.min(26, w * 0.35 + 10);
    }

    roundRect(ctx, x, y, w, h, Math.min(7, h * 0.28));
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, 'rgba(4, 12, 20, 0.92)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = active ? 'rgba(255, 255, 255, 0.85)' : 'rgba(226, 246, 255, 0.35)';
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();

    // 顶部高光
    ctx.save();
    roundRect(ctx, x, y, w, h, Math.min(7, h * 0.28));
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(x, y, w, Math.max(1.4, h * 0.08));
    ctx.restore();

    ctx.restore();
}

function drawGuides(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 246, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + h + 8);
    ctx.moveTo(x + w, y + h);
    ctx.lineTo(x + w, y + h + 8);
    ctx.stroke();
    ctx.restore();
}

function drawPerfect(ctx, frame, toX, toY, scale) {
    const flash = Math.min(1, frame.flash);
    const blocks = frame.blocks;
    if (blocks.length === 0) {
        return;
    }

    const top = blocks[blocks.length - 1];
    const cx = toX(top.x + top.w / 2);
    const cy = toY(blocks.length * BLOCK_HEIGHT);
    const radius = (1 - flash) * 46 + 6;

    ctx.save();
    ctx.globalAlpha = flash;
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
    for (let i = 0; i < 8; i++) {
        const angle = (Math.PI / 4) * i;
        const inner = radius + 4;
        const outer = radius + 12 + (1 - flash) * 14;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
        ctx.stroke();
    }

    if (frame.combo > 1) {
        ctx.globalAlpha = flash;
        ctx.fillStyle = '#fde68a';
        ctx.font = `700 ${Math.max(12, Math.round(scale * 3.6))}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
        ctx.shadowBlur = 14;
        ctx.fillText(`完美 ×${frame.combo}`, cx, cy - radius - 8);
    }

    ctx.restore();
}

function drawEdges(ctx, width, height) {
    const edge = ctx.createLinearGradient(0, 0, 0, height);
    edge.addColorStop(0, 'rgba(2, 6, 13, 0.55)');
    edge.addColorStop(0.22, 'rgba(2, 6, 13, 0)');
    edge.addColorStop(0.78, 'rgba(2, 6, 13, 0)');
    edge.addColorStop(1, 'rgba(2, 6, 13, 0.6)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
}

function onPointerDown() {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status === 'ready') {
        send('start');
    } else if (frame.status === 'running') {
        send('drop');
    }

    window.focus();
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

    if (key === ' ' || key === 'Enter' || lower === 'j') {
        event.preventDefault();
        send('drop');
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
