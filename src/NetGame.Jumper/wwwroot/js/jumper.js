// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹跳跃者的渲染与输入层：重力、弹跳、踏板生成与镜头都在 C# (JumperGame)，
// 这里负责星空背景、踏板、主角绘制以及左右输入的采集。

const LOGICAL_WIDTH = 320;
const LOGICAL_HEIGHT = 480;
const STARS = [];

for (let i = 0; i < 46; i++) {
    STARS.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        r: 0.6 + Math.random() * 1.6,
        speed: 0.2 + Math.random() * 0.7
    });
}

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    pointerId: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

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
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('jumper.best');
}

export function saveBest(value) {
    saveNumber('jumper.best', value);
}

export function playSound(kind) {
    if (kind === 'jump') {
        playTone({ from: 520, to: 760, duration: 0.06, volume: 0.025 });
    } else if (kind === 'over') {
        playTone({ from: 320, to: 90, duration: 0.32, volume: 0.05 });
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

    const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    bg.addColorStop(0, '#060b1c');
    bg.addColorStop(0.6, '#081426');
    bg.addColorStop(1, '#040812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    drawStars(ctx, frame, now);

    ctx.save();
    ctx.translate(0, -frame.cameraY);

    for (const platform of frame.platforms) {
        drawPlatform(ctx, platform);
    }

    drawPlayer(ctx, frame, now);
    ctx.restore();

    drawHeightMarks(ctx, frame);
}

function drawStars(ctx, frame, now) {
    for (const star of STARS) {
        const drift = ((star.y - (frame.cameraY * star.speed)) % LOGICAL_HEIGHT + LOGICAL_HEIGHT) % LOGICAL_HEIGHT;
        const twinkle = 0.35 + 0.35 * Math.sin(now / 420 + star.x);
        ctx.fillStyle = `rgba(148, 197, 231, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(star.x, drift, star.r, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawPlatform(ctx, platform) {
    const colors = ['#5eead4', '#38bdf8', '#fb923c'];
    const color = colors[platform.kind] ?? colors[0];

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = platform.kind === 2 ? 'rgba(154, 52, 18, 0.9)' : 'rgba(9, 46, 56, 0.95)';
    roundRect(ctx, platform.x, platform.y, platform.w, 12, 6);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = color;
    roundRect(ctx, platform.x, platform.y, platform.w, 5, 2.5);
    ctx.fill();

    if (platform.kind === 2) {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(platform.x + platform.w * 0.32, platform.y + 6);
        ctx.lineTo(platform.x + platform.w * 0.4, platform.y + 11);
        ctx.moveTo(platform.x + platform.w * 0.62, platform.y + 6);
        ctx.lineTo(platform.x + platform.w * 0.54, platform.y + 11);
        ctx.stroke();
    }
}

function drawPlayer(ctx, frame, now) {
    const player = frame.player;
    const size = player.size;
    const x = player.x + size / 2;
    const y = player.y + size / 2;
    const squash = Math.max(-0.18, Math.min(0.18, player.vy / 2600));

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + squash, 1 - squash);

    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fbbf24';
    roundRect(ctx, -size / 2, -size / 2, size, size, 10);
    ctx.fill();
    ctx.restore();

    // 眼睛跟着左右输入轻微偏移
    const look = Math.max(-1, Math.min(1, player.vx / 330)) * 3;
    ctx.fillStyle = '#08131f';
    ctx.beginPath();
    ctx.arc(x - 6 + look, y - 3, 3.4, 0, Math.PI * 2);
    ctx.arc(x + 6 + look, y - 3, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#08131f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + 3, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    if (frame.status === 'over') {
        return;
    }

    ctx.strokeStyle = `rgba(94, 234, 212, ${0.25 + 0.2 * Math.sin(now / 200)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.8, 0, Math.PI * 2);
    ctx.stroke();
}

function drawHeightMarks(ctx, frame) {
    ctx.save();
    ctx.fillStyle = 'rgba(148, 180, 200, 0.45)';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${frame.score} m`, 10, 20);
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

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowLeft' || lower === 'a') {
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

function onKeyUp(event) {
    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowLeft' || lower === 'a' || key === 'ArrowRight' || lower === 'd') {
        send('stop');
    }
}

function pointerDirection(event) {
    const rect = view.canvas.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / Math.max(1, rect.width);
    return ratio < 0.5 ? 'left' : 'right';
}

function onPointerDown(event) {
    event.preventDefault();
    view.pointerId = event.pointerId;
    send(pointerDirection(event));
}

function onPointerMove(event) {
    if (view.pointerId === null || event.pointerId !== view.pointerId) {
        return;
    }

    send(pointerDirection(event));
}

function onPointerUp(event) {
    if (view.pointerId !== null && event.pointerId !== view.pointerId) {
        return;
    }

    view.pointerId = null;
    send('stop');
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
