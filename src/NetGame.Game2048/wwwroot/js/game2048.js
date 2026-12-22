// 数字合并（2048）的渲染与输入层：画面绘制在 Canvas 上，规则全在 C# (Game2048) 里。
// 没有计时循环，只在开局、每次滑动、改尺寸时重绘。

const TILE_STYLES = {
    2: { bg: '#1b2a3f', fg: '#7dd3fc' },
    4: { bg: '#173b4d', fg: '#7ee7f5' },
    8: { bg: '#0f766e', fg: '#e6fffb' },
    16: { bg: '#0d9488', fg: '#ffffff' },
    32: { bg: '#0891b2', fg: '#ffffff' },
    64: { bg: '#2563eb', fg: '#ffffff' },
    128: { bg: '#7c3aed', fg: '#ffffff' },
    256: { bg: '#a855f7', fg: '#ffffff' },
    512: { bg: '#db2777', fg: '#ffffff' },
    1024: { bg: '#f59e0b', fg: '#211304' },
    2048: { bg: '#5eead4', fg: '#04211c' }
};

const FALLBACK_STYLE = { bg: '#f43f5e', fg: '#ffffff' };

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastState: null,
    pointer: null,
    audio: null,
    disposed: true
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
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastState = null;
    view.pointer = null;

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
        const value = Number.parseInt(window.localStorage.getItem('game2048.highScore') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveHighScore(value) {
    try {
        window.localStorage.setItem('game2048.highScore', String(value));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function render(state) {
    if (!view.ctx || !state) {
        return;
    }

    view.lastState = state;
    draw(state);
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
    oscillator.type = 'sine';

    let from = 320;
    let to = 240;
    let duration = 0.035;
    let volume = 0.02;

    if (kind === 'merge') {
        from = 480;
        to = 860;
        duration = 0.1;
        volume = 0.05;
        oscillator.type = 'triangle';
    } else if (kind === 'win') {
        from = 660;
        to = 1320;
        duration = 0.3;
        volume = 0.07;
        oscillator.type = 'triangle';
    } else if (kind === 'over') {
        from = 300;
        to = 70;
        duration = 0.36;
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

    if (view.lastState) {
        draw(view.lastState);
    }
}

function draw(state) {
    const ctx = view.ctx;
    const width = view.cssWidth;
    const height = view.cssHeight;
    const cell = Math.min(width, height) / state.size;
    const offsetX = (width - cell * state.size) / 2;
    const offsetY = (height - cell * state.size) / 2;
    const gap = Math.max(3, cell * 0.055);

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#080e1b';
    ctx.fillRect(0, 0, width, height);

    // 空格底槽
    ctx.fillStyle = 'rgba(94, 234, 212, 0.05)';
    for (let column = 0; column < state.size; column++) {
        for (let row = 0; row < state.size; row++) {
            roundRect(ctx, offsetX + column * cell + gap, offsetY + row * cell + gap, cell - gap * 2, cell - gap * 2, cell * 0.16);
            ctx.fill();
        }
    }

    // 数字方块
    const cells = state.cells;
    for (let i = 0; i < cells.length; i += 3) {
        const column = cells[i];
        const row = cells[i + 1];
        const value = cells[i + 2];
        const style = TILE_STYLES[value] ?? FALLBACK_STYLE;
        const x = offsetX + column * cell + gap;
        const y = offsetY + row * cell + gap;
        const size = cell - gap * 2;

        ctx.save();
        if (value >= 128) {
            ctx.shadowColor = style.bg;
            ctx.shadowBlur = cell * 0.4;
        }

        ctx.fillStyle = style.bg;
        roundRect(ctx, x, y, size, size, cell * 0.16);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = style.fg;
        const digits = String(value).length;
        const fontScale = digits <= 2 ? 0.42 : digits === 3 ? 0.34 : digits === 4 ? 0.27 : 0.22;
        ctx.font = '700 ' + Math.round(cell * fontScale) + 'px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(value), x + size / 2, y + size / 2 + cell * 0.02);
    }

    if (state.status === 'over') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.12)';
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

    view.dotNet
        .invokeMethodAsync('OnCommand', command)
        .then((state) => render(state))
        .catch(() => { /* 组件销毁时静默忽略 */ });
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
    } else if (lower === 'p' || key === 'Escape') {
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
            // 部分设备不支持指针捕获，忽略。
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

    if (Math.hypot(dx, dy) < 24) {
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
