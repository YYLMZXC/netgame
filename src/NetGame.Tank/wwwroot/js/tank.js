// 像素坦克大战的渲染与输入层：地图格子、坦克移动、炮弹与碰撞都在 C# (TankGame)，
// 这里负责绘制砖墙/钢墙/基地/坦克/炮弹与采集按键。

const LOGICAL_WIDTH = 416;
const LOGICAL_HEIGHT = 384;

const DIR_UP = 0;
const DIR_DOWN = 1;
const DIR_LEFT = 2;
const DIR_RIGHT = 3;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    lastFrame: null,
    keyboard: { up: false, down: false, left: false, right: false, fire: false },
    touch: { up: false, down: false, left: false, right: false, fire: false },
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
    view.keyboard = { up: false, down: false, left: false, right: false, fire: false };
    view.touch = { up: false, down: false, left: false, right: false, fire: false };

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    setHeldButtons();
}

export function loadBest() {
    try {
        const value = Number.parseInt(window.localStorage.getItem('tank.best') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem('tank.best', String(value));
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

    const from = kind === 'over' ? 220 : 420;
    const to = kind === 'over' ? 50 : 180;
    const duration = kind === 'over' ? 0.45 : 0.1;
    const volume = kind === 'over' ? 0.08 : 0.04;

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
        .invokeMethodAsync('OnFrame', timestamp, inputMask())
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) {
                requestAnimationFrame(loop);
            }
        });
}

function inputMask() {
    const pressed = (name) => view.keyboard[name] || view.touch[name];
    return (pressed('up') ? 1 : 0)
        | (pressed('down') ? 2 : 0)
        | (pressed('left') ? 4 : 0)
        | (pressed('right') ? 8 : 0)
        | (pressed('fire') ? 16 : 0);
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
    background.addColorStop(0, '#070d18');
    background.addColorStop(1, '#04070e');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const cell = frame.cell;
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let col = 0; col <= frame.columns; col++) {
        ctx.moveTo(col * cell + 0.5, 0);
        ctx.lineTo(col * cell + 0.5, LOGICAL_HEIGHT);
    }

    for (let row = 0; row <= frame.rows; row++) {
        ctx.moveTo(0, row * cell + 0.5);
        ctx.lineTo(LOGICAL_WIDTH, row * cell + 0.5);
    }

    ctx.stroke();

    drawTiles(ctx, frame.tiles, cell);
    drawShells(ctx, frame.shells);
    drawTanks(ctx, frame.tanks, frame.time);
    drawParticles(ctx, frame.particles);
}

function drawTiles(ctx, tiles, cell) {
    for (let i = 0; i < tiles.length; i += 3) {
        const x = tiles[i] * cell;
        const y = tiles[i + 1] * cell;
        const kind = tiles[i + 2];

        if (kind === 1) {
            ctx.fillStyle = '#9a3412';
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let line = 1; line < 3; line++) {
                ctx.moveTo(x + 1, y + line * (cell / 3));
                ctx.lineTo(x + cell - 1, y + line * (cell / 3));
            }

            ctx.moveTo(x + cell / 2, y + 1);
            ctx.lineTo(x + cell / 2, y + cell / 3);
            ctx.moveTo(x + cell / 4, y + cell / 3);
            ctx.lineTo(x + cell / 4, y + cell * 2 / 3);
            ctx.moveTo(x + cell * 3 / 4, y + cell * 2 / 3);
            ctx.lineTo(x + cell * 3 / 4, y + cell - 1);
            ctx.stroke();
        } else if (kind === 2) {
            const gradient = ctx.createLinearGradient(x, y, x + cell, y + cell);
            gradient.addColorStop(0, '#64748b');
            gradient.addColorStop(0.5, '#cbd5e1');
            gradient.addColorStop(1, '#475569');
            ctx.fillStyle = gradient;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 3.5, y + 3.5, cell - 7, cell - 7);
        } else if (kind === 3) {
            drawBase(ctx, x, y, cell);
        }
    }
}

function drawBase(ctx, x, y, cell) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(x + cell / 2, y + 5);
    ctx.lineTo(x + cell - 5, y + cell - 6);
    ctx.lineTo(x + cell / 2, y + cell - 11);
    ctx.lineTo(x + 5, y + cell - 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(x + cell / 2, y + cell / 2 + 2, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2.5, y + 2.5, cell - 5, cell - 5);
}

function drawTanks(ctx, tanks, now) {
    for (let i = 0; i < tanks.length; i += 5) {
        const x = tanks[i];
        const y = tanks[i + 1];
        const dir = tanks[i + 2];
        const invincible = tanks[i + 3] === 1;
        const isPlayer = tanks[i + 4] === 1;

        if (invincible && Math.floor(now / 110) % 2 === 0) {
            continue;
        }

        drawTank(ctx, x, y, dir, isPlayer);
    }
}

function drawTank(ctx, x, y, dir, isPlayer) {
    const body = isPlayer ? '#5eead4' : '#fb7185';
    const dark = isPlayer ? '#0f766e' : '#9f1239';

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = dark;
    ctx.fillRect(-13, -13, 5, 26);
    ctx.fillRect(8, -13, 5, 26);

    ctx.fillStyle = body;
    ctx.fillRect(-8, -11, 16, 22);

    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(dir === DIR_UP ? 0 : dir === DIR_RIGHT ? Math.PI / 2 : dir === DIR_DOWN ? Math.PI : -Math.PI / 2);
    ctx.fillStyle = body;
    ctx.fillRect(-2, -19, 4, 14);
    ctx.restore();
}

function drawShells(ctx, shells) {
    for (let i = 0; i < shells.length; i += 3) {
        const x = shells[i];
        const y = shells[i + 1];
        const fromPlayer = shells[i + 2] === 1;

        ctx.fillStyle = fromPlayer ? '#e2f0f7' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i += 3) {
        const x = particles[i];
        const y = particles[i + 1];
        const kind = particles[i + 2];
        ctx.fillStyle = kind === 1 ? '#fb7185' : '#fbbf24';
        ctx.fillRect(x - 1.8, y - 1.8, 3.6, 3.6);
    }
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

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || tagName === 'BUTTON') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowUp' || lower === 'w') {
        view.keyboard.up = true;
        event.preventDefault();
    } else if (key === 'ArrowDown' || lower === 's') {
        view.keyboard.down = true;
        event.preventDefault();
    } else if (key === 'ArrowLeft' || lower === 'a') {
        view.keyboard.left = true;
        event.preventDefault();
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.keyboard.right = true;
        event.preventDefault();
    } else if (key === ' ' || lower === 'j') {
        view.keyboard.fire = true;
        event.preventDefault();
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

    if (key === 'ArrowUp' || lower === 'w') {
        view.keyboard.up = false;
    } else if (key === 'ArrowDown' || lower === 's') {
        view.keyboard.down = false;
    } else if (key === 'ArrowLeft' || lower === 'a') {
        view.keyboard.left = false;
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.keyboard.right = false;
    } else if (key === ' ' || lower === 'j') {
        view.keyboard.fire = false;
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}

function onVisibilityChange() {
    if (document.hidden) {
        view.keyboard = { up: false, down: false, left: false, right: false, fire: false };
        view.touch = { up: false, down: false, left: false, right: false, fire: false };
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
