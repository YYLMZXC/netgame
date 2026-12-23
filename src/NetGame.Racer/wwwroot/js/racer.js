// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹赛车躲避的渲染与输入层：变道、碰撞与计速都在 C# (RacerGame)，
// 这里只负责画公路、车辆与速度线，并把按键/滑动/点半屏转成方向指令。

const BEST_KEY = 'racer.best';
const OBSTACLE_COLORS = ['#fb7185', '#fbbf24', '#c084fc'];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    pointer: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.pointer = null;

    window.addEventListener('keydown', onKeyDown);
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

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    try {
        return Number(window.localStorage.getItem(BEST_KEY)) || 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem(BEST_KEY, String(Number(value) || 0));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function playSound(kind) {
    if (kind === 'steer') {
        playTone({ from: 480, to: 560, duration: 0.04, volume: 0.015 });
    } else if (kind === 'crash') {
        playTone({ from: 300, to: 80, duration: 0.26, volume: 0.05 });
    } else {
        playTone({ from: 420, to: 680, duration: 0.14, volume: 0.035 });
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

function roadBounds() {
    const width = view.canvas.width;
    const roadWidth = width * 0.84;
    return {
        left: (width - roadWidth) / 2,
        right: (width + roadWidth) / 2,
        width: roadWidth
    };
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.canvas.width;
    const height = view.canvas.height;
    const road = roadBounds();
    const laneWidth = road.width / frame.lanes;
    const laneX = (x) => road.left + (x / frame.lanes) * road.width;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0b1a2e');
    bg.addColorStop(1, '#050b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 路边霓虹剪影
    ctx.save();
    ctx.fillStyle = 'rgba(14, 34, 56, 0.85)';
    for (let i = 0; i < 7; i++) {
        const w = width * (0.06 + (i % 3) * 0.03);
        const h = height * (0.05 + (i % 4) * 0.02);
        const x = (i % 2 === 0) ? i * width * 0.05 : width - w - i * width * 0.04;
        ctx.fillRect(x, height * 0.02, w, h);
    }
    ctx.restore();

    // 路面
    const roadGradient = ctx.createLinearGradient(road.left, 0, road.right, 0);
    roadGradient.addColorStop(0, '#0a1420');
    roadGradient.addColorStop(0.5, '#101f33');
    roadGradient.addColorStop(1, '#0a1420');
    ctx.fillStyle = roadGradient;
    ctx.fillRect(road.left, 0, road.width, height);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = Math.max(2, width * 0.006);
    ctx.beginPath();
    ctx.moveTo(road.left, 0);
    ctx.lineTo(road.left, height);
    ctx.moveTo(road.right, 0);
    ctx.lineTo(road.right, height);
    ctx.stroke();

    // 车道虚线
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
    ctx.lineWidth = Math.max(2, width * 0.005);
    ctx.setLineDash([height * 0.05, height * 0.045]);
    ctx.lineDashOffset = -frame.scroll * height * 0.095;
    for (let lane = 1; lane < frame.lanes; lane++) {
        const x = road.left + lane * laneWidth;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    ctx.restore();

    // 速度线
    const speedRatio = Math.min(1, Math.max(0, (frame.speed - 0.55) / 0.6));
    ctx.save();
    ctx.strokeStyle = `rgba(125, 211, 252, ${0.08 + speedRatio * 0.18})`;
    ctx.lineWidth = Math.max(1, width * 0.003);
    for (let i = 0; i < 14; i++) {
        const x = road.left + ((i * 137) % Math.floor(road.width));
        const y = ((i * 211 + (frame.time || 0) * (0.25 + speedRatio * 0.6)) % height);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + height * (0.04 + speedRatio * 0.09));
        ctx.stroke();
    }
    ctx.restore();

    for (const obstacle of frame.obstacles) {
        drawCar(ctx, laneX(obstacle.x), obstacle.y * height, laneWidth, height, OBSTACLE_COLORS[obstacle.c % 3], false);
    }

    if (frame.status !== 'crashed') {
        drawCar(ctx, laneX(frame.playerX), 0.82 * height, laneWidth, height, '#38bdf8', true);
    }

    if (frame.status === 'crashed') {
        ctx.save();
        ctx.fillStyle = 'rgba(248, 113, 113, 0.16)';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    }
}

function drawCar(ctx, cx, cy, laneWidth, height, color, isPlayer) {
    const bodyWidth = laneWidth * 0.58;
    const bodyHeight = height * 0.105;
    const x = cx - bodyWidth / 2;
    const y = cy - bodyHeight / 2;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = bodyWidth * 0.4;

    const gradient = ctx.createLinearGradient(x, y, x, y + bodyHeight);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, isPlayer ? '#0369a1' : 'rgba(30, 20, 30, 0.9)');
    ctx.fillStyle = gradient;
    roundRect(ctx, x, y, bodyWidth, bodyHeight, bodyWidth * 0.24);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = Math.max(1, bodyWidth * 0.04);
    roundRect(ctx, x, y, bodyWidth, bodyHeight, bodyWidth * 0.24);
    ctx.stroke();

    // 车窗
    const glassHeight = bodyHeight * 0.34;
    ctx.fillStyle = 'rgba(8, 20, 32, 0.75)';
    roundRect(ctx, x + bodyWidth * 0.16, y + bodyHeight * (isPlayer ? 0.16 : 0.46), bodyWidth * 0.68, glassHeight, bodyWidth * 0.12);
    ctx.fill();

    // 尾灯 / 前灯
    ctx.fillStyle = isPlayer ? 'rgba(224, 242, 254, 0.95)' : 'rgba(248, 113, 113, 0.9)';
    const lightY = isPlayer ? y + bodyHeight * 0.92 : y + bodyHeight * 0.06;
    ctx.fillRect(x + bodyWidth * 0.14, lightY, bodyWidth * 0.16, bodyHeight * 0.06);
    ctx.fillRect(x + bodyWidth * 0.7, lightY, bodyWidth * 0.16, bodyHeight * 0.06);

    ctx.restore();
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

function onPointerDown(event) {
    view.pointer = { x: event.clientX, y: event.clientY };
}

function onPointerUp(event) {
    const start = view.pointer;
    view.pointer = null;
    if (!start || !view.canvas) {
        return;
    }

    const dx = event.clientX - start.x;
    if (Math.abs(dx) > 24) {
        send(dx < 0 ? 'left' : 'right');
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    send(event.clientX - rect.left < rect.width / 2 ? 'left' : 'right');
}

function onPointerCancel() {
    view.pointer = null;
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key === 'ArrowLeft' || key === 'a') {
        event.preventDefault();
        send('left');
        return;
    }

    if (key === 'ArrowRight' || key === 'd') {
        event.preventDefault();
        send('right');
        return;
    }

    if (key === 'r') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (key === ' ' || key === 'Enter') {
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
