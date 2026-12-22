// 霓虹小蜜蜂的渲染与输入层：编队、俯冲、子弹与碰撞判定都在 C# (GalaxianGame)，
// 这里负责星空背景、蜜蜂/战机绘制、输入采集与音效。

const LOGICAL_WIDTH = 384;
const LOGICAL_HEIGHT = 512;

const ROW_COLORS = ['#fb7185', '#c084fc', '#38bdf8', '#4ade80'];
const STARS = [];

for (let i = 0; i < 70; i++) {
    STARS.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        size: Math.random() < 0.7 ? 1 : 1.8,
        speed: 8 + Math.random() * 26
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
    keyboard: { left: false, right: false, fire: false },
    touch: { left: false, right: false, fire: false },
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
    view.keyboard = { left: false, right: false, fire: false };
    view.touch = { left: false, right: false, fire: false };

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
        const value = Number.parseInt(window.localStorage.getItem('galaxian.best') ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem('galaxian.best', String(value));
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

    let from = 620;
    let to = 240;
    let duration = 0.12;
    let volume = 0.03;

    if (kind === 'over') {
        from = 260;
        to = 60;
        duration = 0.5;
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
    const fire = view.keyboard.fire || view.touch.fire;
    return (left ? 1 : 0) | (right ? 2 : 0) | (fire ? 4 : 0);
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

    const background = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    background.addColorStop(0, '#050912');
    background.addColorStop(0.6, '#070d1a');
    background.addColorStop(1, '#04070e');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    for (const star of STARS) {
        star.y += star.speed * delta / 1000;
        if (star.y > LOGICAL_HEIGHT) {
            star.y = 0;
            star.x = Math.random() * LOGICAL_WIDTH;
        }

        ctx.fillStyle = 'rgba(200, 240, 255, ' + (star.size > 1 ? 0.7 : 0.4) + ')';
        ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    drawEnemies(ctx, frame.enemies, now);
    drawBullets(ctx, frame.bullets);
    drawPlayer(ctx, frame.player, now);
    drawParticles(ctx, frame.particles);

    if (frame.status === 'over') {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.08)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
}

function drawEnemies(ctx, enemies, now) {
    for (let i = 0; i < enemies.length; i += 4) {
        const x = enemies[i];
        const y = enemies[i + 1];
        const row = enemies[i + 2];
        const diving = enemies[i + 3] === 1;
        const color = ROW_COLORS[row % ROW_COLORS.length];
        const flap = Math.sin((now / 90) + row + x * 0.05) * 3;

        ctx.save();
        ctx.translate(x, y);

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-13, 3 + flap);
        ctx.lineTo(-6, -2);
        ctx.moveTo(13, 3 - flap);
        ctx.lineTo(6, -2);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(5, 9, 18, 0.85)';
        ctx.beginPath();
        ctx.arc(-2.4, -2, 1.7, 0, Math.PI * 2);
        ctx.arc(2.4, -2, 1.7, 0, Math.PI * 2);
        ctx.fill();

        if (diving) {
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(0, 10);
            ctx.lineTo(0, 22);
            ctx.stroke();
        }

        ctx.restore();
    }
}

function drawBullets(ctx, bullets) {
    for (let i = 0; i < bullets.length; i += 3) {
        const x = bullets[i];
        const y = bullets[i + 1];
        const fromPlayer = bullets[i + 2] === 1;

        if (fromPlayer) {
            ctx.fillStyle = '#5eead4';
            ctx.fillRect(x - 1.6, y - 8, 3.2, 12);
        } else {
            ctx.fillStyle = '#fb7185';
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function drawPlayer(ctx, player, now) {
    if (!player) {
        return;
    }

    if (player.invincible && Math.floor(now / 120) % 2 === 0) {
        return;
    }

    const x = player.x;
    const y = player.y;

    ctx.save();
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x + 12, y + 8);
    ctx.lineTo(x + 4, y + 5);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 4, y + 5);
    ctx.lineTo(x - 12, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(x, y - 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
}

function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i += 3) {
        const x = particles[i];
        const y = particles[i + 1];
        const kind = particles[i + 2];
        ctx.fillStyle = kind === 0 ? '#fbbf24' : '#fb7185';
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

    if (key === 'ArrowLeft' || lower === 'a') {
        view.keyboard.left = true;
        event.preventDefault();
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.keyboard.right = true;
        event.preventDefault();
    } else if (key === ' ' || lower === 'j' || lower === 'x') {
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

    if (key === 'ArrowLeft' || lower === 'a') {
        view.keyboard.left = false;
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.keyboard.right = false;
    } else if (key === ' ' || lower === 'j' || lower === 'x') {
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
        view.keyboard.left = false;
        view.keyboard.right = false;
        view.keyboard.fire = false;
        view.touch.left = false;
        view.touch.right = false;
        view.touch.fire = false;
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
