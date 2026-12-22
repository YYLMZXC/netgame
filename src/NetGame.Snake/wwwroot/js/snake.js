// 贪吃蛇的渲染与输入层：只负责画布绘制、帧循环和键盘/触摸采集，
// 所有游戏规则都在 C# (SnakeGame) 里，通过 JS 互操作驱动。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    rafId: 0,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastState: null,
    pending: false,
    disposed: true,
    pointer: null,
    audio: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastState = null;

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    view.rafId = requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastState = null;
    view.pointer = null;

    if (view.rafId) {
        cancelAnimationFrame(view.rafId);
        view.rafId = 0;
    }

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

export function loadHighScore() {
    try {
        const raw = window.localStorage.getItem('snake.highScore');
        const value = Number.parseInt(raw ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveHighScore(value) {
    try {
        window.localStorage.setItem('snake.highScore', String(value));
    } catch {
        // 隐私模式下 localStorage 不可用，忽略即可。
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
    oscillator.type = kind === 'die' ? 'sawtooth' : 'triangle';

    let from = 720;
    let to = 1080;
    let duration = 0.08;
    let volume = 0.05;
    if (kind === 'die') {
        from = 320;
        to = 80;
        duration = 0.32;
        volume = 0.08;
    }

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

    view.rafId = requestAnimationFrame(loop);

    if (!view.dotNet || view.pending) {
        return;
    }

    view.pending = true;
    view.dotNet
        .invokeMethodAsync('OnFrame', timestamp)
        .then(render)
        .catch(() => { /* 组件销毁或互操作断开时静默忽略 */ })
        .finally(() => { view.pending = false; });
}

function resize() {
    const canvas = view.canvas;
    if (!canvas) {
        return;
    }

    const rect = canvas.getBoundingClientRect();
    view.cssWidth = Math.max(1, Math.round(rect.width));
    view.cssHeight = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(view.cssWidth * view.dpr);
    canvas.height = Math.round(view.cssHeight * view.dpr);

    if (view.lastState) {
        render(view.lastState);
    }
}

function render(state) {
    const ctx = view.ctx;
    if (!ctx || !state) {
        return;
    }

    view.lastState = state;

    const width = view.cssWidth;
    const height = view.cssHeight;
    const cols = state.cols;
    const rows = state.rows;
    const cellW = width / cols;
    const cellH = height / rows;
    const cell = Math.min(cellW, cellH);
    const time = state.time || 0;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 棋盘底色 + 交错格
    ctx.fillStyle = '#080e1b';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(94, 234, 212, 0.045)';
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if ((x + y) % 2 === 0) {
                ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
            }
        }
    }

    // 细网格
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < cols; x++) {
        ctx.moveTo(Math.round(x * cellW) + 0.5, 0);
        ctx.lineTo(Math.round(x * cellW) + 0.5, height);
    }
    for (let y = 1; y < rows; y++) {
        ctx.moveTo(0, Math.round(y * cellH) + 0.5);
        ctx.lineTo(width, Math.round(y * cellH) + 0.5);
    }
    ctx.stroke();

    // 食物：脉动光晕 + 果肉 + 高光
    const pulse = 1 + Math.sin(time / 180) * 0.09;
    const foodX = (state.food[0] + 0.5) * cellW;
    const foodY = (state.food[1] + 0.5) * cellH;
    const foodRadius = cell * 0.3 * pulse;

    const halo = ctx.createRadialGradient(foodX, foodY, foodRadius * 0.3, foodX, foodY, foodRadius * 2.8);
    halo.addColorStop(0, 'rgba(251, 113, 133, 0.5)');
    halo.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(foodX, foodY, foodRadius * 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(foodX, foodY, foodRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(foodX - foodRadius * 0.3, foodY - foodRadius * 0.35, foodRadius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // 蛇身：从尾部画到头部，颜色由蓝绿渐变到亮青
    const body = state.body;
    const segments = body.length / 2;
    for (let i = segments - 1; i >= 0; i--) {
        const x = body[i * 2] * cellW;
        const y = body[i * 2 + 1] * cellH;
        const t = segments > 1 ? i / (segments - 1) : 0;
        const hue = 176 - t * 22;
        const lightness = 66 - t * 18;

        ctx.fillStyle = `hsl(${hue}, 88%, ${lightness}%)`;
        if (i === 0) {
            ctx.shadowColor = 'rgba(45, 212, 191, 0.85)';
            ctx.shadowBlur = cell * 0.7;
        } else {
            ctx.shadowBlur = 0;
        }

        roundRect(ctx, x + 1, y + 1, cellW - 2, cellH - 2, cell * 0.3);
        ctx.fill();
    }
    ctx.shadowBlur = 0;

    // 蛇头眼睛
    const headX = (body[0] + 0.5) * cellW;
    const headY = (body[1] + 0.5) * cellH;
    let forwardX = 1;
    let forwardY = 0;
    if (state.dir === 'left') {
        forwardX = -1;
    } else if (state.dir === 'up') {
        forwardX = 0;
        forwardY = -1;
    } else if (state.dir === 'down') {
        forwardX = 0;
        forwardY = 1;
    }

    const eyeRadius = Math.max(1.3, cell * 0.1);
    const eyeForward = cell * 0.16;
    const eyeSide = cell * 0.19;
    ctx.fillStyle = '#04121b';
    for (const side of [-1, 1]) {
        const eyeX = headX + forwardX * eyeForward + forwardY * eyeSide * side;
        const eyeY = headY + forwardY * eyeForward + forwardX * eyeSide * side;
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fill();
    }

    // 结束时的红色警示罩
    if (state.status === 'over') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.14)';
        ctx.fillRect(0, 0, width, height);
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
    let command = null;

    if (key === 'ArrowUp' || lower === 'w') {
        command = 'up';
    } else if (key === 'ArrowDown' || lower === 's') {
        command = 'down';
    } else if (key === 'ArrowLeft' || lower === 'a') {
        command = 'left';
    } else if (key === 'ArrowRight' || lower === 'd') {
        command = 'right';
    } else if (key === ' ' || lower === 'p' || key === 'Escape') {
        command = 'pause';
    } else if (key === 'Enter' || lower === 'r') {
        command = 'start';
    }

    if (command === null) {
        return;
    }

    event.preventDefault();
    send(command);
}

function onVisibilityChange() {
    if (document.hidden) {
        send('auto-pause');
    }
}

function onPointerDown(event) {
    view.pointer = { x: event.clientX, y: event.clientY };
    if (view.canvas?.setPointerCapture) {
        try {
            view.canvas.setPointerCapture(event.pointerId);
        } catch {
            // 某些设备不支持指针捕获，忽略。
        }
    }
}

function onPointerUp(event) {
    const origin = view.pointer;
    view.pointer = null;
    if (!origin) {
        return;
    }

    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    const distance = Math.hypot(dx, dy);

    if (distance < 24) {
        send('tap');
        return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
        send(dx > 0 ? 'right' : 'left');
    } else {
        send(dy > 0 ? 'down' : 'up');
    }
}

function onPointerCancel() {
    view.pointer = null;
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