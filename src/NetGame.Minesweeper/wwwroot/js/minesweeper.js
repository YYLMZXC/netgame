// 霓虹扫雷的渲染与输入层：棋盘画在 Canvas 上，规则全在 C# (MinesweeperGame) 里。
// 左键揭开，右键或长按插旗；没有计时循环，仅在需要时重绘。

const NUMBER_COLORS = {
    1: '#38bdf8',
    2: '#4ade80',
    3: '#fb7185',
    4: '#c084fc',
    5: '#fbbf24',
    6: '#2dd4bf',
    7: '#e2f0f7',
    8: '#94a3b8'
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
    columns: 9,
    rows: 9,
    cell: 24,
    press: null,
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

    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('contextmenu', onContextMenu);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    setTimeout(loop, 0);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    clearPress();

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest(key) {
    try {
        const value = Number.parseInt(window.localStorage.getItem('minesweeper.best.' + key) ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveBest(key, seconds) {
    try {
        window.localStorage.setItem('minesweeper.best.' + key, String(seconds));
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
    oscillator.type = 'sine';

    let from = 420;
    let to = 520;
    let duration = 0.04;
    let volume = 0.025;

    if (kind === 'flag') {
        from = 620;
        to = 880;
        duration = 0.06;
        volume = 0.04;
        oscillator.type = 'square';
    } else if (kind === 'win') {
        from = 560;
        to = 1320;
        duration = 0.32;
        volume = 0.07;
        oscillator.type = 'triangle';
    } else if (kind === 'lose') {
        from = 300;
        to = 70;
        duration = 0.42;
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

function loop() {
    if (view.disposed) {
        return;
    }

    if (!view.dotNet) {
        setTimeout(loop, 240);
        return;
    }

    view.dotNet
        .invokeMethodAsync('OnFrame', performance.now())
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) {
                setTimeout(loop, 240);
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
    view.columns = frame.columns;
    view.rows = frame.rows;
    view.cell = frame.cell;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    const width = frame.columns * frame.cell;
    const height = frame.rows * frame.cell;
    const scaleX = view.canvas.width / width;
    const scaleY = view.canvas.height / height;
    const size = frame.cell;

    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#070d18';
    ctx.fillRect(0, 0, width, height);

    const cells = frame.cells;
    for (let row = 0; row < frame.rows; row++) {
        for (let column = 0; column < frame.columns; column++) {
            drawCell(ctx, cells[row * frame.columns + column], column * size, row * size, size);
        }
    }

    if (frame.status === 'lost') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.08)';
        ctx.fillRect(0, 0, width, height);
    }
}

function drawCell(ctx, value, x, y, size) {
    const gap = 1.5;
    const inner = size - gap * 2;

    if (value === 0) {
        // 未揭开
        ctx.fillStyle = 'rgba(94, 234, 212, 0.09)';
        roundRect(ctx, x + gap, y + gap, inner, inner, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        return;
    }

    if (value === 1) {
        // 插旗
        ctx.fillStyle = 'rgba(94, 234, 212, 0.09)';
        roundRect(ctx, x + gap, y + gap, inner, inner, 5);
        ctx.fill();
        drawFlag(ctx, x + size / 2, y + size / 2, size);
        return;
    }

    if (value === 11 || value === 12 || value === 5) {
        // 爆炸雷 / 展示雷
        ctx.fillStyle = value === 11 ? 'rgba(248, 113, 113, 0.9)' : 'rgba(148, 163, 184, 0.25)';
        roundRect(ctx, x + gap, y + gap, inner, inner, 5);
        ctx.fill();
        drawMine(ctx, x + size / 2, y + size / 2, size, value === 11);
        return;
    }

    if (value === 13) {
        // 插错的旗
        ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
        roundRect(ctx, x + gap, y + gap, inner, inner, 5);
        ctx.fill();
        drawFlag(ctx, x + size / 2, y + size / 2, size);
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 5);
        ctx.lineTo(x + size - 5, y + size - 5);
        ctx.moveTo(x + size - 5, y + 5);
        ctx.lineTo(x + 5, y + size - 5);
        ctx.stroke();
        return;
    }

    // 已揭开的数字或空格
    const count = value - 2;
    ctx.fillStyle = 'rgba(6, 12, 22, 0.9)';
    roundRect(ctx, x + gap, y + gap, inner, inner, 5);
    ctx.fill();

    if (count > 0) {
        ctx.fillStyle = NUMBER_COLORS[count] ?? '#e2f0f7';
        ctx.font = '700 ' + Math.round(size * 0.55) + 'px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(count), x + size / 2, y + size / 2 + 0.5);
    } else {
        ctx.fillStyle = 'rgba(94, 234, 212, 0.12)';
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawFlag(ctx, cx, cy, size) {
    const poleX = cx + 2;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(poleX, cy - size * 0.28);
    ctx.lineTo(poleX, cy + size * 0.28);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(poleX, cy - size * 0.28);
    ctx.lineTo(poleX - size * 0.3, cy - size * 0.12);
    ctx.lineTo(poleX, cy + size * 0.02);
    ctx.closePath();
    ctx.fill();
}

function drawMine(ctx, cx, cy, size, exploded) {
    const radius = size * 0.22;
    ctx.fillStyle = exploded ? '#0b1220' : '#e2f0f7';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = exploded ? '#0b1220' : '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
        const angle = (Math.PI / 4) * i;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(angle) * radius * 1.6, cy - Math.sin(angle) * radius * 1.6);
        ctx.lineTo(cx + Math.cos(angle) * radius * 1.6, cy + Math.sin(angle) * radius * 1.6);
        ctx.stroke();
    }

    ctx.fillStyle = exploded ? '#fca5a5' : '#0b1220';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.25, cy - radius * 0.25, radius * 0.28, 0, Math.PI * 2);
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

function call(method, ...args) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet
        .invokeMethodAsync(method, ...args)
        .then(render)
        .catch(() => {});
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}

function cellAt(event) {
    const rect = view.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
        return null;
    }

    const worldX = (event.clientX - rect.left) / rect.width * (view.columns * view.cell);
    const worldY = (event.clientY - rect.top) / rect.height * (view.rows * view.cell);
    const column = Math.floor(worldX / view.cell);
    const row = Math.floor(worldY / view.cell);

    if (column < 0 || column >= view.columns || row < 0 || row >= view.rows) {
        return null;
    }

    return { column, row };
}

function clearPress() {
    if (view.press && view.press.timer) {
        clearTimeout(view.press.timer);
    }

    view.press = null;
}

function onPointerDown(event) {
    if (event.button === 2) {
        return;
    }

    const cell = cellAt(event);
    if (!cell) {
        return;
    }

    const isTouch = event.pointerType !== 'mouse';
    view.press = {
        x: event.clientX,
        y: event.clientY,
        cell,
        handled: false,
        timer: 0
    };

    if (isTouch) {
        view.press.timer = setTimeout(() => {
            if (!view.press) {
                return;
            }

            view.press.handled = true;
            call('OnFlag', view.press.cell.column, view.press.cell.row);
        }, 420);
    }
}

function onPointerUp(event) {
    const press = view.press;
    clearPress();
    if (!press || press.handled) {
        return;
    }

    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 16) {
        return;
    }

    call('OnReveal', press.cell.column, press.cell.row);
}

function onPointerCancel() {
    clearPress();
}

function onPointerMove(event) {
    const press = view.press;
    if (!press) {
        return;
    }

    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 16) {
        clearPress();
    }
}

function onContextMenu(event) {
    event.preventDefault();
    const cell = cellAt(event);
    if (cell) {
        call('OnFlag', cell.column, cell.row);
    }
}

function onVisibilityChange() {
    if (document.hidden) {
        clearPress();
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
