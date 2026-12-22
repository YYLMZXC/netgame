// 俄罗斯方块的渲染与输入层：画面绘制在 Canvas 上，规则全在 C# (TetrisGame) 里。
// 一次互操作往返同时绘制棋盘与「下一个方块」预览。

const PALETTE = [
    '#22d3ee', // I
    '#fbbf24', // O
    '#c084fc', // T
    '#4ade80', // S
    '#fb7185', // Z
    '#60a5fa', // J
    '#fb923c'  // L
];

const view = {
    canvas: null,
    preview: null,
    ctx: null,
    previewCtx: null,
    dotNet: null,
    rafId: 0,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    previewWidth: 0,
    previewHeight: 0,
    dpr: 1,
    lastState: null,
    pending: false,
    disposed: true,
    pointer: null,
    audio: null
};

export function init(canvas, preview, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.preview = preview;
    view.ctx = canvas.getContext('2d');
    view.previewCtx = preview ? preview.getContext('2d') : null;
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
    if (preview) {
        view.observer.observe(preview);
    }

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
    view.preview = null;
    view.ctx = null;
    view.previewCtx = null;
}

export function loadHighScore() {
    try {
        const value = Number.parseInt(window.localStorage.getItem('tetris.highScore') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveHighScore(value) {
    try {
        window.localStorage.setItem('tetris.highScore', String(value));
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

    let from = 220;
    let to = 180;
    let duration = 0.06;
    let volume = 0.04;

    if (kind === 'clear') {
        from = 620;
        to = 1240;
        duration = 0.16;
        volume = 0.06;
        oscillator.type = 'triangle';
    } else if (kind === 'drop') {
        from = 380;
        to = 160;
        duration = 0.08;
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
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => { view.pending = false; });
}

function resize() {
    if (view.canvas) {
        const rect = view.canvas.getBoundingClientRect();
        view.cssWidth = Math.max(1, Math.round(rect.width));
        view.cssHeight = Math.max(1, Math.round(rect.height));
        view.dpr = Math.min(window.devicePixelRatio || 1, 2);
        view.canvas.width = Math.round(view.cssWidth * view.dpr);
        view.canvas.height = Math.round(view.cssHeight * view.dpr);
    }

    if (view.preview) {
        const rect = view.preview.getBoundingClientRect();
        view.previewWidth = Math.max(1, Math.round(rect.width));
        view.previewHeight = Math.max(1, Math.round(rect.height));
        view.preview.width = Math.round(view.previewWidth * view.dpr);
        view.preview.height = Math.round(view.previewHeight * view.dpr);
    }

    if (view.lastState) {
        render(view.lastState);
    }
}

function render(state) {
    if (!view.ctx || !state) {
        return;
    }

    view.lastState = state;
    drawBoard(state);
    drawPreview(state);
}

function drawBoard(state) {
    const ctx = view.ctx;
    const width = view.cssWidth;
    const height = view.cssHeight;
    const cell = Math.min(width / state.cols, height / state.rows);
    const offsetX = (width - cell * state.cols) / 2;
    const offsetY = (height - cell * state.rows) / 2;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#080e1b';
    ctx.fillRect(0, 0, width, height);

    // 棋盘格底线
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < state.cols; x++) {
        const px = Math.round(offsetX + x * cell) + 0.5;
        ctx.moveTo(px, offsetY);
        ctx.lineTo(px, offsetY + cell * state.rows);
    }
    for (let y = 1; y < state.rows; y++) {
        const py = Math.round(offsetY + y * cell) + 0.5;
        ctx.moveTo(offsetX, py);
        ctx.lineTo(offsetX + cell * state.cols, py);
    }
    ctx.stroke();

    // 已固定的方块
    const cells = state.cells;
    for (let i = 0; i < cells.length; i += 3) {
        drawBlock(ctx, offsetX + cells[i] * cell, offsetY + cells[i + 1] * cell, cell, PALETTE[cells[i + 2] - 1]);
    }

    // 落点预览
    const ghost = state.ghost;
    ctx.strokeStyle = 'rgba(226, 240, 247, 0.24)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < ghost.length; i += 2) {
        const gx = offsetX + ghost[i] * cell + 2;
        const gy = offsetY + ghost[i + 1] * cell + 2;
        roundRect(ctx, gx, gy, cell - 4, cell - 4, cell * 0.22);
        ctx.stroke();
    }

    // 当前方块
    const piece = state.piece;
    const color = PALETTE[state.pieceColor - 1];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = cell * 0.45;
    for (let i = 0; i < piece.length; i += 2) {
        drawBlock(ctx, offsetX + piece[i] * cell, offsetY + piece[i + 1] * cell, cell, color);
    }
    ctx.restore();

    if (state.status === 'over') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.14)';
        ctx.fillRect(0, 0, width, height);
    }
}

function drawPreview(state) {
    const ctx = view.previewCtx;
    if (!ctx) {
        return;
    }

    const width = view.previewWidth;
    const height = view.previewHeight;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const next = state.next;
    if (!next || next.length === 0) {
        return;
    }

    // 按方块实际占据的行列裁剪，把预览居中
    let minRow = 4;
    let maxRow = -1;
    let minCol = 4;
    let maxCol = -1;
    for (let i = 0; i < next.length; i += 2) {
        const row = next[i];
        const column = next[i + 1];
        minRow = Math.min(minRow, row);
        maxRow = Math.max(maxRow, row);
        minCol = Math.min(minCol, column);
        maxCol = Math.max(maxCol, column);
    }

    const spanCols = maxCol - minCol + 1;
    const spanRows = maxRow - minRow + 1;
    const cell = Math.min(width / (spanCols + 1), height / (spanRows + 1), 26);
    const offsetX = (width - spanCols * cell) / 2;
    const offsetY = (height - spanRows * cell) / 2;
    const color = PALETTE[state.nextColor - 1];

    for (let i = 0; i < next.length; i += 2) {
        const x = offsetX + (next[i + 1] - minCol) * cell;
        const y = offsetY + (next[i] - minRow) * cell;
        drawBlock(ctx, x, y, cell, color);
    }
}

function drawBlock(ctx, x, y, size, color) {
    ctx.fillStyle = color;
    roundRect(ctx, x + 1, y + 1, size - 2, size - 2, Math.max(2, size * 0.22));
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRect(ctx, x + size * 0.18, y + size * 0.16, size * 0.5, size * 0.14, size * 0.06);
    ctx.fill();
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

    if (key === 'ArrowLeft' || lower === 'a') {
        command = 'left';
    } else if (key === 'ArrowRight' || lower === 'd') {
        command = 'right';
    } else if (key === 'ArrowDown' || lower === 's') {
        command = 'down';
    } else if (key === 'ArrowUp' || lower === 'w' || lower === 'x') {
        command = 'cw';
    } else if (lower === 'z') {
        command = 'ccw';
    } else if (key === ' ') {
        command = 'drop';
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
    const distance = Math.hypot(dx, dy);

    if (distance < 24) {
        send('cw');
        return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
        send(dx > 0 ? 'right' : 'left');
    } else {
        send(dy > 0 ? 'down' : 'drop');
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