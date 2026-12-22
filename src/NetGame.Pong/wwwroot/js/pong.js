// 存档读写与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹乒乓的渲染与输入层：碰撞、计分与电脑挡板都在 C# (PongGame)，
// 这里负责球场绘制、鼠标瞄准与键盘上下键的采集。

const LOGICAL_WIDTH = 480;
const LOGICAL_HEIGHT = 300;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    lastFrame: null,
    disposed: true,
    trail: [],
    lastAim: 0,
    aiming: false,
    pendingAim: null,
    aimTimer: 0
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.trail = [];

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerleave', onPointerLeave);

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

    if (view.aimTimer) {
        clearTimeout(view.aimTimer);
        view.aimTimer = 0;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerleave', onPointerLeave);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBestRally() {
    return loadNumber('pong.bestRally');
}

export function saveBestRally(value) {
    saveNumber('pong.bestRally', value);
}

export function playSound(kind) {
    switch (kind) {
        case 'serve':
            playTone({ from: 520, to: 700, duration: 0.08, volume: 0.03 });
            break;
        case 'win':
            playTone({ from: 620, to: 980, duration: 0.22, volume: 0.05 });
            break;
        case 'lose':
            playTone({ from: 380, to: 140, duration: 0.26, volume: 0.05 });
            break;
        default:
            playTone({ from: 620, to: 300, duration: 0.06, volume: 0.025 });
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
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(cssWidth * view.dpr);
    view.canvas.height = Math.round(cssHeight * view.dpr);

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

    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const bg = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    bg.addColorStop(0, '#061019');
    bg.addColorStop(1, '#04070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    drawGrid(ctx);
    drawScore(ctx, frame);
    drawCenterLine(ctx);
    drawPaddle(ctx, frame.inset, frame.playerY, frame.paddleWidth, frame.paddleHeight, '#5eead4');
    drawPaddle(ctx, LOGICAL_WIDTH - frame.inset - frame.paddleWidth, frame.aiY, frame.paddleWidth, frame.paddleHeight, '#fb7185');
    drawBall(ctx, frame);
}

function drawGrid(ctx) {
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 40; x < LOGICAL_WIDTH; x += 40) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
    }

    for (let y = 40; y < LOGICAL_HEIGHT; y += 40) {
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_WIDTH, y);
    }

    ctx.stroke();
}

function drawCenterLine(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(LOGICAL_WIDTH / 2, 0);
    ctx.lineTo(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT);
    ctx.stroke();
    ctx.restore();
}

function drawScore(ctx, frame) {
    ctx.save();
    ctx.font = 'bold 78px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(94, 234, 212, 0.16)';
    ctx.fillText(String(frame.playerScore), LOGICAL_WIDTH / 2 - 90, LOGICAL_HEIGHT / 2);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.16)';
    ctx.fillText(String(frame.aiScore), LOGICAL_WIDTH / 2 + 90, LOGICAL_HEIGHT / 2);

    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(148, 180, 200, 0.5)';
    ctx.fillText(`回合 ${frame.rally} 拍`, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT - 16);
    ctx.restore();
}

function drawPaddle(ctx, x, centerY, width, height, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    roundRect(ctx, x, centerY - height / 2, width, height, 4.5);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    roundRect(ctx, x + 2, centerY - height / 2 + 6, 2, height - 12, 1);
    ctx.fill();
}

function drawBall(ctx, frame) {
    const x = frame.ballX;
    const y = frame.ballY;
    const radius = frame.ballRadius;

    view.trail.push({ x, y });
    if (view.trail.length > 9) {
        view.trail.shift();
    }

    for (let i = 0; i < view.trail.length; i++) {
        const point = view.trail[i];
        const alpha = ((i + 1) / view.trail.length) * 0.24;
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * (0.4 + (i / view.trail.length) * 0.6), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.save();
    ctx.shadowColor = '#f8fafc';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (frame.status === 'running' && frame.serve > 0) {
        ctx.strokeStyle = `rgba(94, 234, 212, ${0.25 + 0.45 * Math.abs(Math.sin(frame.time / 160))})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius + 8 + Math.sin(frame.time / 160) * 2, 0, Math.PI * 2);
        ctx.stroke();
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

function toLogicalY(event) {
    const rect = view.canvas.getBoundingClientRect();
    const ratio = (event.clientY - rect.top) / Math.max(1, rect.height);
    return Math.max(0, Math.min(1, ratio)) * LOGICAL_HEIGHT;
}

function onPointerMove(event) {
    if (view.disposed || !view.canvas) {
        return;
    }

    const y = toLogicalY(event);
    const now = performance.now();

    if (now - view.lastAim >= 24) {
        view.lastAim = now;
        send(`aim:${y.toFixed(1)}`);
        return;
    }

    // 高频事件合并成一次发送，避免每帧多次跨语言调用。
    view.pendingAim = y;
    if (!view.aimTimer) {
        view.aimTimer = setTimeout(() => {
            view.aimTimer = 0;
            if (view.pendingAim !== null && !view.disposed) {
                view.lastAim = performance.now();
                send(`aim:${view.pendingAim.toFixed(1)}`);
                view.pendingAim = null;
            }
        }, 24);
    }
}

function onPointerDown(event) {
    if (event.pointerType === 'touch') {
        event.preventDefault();
        send(`aim:${toLogicalY(event).toFixed(1)}`);
    }

    window.focus();
}

function onPointerLeave() {
    view.aiming = false;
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
    } else if (lower === 'p' || key === 'Escape') {
        event.preventDefault();
        send('pause');
    } else if (key === 'Enter' || lower === 'r') {
        event.preventDefault();
        send('start');
    } else if (key === ' ' && !event.repeat) {
        event.preventDefault();
        send('serve');
    }
}

function onKeyUp(event) {
    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowUp' || lower === 'w' || key === 'ArrowDown' || lower === 's') {
        send('stop');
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
