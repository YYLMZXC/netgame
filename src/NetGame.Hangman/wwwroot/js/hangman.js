// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹吊死鬼渲染层：抽词与判定在 C# (HangmanGame)，这里按 wrongCount 画出绞刑架与小人，
// 并把键盘字母转成 guess 指令。

const BOARD_W = 400;
const BOARD_H = 300;

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    lastFrame: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    fetchFrame();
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
    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('hangman.best');
}

export function saveBest(best) {
    saveNumber('hangman.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'hit':
            playTone({ from: 660, to: 990, duration: 0.1, volume: 0.04 });
            break;
        case 'miss':
            playTone({ from: 300, to: 180, duration: 0.14, volume: 0.04 });
            break;
        case 'next':
            playTone({ from: 523, to: 1046, duration: 0.18, volume: 0.04 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
            break;
        default:
            break;
    }
}

function loop() {
    if (view.disposed) return;
    render(view.lastFrame);
    requestAnimationFrame(loop);
}

function fetchFrame() {
    if (!view.dotNet) return;
    view.dotNet.invokeMethodAsync('OnFrame').then(f => { view.lastFrame = f; }).catch(() => {});
}

function resize() {
    if (!view.canvas) return;
    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);
}

function render(frame) {
    const ctx = view.ctx;
    if (!ctx) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const bg = ctx.createLinearGradient(0, 0, 0, view.height);
    bg.addColorStop(0, '#061226');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    drawGallows(ctx, frame ? frame.wrongCount : 0, frame ? frame.status : 'ready');
    ctx.restore();
}

function drawGallows(ctx, wrong, status) {
    const isDead = status === 'lost';
    const stroke = isDead ? '#f87171' : '#7dd3fc';
    const glow = isDead ? 'rgba(248, 113, 113, 0.5)' : 'rgba(125, 211, 252, 0.5)';

    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.fillStyle = stroke;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;

    // 底座
    ctx.beginPath();
    ctx.moveTo(90, 260);
    ctx.lineTo(200, 260);
    ctx.stroke();
    // 立柱
    ctx.beginPath();
    ctx.moveTo(120, 260);
    ctx.lineTo(120, 50);
    ctx.stroke();
    // 横梁
    ctx.beginPath();
    ctx.moveTo(120, 50);
    ctx.lineTo(230, 50);
    ctx.stroke();
    // 绳子
    ctx.beginPath();
    ctx.moveTo(230, 50);
    ctx.lineTo(230, 82);
    ctx.stroke();

    // 小人部件
    if (wrong >= 1) {
        ctx.beginPath();
        ctx.arc(230, 100, 18, 0, Math.PI * 2);
        ctx.stroke();
        // 眼睛
        if (isDead) {
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(222, 95); ctx.lineTo(238, 95);
            ctx.moveTo(222, 105); ctx.lineTo(238, 105);
            ctx.stroke();
        }
    }
    if (wrong >= 2) {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(230, 118);
        ctx.lineTo(230, 170);
        ctx.stroke();
    }
    if (wrong >= 3) {
        ctx.beginPath();
        ctx.moveTo(230, 132);
        ctx.lineTo(205, 152);
        ctx.stroke();
    }
    if (wrong >= 4) {
        ctx.beginPath();
        ctx.moveTo(230, 132);
        ctx.lineTo(255, 152);
        ctx.stroke();
    }
    if (wrong >= 5) {
        ctx.beginPath();
        ctx.moveTo(230, 170);
        ctx.lineTo(210, 200);
        ctx.stroke();
    }
    if (wrong >= 6) {
        ctx.beginPath();
        ctx.moveTo(230, 170);
        ctx.lineTo(250, 200);
        ctx.stroke();
    }

    ctx.restore();

    // 命数提示
    ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`剩余 ${Math.max(0, 6 - wrong)} 命`, 16, 16);
}

function onPointerDown() {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;
    if (frame.status === 'ready' || frame.status === 'lost') {
        send('start');
    } else if (frame.status === 'won') {
        send('next');
    }
}

function onContextMenu(event) {
    event.preventDefault();
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        send('start');
        return;
    }
    if (event.key === 'Enter') {
        event.preventDefault();
        const f = view.lastFrame;
        if (f && f.status === 'won') send('next');
        else send('start');
        return;
    }
    const k = event.key;
    if (k.length === 1 && /^[a-zA-Z]$/.test(k)) {
        event.preventDefault();
        send(`guess:${k.toUpperCase()}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).then(() => fetchFrame()).catch(() => {});
}
