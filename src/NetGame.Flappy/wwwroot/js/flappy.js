// 霓虹像素鸟的渲染与输入层：重力、碰撞与计分都在 C# (FlappyGame)，
// 这里负责天空/云/管道/小鸟绘制以及点击、空格扇翅的采集。

const LOGICAL_WIDTH = 288;
const LOGICAL_HEIGHT = 512;
const CLOUDS = [];

for (let i = 0; i < 5; i++) {
    CLOUDS.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: 40 + Math.random() * 180,
        scale: 0.6 + Math.random() * 0.8,
        speed: 8 + Math.random() * 14
    });
}

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastFrame: null,
    lastTime: 0,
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
    canvas.addEventListener('pointerdown', onPointerDown);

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
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    try {
        const value = Number.parseInt(window.localStorage.getItem('flappy.best') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem('flappy.best', String(value));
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

    const from = kind === 'flap' ? 520 : 300;
    const to = kind === 'flap' ? 780 : 120;
    const duration = 0.07;
    const volume = 0.03;

    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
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
    const now = frame.time || 0;
    const delta = view.lastTime === 0 ? 0 : Math.min(60, now - view.lastTime);
    view.lastTime = now;

    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    sky.addColorStop(0, '#0b1b2f');
    sky.addColorStop(0.55, '#0a2a3a');
    sky.addColorStop(1, '#07141f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    for (const cloud of CLOUDS) {
        cloud.x -= cloud.speed * delta / 1000;
        if (cloud.x < -40) {
            cloud.x = LOGICAL_WIDTH + 30;
            cloud.y = 40 + Math.random() * 180;
        }

        ctx.fillStyle = 'rgba(94, 234, 212, 0.07)';
        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, 16 * cloud.scale, 0, Math.PI * 2);
        ctx.arc(cloud.x + 16 * cloud.scale, cloud.y + 4, 12 * cloud.scale, 0, Math.PI * 2);
        ctx.arc(cloud.x - 16 * cloud.scale, cloud.y + 5, 11 * cloud.scale, 0, Math.PI * 2);
        ctx.fill();
    }

    drawPipes(ctx, frame);
    drawGround(ctx, frame, now);
    drawBird(ctx, frame, now);
}

function drawPipes(ctx, frame) {
    const pipeWidth = frame.pipeWidth;
    const gapHeight = frame.gapHeight;
    const groundY = frame.groundY;

    for (let i = 0; i < frame.pipes.length; i += 2) {
        const x = frame.pipes[i];
        const gapY = frame.pipes[i + 1];
        const topHeight = gapY - gapHeight / 2;
        const bottomY = gapY + gapHeight / 2;

        drawPipe(ctx, x, 0, pipeWidth, topHeight, true);
        drawPipe(ctx, x, bottomY, pipeWidth, groundY - bottomY, false);
    }
}

function drawPipe(ctx, x, y, width, height, isTop) {
    if (height <= 0) {
        return;
    }

    ctx.save();
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(x, y, width, height);
    ctx.restore();

    ctx.fillStyle = 'rgba(94, 234, 212, 0.35)';
    ctx.fillRect(x + 5, y, 4, height);
    ctx.fillStyle = 'rgba(4, 20, 25, 0.4)';
    ctx.fillRect(x + width - 10, y, 5, height);

    const capHeight = 16;
    const capY = isTop ? y + height - capHeight : y;
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(x - 4, capY, width + 8, capHeight);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 4, capY, width + 8, capHeight);
}

function drawGround(ctx, frame, now) {
    const groundY = frame.groundY;

    ctx.fillStyle = '#0a1a22';
    ctx.fillRect(0, groundY, LOGICAL_WIDTH, LOGICAL_HEIGHT - groundY);

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(LOGICAL_WIDTH, groundY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.1)';
    ctx.lineWidth = 1;
    const offset = (now / 60) % 24;
    ctx.beginPath();
    for (let x = -24; x < LOGICAL_WIDTH + 24; x += 24) {
        ctx.moveTo(x + offset, groundY + 6);
        ctx.lineTo(x + offset - 10, LOGICAL_HEIGHT);
    }

    ctx.stroke();
}

function drawBird(ctx, frame, now) {
    const bird = frame.bird;
    const wing = Math.sin(now / 70) * 4;

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);

    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(0, 0, bird.w / 2, bird.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(-3, wing, bird.w / 2 - 5, 5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(6, -3, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(bird.w / 2 - 1, 1);
    ctx.lineTo(bird.w / 2 + 7, 4);
    ctx.lineTo(bird.w / 2 - 1, 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function onPointerDown(event) {
    event.preventDefault();
    send('flap');
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || tagName === 'BUTTON') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === ' ' || key === 'ArrowUp' || lower === 'w') {
        event.preventDefault();
        if (!event.repeat) {
            send('flap');
        }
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

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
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
