// 霓虹泡泡龙的渲染与输入层：网格、飞行与爆破判定都在 C# (BubbleGame)，
// 这里只绘制泡泡、瞄准虚线、发射器与火花，并把指针位置/点击交给 C#。

const LOGICAL_WIDTH = 384;
const LOGICAL_HEIGHT = 512;
const ROW_HEIGHT = 27.7128;
const DANGER_ROW = 14;

const COLORS = ['#fb7185', '#38bdf8', '#4ade80', '#fbbf24', '#c084fc', '#2dd4bf'];
const DARK_COLORS = ['#9f1239', '#0369a1', '#15803d', '#b45309', '#6b21a8', '#0f766e'];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastFrame: null,
    audio: null,
    disposed: true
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
    canvas.addEventListener('pointermove', onPointerMove);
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
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    try {
        const value = Number.parseInt(window.localStorage.getItem('bubble.best') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem('bubble.best', String(value));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function playSound(kind) {
    const context = ensureAudio();
    if (!context) {
        return;
    }

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.type = 'square';

    let from = 520;
    let to = 780;
    let duration = 0.06;
    let volume = 0.035;

    if (kind === 'pop') {
        from = 660;
        to = 990;
        duration = 0.1;
        volume = 0.05;
        oscillator.type = 'triangle';
    } else if (kind === 'clear') {
        from = 560;
        to = 1400;
        duration = 0.35;
        volume = 0.07;
        oscillator.type = 'triangle';
    } else if (kind === 'shoot') {
        from = 380;
        to = 620;
        duration = 0.07;
        volume = 0.03;
        oscillator.type = 'sine';
    }

    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, to), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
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
    view.cssWidth = Math.max(1, Math.round(rect.width));
    view.cssHeight = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.cssWidth * view.dpr);
    view.canvas.height = Math.round(view.cssHeight * view.dpr);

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

    const background = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    background.addColorStop(0, '#0a1526');
    background.addColorStop(1, '#05080f');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_WIDTH; x += 32) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, LOGICAL_HEIGHT);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 113, 133, 0.22)';
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(0, 16 + DANGER_ROW * ROW_HEIGHT);
    ctx.lineTo(LOGICAL_WIDTH, 16 + DANGER_ROW * ROW_HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    drawAimGuide(ctx, frame);
    drawBubbles(ctx, frame.bubbles, frame.radius);
    drawProjectile(ctx, frame.projectile);

    if (frame.status === 'running' || frame.status === 'paused') {
        drawShooter(ctx, frame);
    }

    drawSparks(ctx, frame.sparks);
}

function drawBubbles(ctx, bubbles, radius) {
    for (let i = 0; i < bubbles.length; i += 3) {
        drawBubble(ctx, bubbles[i], bubbles[i + 1], bubbles[i + 2], radius);
    }
}

function drawBubble(ctx, x, y, colorIndex, radius) {
    const color = COLORS[colorIndex] ?? COLORS[0];
    const dark = DARK_COLORS[colorIndex] ?? DARK_COLORS[0];

    const gradient = ctx.createRadialGradient(
        x - radius * 0.35, y - radius * 0.4, radius * 0.2,
        x, y, radius
    );
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.35, color);
    gradient.addColorStop(1, dark);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(x - radius * 0.35, y - radius * 0.4, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
}

function drawProjectile(ctx, projectile) {
    if (!projectile) {
        return;
    }

    drawBubble(ctx, projectile.x, projectile.y, projectile.color, 16);
}

function drawShooter(ctx, frame) {
    const x = frame.shooterX;
    const y = frame.shooterY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(frame.aim + Math.PI / 2);
    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.5)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, -11, -26, 22, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawBubble(ctx, x, y, frame.currentColor, 16);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = '600 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('下一发', x + 54, y + 4);
    drawBubble(ctx, x + 54, y + 26, frame.nextColor, 12);
}

function drawAimGuide(ctx, frame) {
    if (frame.status !== 'running' && frame.status !== 'paused') {
        return;
    }

    let x = frame.shooterX;
    let y = frame.shooterY;
    const dx = Math.cos(frame.aim);
    const dy = Math.sin(frame.aim);
    let remaining = 620;
    let bounces = 0;

    ctx.strokeStyle = 'rgba(186, 250, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(x, y);

    while (remaining > 0 && bounces <= 2 && y > 10) {
        const step = Math.min(remaining, 26);
        x += dx * step;
        y += dy * step;
        remaining -= step;

        if (x < 16 || x > LOGICAL_WIDTH - 16) {
            ctx.lineTo(x, y);
            break;
        }

        if (y < 16) {
            y = 16;
            ctx.lineTo(x, y);
            break;
        }

        ctx.lineTo(x, y);
    }

    ctx.stroke();
    ctx.setLineDash([]);
}

function drawSparks(ctx, sparks) {
    for (let i = 0; i < sparks.length; i += 4) {
        const x = sparks[i];
        const y = sparks[i + 1];
        const color = sparks[i + 2];
        const life = sparks[i + 3];
        ctx.globalAlpha = Math.max(0, Math.min(1, life * 2));
        ctx.fillStyle = COLORS[color] ?? COLORS[0];
        ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    ctx.globalAlpha = 1;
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

function toWorld(event) {
    const rect = view.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
        return null;
    }

    return {
        x: (event.clientX - rect.left) / rect.width * LOGICAL_WIDTH,
        y: (event.clientY - rect.top) / rect.height * LOGICAL_HEIGHT
    };
}

function onPointerMove(event) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    const point = toWorld(event);
    if (!point) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnAim', point.x, point.y).catch(() => {});
}

function onPointerDown(event) {
    event.preventDefault();
    const point = toWorld(event);
    if (point && view.dotNet) {
        view.dotNet.invokeMethodAsync('OnAim', point.x, point.y).catch(() => {});
    }

    if (view.dotNet) {
        view.dotNet.invokeMethodAsync('OnShoot').catch(() => {});
    }
}

function onContextMenu(event) {
    event.preventDefault();
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || tagName === 'BUTTON') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowLeft' || lower === 'a') {
        event.preventDefault();
        send('aimleft');
    } else if (key === 'ArrowRight' || lower === 'd') {
        event.preventDefault();
        send('aimright');
    } else if (key === ' ') {
        event.preventDefault();
        send('shoot');
    } else if (lower === 'p' || key === 'Escape') {
        event.preventDefault();
        send('pause');
    } else if (key === 'Enter' || lower === 'r') {
        event.preventDefault();
        send('start');
    }
}

function onVisibilityChange() {
    if (document.hidden) {
        send('auto-pause');
    }
}

function ensureAudio() {
    if (!view.audio) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) {
            return null;
        }

        try {
            view.audio = new AudioCtor();
        } catch {
            return null;
        }
    }

    if (view.audio.state === 'suspended') {
        view.audio.resume().catch(() => {});
    }

    return view.audio;
}
