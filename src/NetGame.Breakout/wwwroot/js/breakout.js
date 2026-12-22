// 霓虹打砖块的渲染与输入层：画面绘制在 Canvas 上，规则全在 C# (BreakoutGame) 里。
// 逻辑坐标固定 320x480，按画布尺寸等比缩放。

const LOGICAL_WIDTH = 320;
const LOGICAL_HEIGHT = 480;

const ROW_COLORS = [
    '#fb7185',
    '#c084fc',
    '#60a5fa',
    '#38bdf8',
    '#5eead4',
    '#fbbf24'
];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastFrame: null,
    keyboard: { left: false, right: false },
    touch: { left: false, right: false },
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
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    bindTouchButtons();

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.keyboard = { left: false, right: false };
    view.touch = { left: false, right: false };

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
    }

    setHeldButtons(null);
    view.canvas = null;
    view.ctx = null;
}

export function loadHighScore() {
    try {
        const value = Number.parseInt(window.localStorage.getItem('breakout.highScore') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveHighScore(value) {
    try {
        window.localStorage.setItem('breakout.highScore', String(value));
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

    let from = 260;
    let to = 200;
    let duration = 0.05;
    let volume = 0.03;

    if (kind === 'brick') {
        from = 540;
        to = 760;
        duration = 0.06;
        volume = 0.04;
    } else if (kind === 'paddle') {
        from = 420;
        to = 320;
        duration = 0.05;
        volume = 0.04;
    } else if (kind === 'wall') {
        from = 240;
        to = 180;
        duration = 0.03;
        volume = 0.02;
    } else if (kind === 'launch') {
        from = 320;
        to = 620;
        duration = 0.09;
        volume = 0.04;
        oscillator.type = 'triangle';
    } else if (kind === 'clear') {
        from = 560;
        to = 1120;
        duration = 0.3;
        volume = 0.07;
        oscillator.type = 'triangle';
    } else if (kind === 'lose') {
        from = 300;
        to = 90;
        duration = 0.3;
        volume = 0.06;
        oscillator.type = 'sawtooth';
    } else if (kind === 'over') {
        from = 220;
        to = 60;
        duration = 0.45;
        volume = 0.08;
        oscillator.type = 'sawtooth';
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

    const mask = inputMask();
    view.dotNet
        .invokeMethodAsync('OnFrame', timestamp, mask)
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) {
                requestAnimationFrame(loop);
            }
        });
}

function inputMask() {
    const left = view.keyboard.left || view.touch.left;
    const right = view.keyboard.right || view.touch.right;
    return (left ? 1 : 0) | (right ? 2 : 0);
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
    background.addColorStop(0, '#0a1424');
    background.addColorStop(0.55, '#070d18');
    background.addColorStop(1, '#04070e');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // 背景网格
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_WIDTH; x += 32) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, LOGICAL_HEIGHT);
    }
    for (let y = 0; y <= LOGICAL_HEIGHT; y += 32) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(LOGICAL_WIDTH, y + 0.5);
    }
    ctx.stroke();

    drawBricks(ctx, frame.bricks);
    drawBall(ctx, frame.ball, frame.time);
    drawPaddle(ctx, frame.paddle);
    drawParticles(ctx, frame.particles);

    if (frame.status === 'over') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.1)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
}

function drawBricks(ctx, bricks) {
    const brickWidth = 28;
    const brickHeight = 16;
    const left = 11;
    const top = 56;
    const gapX = 2;
    const gapY = 6;

    for (let i = 0; i < bricks.length; i += 3) {
        const column = bricks[i];
        const row = bricks[i + 1];
        const kind = bricks[i + 2];
        const x = left + column * (brickWidth + gapX);
        const y = top + row * (brickHeight + gapY);

        let color = ROW_COLORS[row % ROW_COLORS.length];
        if (kind === 2) {
            color = '#f472b6';
        } else if (kind === 3) {
            color = '#64748b';
        }

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = kind === 3 ? 0 : 8;
        ctx.fillStyle = color;
        roundRect(ctx, x, y, brickWidth, brickHeight, 4);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        roundRect(ctx, x + 3, y + 2.5, brickWidth - 6, 2.5, 1.25);
        ctx.fill();

        if (kind === 2) {
            ctx.fillStyle = 'rgba(4, 10, 20, 0.45)';
            ctx.fillRect(x + brickWidth / 2 - 1, y + 3, 2, brickHeight - 6);
        } else if (kind === 3) {
            ctx.strokeStyle = 'rgba(226, 240, 247, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 1.5, y + 1.5, brickWidth - 3, brickHeight - 3);
        }
    }
}

function drawPaddle(ctx, paddle) {
    const gradient = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.w, 0);
    gradient.addColorStop(0, '#38bdf8');
    gradient.addColorStop(0.5, '#5eead4');
    gradient.addColorStop(1, '#38bdf8');

    ctx.save();
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 16;
    ctx.fillStyle = gradient;
    roundRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 5);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    roundRect(ctx, paddle.x + 6, paddle.y + 2, paddle.w - 12, 3, 1.5);
    ctx.fill();
}

function drawBall(ctx, ball, time) {
    const pulse = 1 + Math.sin((time || 0) / 140) * 0.08;

    ctx.save();
    ctx.shadowColor = '#fde68a';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, Math.max(1.5, ball.r - 2), 0, Math.PI * 2);
    ctx.fill();
}

function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i += 3) {
        const x = particles[i];
        const y = particles[i + 1];
        const kind = particles[i + 2];
        ctx.fillStyle = kind === 0 ? '#c084fc' : '#fbbf24';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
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
        view.keyboard.left = true;
        event.preventDefault();
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.keyboard.right = true;
        event.preventDefault();
    } else if (key === ' ' || key === 'ArrowUp' || lower === 'w') {
        event.preventDefault();
        send('launch');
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

    if (key === 'ArrowLeft' || lower === 'a') {
        view.keyboard.left = false;
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.keyboard.right = false;
    }
}

function onVisibilityChange() {
    if (document.hidden) {
        view.keyboard.left = false;
        view.keyboard.right = false;
        view.touch.left = false;
        view.touch.right = false;
        send('auto-pause');
    }
}

function normalizedX(event) {
    const rect = view.canvas.getBoundingClientRect();
    if (rect.width <= 0) {
        return 0.5;
    }

    return (event.clientX - rect.left) / rect.width;
}

function onPointerMove(event) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    const x = normalizedX(event);
    view.dotNet.invokeMethodAsync('OnPointerMove', x).catch(() => {});
}

function onPointerDown(event) {
    onPointerMove(event);
    send('launch');
}

function bindTouchButtons() {
    const buttons = document.querySelectorAll('[data-input]');
    for (const button of buttons) {
        const name = button.getAttribute('data-input');
        button.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            view.touch[name] = true;
            button.classList.add('is-held');
        });
        button.addEventListener('pointerup', () => release(name, button));
        button.addEventListener('pointercancel', () => release(name, button));
        button.addEventListener('pointerleave', () => release(name, button));
    }
}

function release(name, button) {
    view.touch[name] = false;
    button.classList.remove('is-held');
}

function setHeldButtons() {
    const buttons = document.querySelectorAll('[data-input]');
    for (const button of buttons) {
        button.classList.remove('is-held');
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
