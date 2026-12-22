// 霓虹切水果的渲染与输入层：水果物理与判定都在 C# (SlicerGame)，
// 这里只负责绘制、收集挥砍轨迹、把每一小段轨迹交给 C# 做线段相交。

const LOGICAL_WIDTH = 480;
const LOGICAL_HEIGHT = 360;

const FRUIT_COLORS = {
    0: { rind: '#16a34a', flesh: '#fb7185', seed: '#450a0a' },
    1: { rind: '#ea580c', flesh: '#fdba74', seed: '#7c2d12' },
    2: { rind: '#dc2626', flesh: '#fca5a5', seed: '#450a0a' },
    3: { rind: '#ca8a04', flesh: '#fef08a', seed: '#78350f' }
};

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastFrame: null,
    dragging: false,
    lastPoint: null,
    trail: [],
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
    view.trail = [];

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);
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
    view.dragging = false;
    view.lastPoint = null;
    view.trail = [];

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerUp);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    try {
        const value = Number.parseInt(window.localStorage.getItem('slicer.best') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem('slicer.best', String(value));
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
    oscillator.type = 'triangle';

    let from = 720;
    let to = 340;
    let duration = 0.07;
    let volume = 0.035;

    if (kind === 'slice') {
        from = 900;
        to = 260;
        duration = 0.09;
        volume = 0.045;
        oscillator.type = 'sawtooth';
    } else if (kind === 'bomb') {
        from = 180;
        to = 40;
        duration = 0.55;
        volume = 0.1;
        oscillator.type = 'sawtooth';
    } else if (kind === 'miss') {
        from = 320;
        to = 140;
        duration = 0.18;
        volume = 0.05;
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

    const background = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.42, 20,
        LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.5, LOGICAL_WIDTH * 0.75
    );
    background.addColorStop(0, '#0d1b2e');
    background.addColorStop(1, '#05080f');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_WIDTH; x += 40) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, LOGICAL_HEIGHT);
    }
    for (let y = 0; y <= LOGICAL_HEIGHT; y += 40) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(LOGICAL_WIDTH, y + 0.5);
    }
    ctx.stroke();

    const now = frame.time || 0;
    drawHalves(ctx, frame.halves);
    drawFruits(ctx, frame.fruits, now);
    drawSparks(ctx, frame.sparks);
    drawTrail(ctx, now);
}

function drawFruits(ctx, fruits, now) {
    for (let i = 0; i < fruits.length; i += 5) {
        const x = fruits[i];
        const y = fruits[i + 1];
        const radius = fruits[i + 2];
        const kind = fruits[i + 3];
        const angle = fruits[i + 4];

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        if (kind === 4) {
            // 炸弹
            ctx.shadowColor = '#fb7185';
            ctx.shadowBlur = 22;
            ctx.fillStyle = '#111827';
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
            ctx.beginPath();
            ctx.arc(-radius * 0.3, -radius * 0.3, radius * 0.22, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(radius * 0.35, -radius * 0.7);
            ctx.quadraticCurveTo(radius * 0.9, -radius * 1.3, radius * 0.55, -radius * 1.7);
            ctx.stroke();

            const pulse = 0.6 + Math.abs(Math.sin(now / 120)) * 0.4;
            ctx.fillStyle = 'rgba(251, 191, 36, ' + pulse + ')';
            ctx.beginPath();
            ctx.arc(radius * 0.55, -radius * 1.75, 3.4, 0, Math.PI * 2);
            ctx.fill();
        } else {
            const palette = FRUIT_COLORS[kind] ?? FRUIT_COLORS[0];
            ctx.shadowColor = palette.flesh;
            ctx.shadowBlur = 12;
            ctx.fillStyle = palette.rind;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            ctx.fillStyle = palette.flesh;
            ctx.beginPath();
            ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = palette.seed;
            for (let seed = 0; seed < 3; seed++) {
                const seedAngle = (Math.PI * 2 / 3) * seed + 0.4;
                ctx.beginPath();
                ctx.arc(Math.cos(seedAngle) * radius * 0.36, Math.sin(seedAngle) * radius * 0.36, 1.6, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.beginPath();
            ctx.arc(-radius * 0.42, -radius * 0.42, radius * 0.16, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }
}

function drawHalves(ctx, halves) {
    for (let i = 0; i < halves.length; i += 5) {
        const x = halves[i];
        const y = halves[i + 1];
        const angle = halves[i + 2];
        const life = halves[i + 3];
        const kind = halves[i + 4];
        const palette = FRUIT_COLORS[kind] ?? FRUIT_COLORS[0];
        const radius = 20;

        ctx.save();
        ctx.globalAlpha = Math.min(1, Math.max(0, life));
        ctx.translate(x, y);
        ctx.rotate(angle);

        ctx.fillStyle = palette.rind;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = palette.flesh;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, 0, Math.PI);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }
}

function drawSparks(ctx, sparks) {
    for (let i = 0; i < sparks.length; i += 3) {
        const x = sparks[i];
        const y = sparks[i + 1];
        const kind = sparks[i + 2];
        const palette = FRUIT_COLORS[kind] ?? FRUIT_COLORS[0];
        ctx.fillStyle = palette.flesh;
        ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
    }
}

function drawTrail(ctx, now) {
    const points = view.trail.filter((point) => now - point.t < 200);
    view.trail = points;

    for (let i = 1; i < points.length; i++) {
        const previous = points[i - 1];
        const current = points[i];
        const age = Math.min(1, (now - current.t) / 200);
        const alpha = Math.max(0, 1 - age);
        const width = 2 + (1 - age) * 9;

        ctx.strokeStyle = 'rgba(186, 250, 255, ' + (alpha * 0.85) + ')';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(current.x, current.y);
        ctx.stroke();
    }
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

function onPointerDown(event) {
    const point = toWorld(event);
    if (!point) {
        return;
    }

    event.preventDefault();
    view.dragging = true;
    view.lastPoint = point;
    view.trail = [{ x: point.x, y: point.y, t: performance.now() }];
}

function onPointerMove(event) {
    if (!view.dragging || !view.dotNet || view.disposed) {
        return;
    }

    const point = toWorld(event);
    const previous = view.lastPoint;
    if (!point || !previous) {
        return;
    }

    if (Math.hypot(point.x - previous.x, point.y - previous.y) < 3) {
        return;
    }

    view.lastPoint = point;
    view.trail.push({ x: point.x, y: point.y, t: performance.now() });
    if (view.trail.length > 40) {
        view.trail.shift();
    }

    view.dotNet
        .invokeMethodAsync('OnSlice', previous.x, previous.y, point.x, point.y)
        .catch(() => {});
}

function onPointerUp() {
    view.dragging = false;
    view.lastPoint = null;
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

    if (lower === 'p' || key === 'Escape') {
        event.preventDefault();
        send('pause');
    } else if (key === 'Enter' || lower === 'r') {
        event.preventDefault();
        send('start');
    }
}

function onVisibilityChange() {
    if (document.hidden) {
        view.dragging = false;
        view.lastPoint = null;
        view.trail = [];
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
