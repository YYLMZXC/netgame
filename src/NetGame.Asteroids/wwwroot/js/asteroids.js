// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹小行星渲染与输入层：飞船运动、子弹、碰撞、分裂与波次都在 C# (AsteroidsGame)，
// 这里负责星空、飞船、小行星、子弹的绘制，以及键盘/指针到控制指令的映射。

const BOARD_W = 560;
const BOARD_H = 420;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null,
    prevStatus: 'ready',
    prevScore: 0,
    prevLives: 3,
    stars: []
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.prevStatus = 'ready';
    view.prevScore = 0;
    view.prevLives = 3;

    if (view.stars.length === 0) {
        let seed = 1337;
        const rand = () => {
            seed = (seed * 9301 + 49297) % 233280;
            return seed / 233280;
        };
        for (let i = 0; i < 90; i++) {
            view.stars.push({
                x: rand() * BOARD_W,
                y: rand() * BOARD_H,
                r: 0.6 + rand() * 1.4,
                a: 0.2 + rand() * 0.55,
                phase: rand() * Math.PI * 2
            });
        }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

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
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('asteroids.best');
}

export function saveBest(best) {
    saveNumber('asteroids.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'shoot':
            playTone({ from: 880, to: 420, duration: 0.06, volume: 0.016 });
            break;
        case 'boom':
            playTone({ from: 260, to: 90, duration: 0.12, volume: 0.034 });
            break;
        case 'hit':
            playTone({ from: 190, to: 60, duration: 0.3, volume: 0.048 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
            break;
        case 'pause':
            playTone({ from: 520, to: 380, duration: 0.08, volume: 0.022 });
            break;
        case 'over':
            playTone({ from: 320, to: 70, duration: 0.45, volume: 0.05 });
            break;
        default:
            break;
    }
}

function loop(timestamp) {
    if (view.disposed) return;
    if (!view.dotNet) { requestAnimationFrame(loop); return; }

    view.dotNet
        .invokeMethodAsync('OnFrame', timestamp)
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) requestAnimationFrame(loop);
        });
}

function resize() {
    if (!view.canvas) return;

    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);

    if (view.lastFrame) render(view.lastFrame);
}

function render(frame) {
    if (!view.ctx || !frame) return;

    if (frame.status !== view.prevStatus) {
        const previous = view.prevStatus;
        view.prevStatus = frame.status;
        if (frame.status === 'playing' && (previous === 'ready' || previous === 'over')) {
            view.prevScore = frame.score;
            view.prevLives = frame.lives;
            playSound('start');
        } else if (frame.status === 'paused') {
            playSound('pause');
        } else if (frame.status === 'over') {
            playSound('over');
        }
    }

    if (frame.status === 'playing') {
        if (frame.score > view.prevScore) playSound('boom');
        if (frame.lives < view.prevLives) playSound('hit');
        view.prevScore = frame.score;
        view.prevLives = frame.lives;
    }

    view.lastFrame = frame;
    draw(frame);
}

function pseudo(seed, k) {
    const v = Math.sin(seed * 0.017 + k * 12.9898) * 43758.5453;
    return v - Math.floor(v);
}

function draw(frame) {
    const ctx = view.ctx;
    const now = performance.now();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    ctx.fillStyle = '#02050c';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const bg = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, 20, BOARD_W / 2, BOARD_H / 2, 360);
    bg.addColorStop(0, '#0a1830');
    bg.addColorStop(1, '#03060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 星空
    view.stars.forEach(star => {
        const twinkle = 0.65 + 0.35 * Math.sin(now * 0.002 + star.phase);
        ctx.globalAlpha = star.a * twinkle;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;

    // 小行星
    (frame.asteroids || []).forEach(a => {
        const vertices = 8 + (Math.abs(a.seed) % 3);
        const colors = ['#f0abfc', '#c084fc', '#a78bfa'];
        const color = colors[a.size] || '#c084fc';
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < vertices; k++) {
            const ang = a.angle + (k / vertices) * Math.PI * 2;
            const radius = a.r * (0.76 + 0.28 * pseudo(a.seed, k));
            const px = a.x + Math.cos(ang) * radius;
            const py = a.y + Math.sin(ang) * radius;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(a.x - a.r * 0.2, a.y - a.r * 0.16, a.r * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    });

    // 子弹
    (frame.bullets || []).forEach(b => {
        ctx.save();
        ctx.shadowColor = '#67e8f9';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // 飞船
    if (frame.status !== 'over') {
        let alpha = 1;
        if (frame.invulnerable > 0) {
            alpha = 0.35 + 0.55 * (Math.sin(now * 0.022) > 0 ? 1 : 0);
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(frame.shipX, frame.shipY);
        ctx.rotate(frame.shipAngle);

        if (frame.thrust && frame.status === 'playing') {
            ctx.save();
            ctx.shadowColor = '#fbbf24';
            ctx.shadowBlur = 16;
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.moveTo(-8, -4.5);
            ctx.lineTo(-22 - Math.sin(now * 0.05) * 3, 0);
            ctx.lineTo(-8, 4.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        ctx.save();
        ctx.shadowColor = 'rgba(34, 211, 238, 0.9)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(8, 28, 44, 0.92)';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-10, -9);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.arc(2, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // 边界描边
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, BOARD_W - 2, BOARD_H - 2);

    ctx.restore();
}

const KEY_TO_CONTROL = {
    arrowleft: 'left',
    a: 'left',
    arrowright: 'right',
    d: 'right',
    arrowup: 'thrust',
    w: 'thrust',
    ' ': 'fire',
    j: 'fire',
    x: 'fire'
};

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;

    event.preventDefault();
    if (frame.status === 'playing') {
        send('shoot');
        playSound('shoot');
    } else if (frame.status === 'paused') {
        send('resume');
    }
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

    const key = event.key.toLowerCase();
    const frame = view.lastFrame;

    if (key === 'escape' || key === 'p') {
        event.preventDefault();
        send('pause');
        return;
    }

    if (key === 'r') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (key === 'enter') {
        if (frame && frame.status !== 'playing') {
            event.preventDefault();
            send(frame.status === 'paused' ? 'resume' : 'start');
        }
        return;
    }

    if (key in KEY_TO_CONTROL) {
        if (!frame || frame.status !== 'playing') {
            return;
        }

        event.preventDefault();
        if (event.repeat) return;
        const control = KEY_TO_CONTROL[key];
        send(`input:${control}:1`);
        if (control === 'fire') playSound('shoot');
    }
}

function onKeyUp(event) {
    const key = event.key.toLowerCase();
    if (!(key in KEY_TO_CONTROL)) return;
    event.preventDefault();
    send(`input:${KEY_TO_CONTROL[key]}:0`);
}

function onBlur() {
    send('input:reset');
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
