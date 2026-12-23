// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹游艇骰子渲染与输入层：掷骰、锁定、计分都在 C# (YahtzeeGame)，
// 这里只画五颗骰子，并把点击/按键转成 roll / hold 指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    frame: null,
    rollAnim: 0,
    lastRollSignature: ''
};

const FIELD_W = 500;
const FIELD_H = 120;
const DIE_SIZE = 72;
const DIE_GAP = (FIELD_W - DIE_SIZE * 5) / 6;

// 各点数的骰点布局（相对中心，单位半径比例）
const PIPS = {
    1: [[0, 0]],
    2: [[-0.5, -0.5], [0.5, 0.5]],
    3: [[-0.5, -0.5], [0, 0], [0.5, 0.5]],
    4: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
    5: [[-0.5, -0.5], [0.5, -0.5], [0, 0], [-0.5, 0.5], [0.5, 0.5]],
    6: [[-0.5, -0.55], [0.5, -0.55], [-0.5, 0], [0.5, 0], [-0.5, 0.55], [0.5, 0.55]]
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.frame = null;
    view.rollAnim = 0;
    view.lastRollSignature = '';

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.frame = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('yahtzee.best');
}

export function saveBest(best) {
    saveNumber('yahtzee.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'roll':
            playTone({ from: 220, to: 440, duration: 0.09, volume: 0.035, type: 'square' });
            break;
        case 'hold':
            playTone({ from: 660, to: 880, duration: 0.05, volume: 0.025 });
            break;
        case 'score':
            playTone({ from: 520, to: 1040, duration: 0.12, volume: 0.04 });
            break;
        case 'yahtzee':
            playTone({ from: 660, to: 1980, duration: 0.4, volume: 0.055 });
            break;
        case 'finish':
            playTone({ from: 440, to: 1320, duration: 0.35, volume: 0.05 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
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
        .catch(() => {})
        .finally(() => { if (!view.disposed) requestAnimationFrame(loop); });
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
    const signature = frame.dice.join(',') + '|' + frame.hasRolled;
    if (signature !== view.lastRollSignature && frame.hasRolled) {
        view.rollAnim = 1;
    }
    view.lastRollSignature = signature;
    view.frame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / FIELD_W, view.height / FIELD_H);
    const ox = (view.width - FIELD_W * scale) / 2;
    const oy = (view.height - FIELD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const grd = ctx.createLinearGradient(0, 0, 0, FIELD_H);
    grd.addColorStop(0, '#0a1430');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    if (view.rollAnim > 0) {
        view.rollAnim = Math.max(0, view.rollAnim - 0.06);
    }

    for (let i = 0; i < 5; i++) {
        const x = DIE_GAP + i * (DIE_SIZE + DIE_GAP);
        const y = (FIELD_H - DIE_SIZE) / 2;
        const held = frame.held[i];
        const value = frame.dice[i];
        const wobble = view.rollAnim > 0 && !held ? Math.sin(view.rollAnim * 22 + i) * 4 * view.rollAnim : 0;
        drawDie(ctx, x, y + wobble, DIE_SIZE, value, held, frame.hasRolled);
    }

    ctx.restore();
}

function drawDie(ctx, x, y, size, value, held, rolled) {
    ctx.save();

    const edge = held ? '#fbbf24' : '#38bdf8';
    ctx.shadowColor = edge;
    ctx.shadowBlur = held ? 18 : 10;
    const g = ctx.createLinearGradient(x, y, x, y + size);
    g.addColorStop(0, held ? '#2b2410' : '#101d33');
    g.addColorStop(1, held ? '#171204' : '#081222');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, size, size, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = held ? 'rgba(251, 191, 36, 0.85)' : 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 2;
    roundRect(ctx, x + 1, y + 1, size - 2, size - 2, 11);
    ctx.stroke();

    if (!rolled || value < 1) {
        ctx.fillStyle = 'rgba(128, 149, 169, 0.6)';
        ctx.font = '26px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', x + size / 2, y + size / 2 + 1);
        ctx.restore();
        return;
    }

    const cx = x + size / 2;
    const cy = y + size / 2;
    const spread = size * 0.27;
    const pipR = size * 0.085;
    ctx.fillStyle = held ? '#fde68a' : '#a5f3fc';
    ctx.shadowColor = held ? '#fbbf24' : '#22d3ee';
    ctx.shadowBlur = 6;
    for (const [px, py] of PIPS[value]) {
        ctx.beginPath();
        ctx.arc(cx + px * spread * 2 * 0.5 + px * spread, cy + py * spread * 2 * 0.5 + py * spread, pipR, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.shadowBlur = 0;

    if (held) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '10px "Segoe UI", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('保留', cx, y + size + 12);
    }

    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    if (event.key === ' ' || event.key === 'Enter' || event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        send('start');
    } else if (event.key >= '1' && event.key <= '5') {
        event.preventDefault();
        send(`hold:${Number(event.key) - 1}`);
    } else if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function onPointerDown(event) {
    event.preventDefault();
    const frame = view.frame;
    if (!frame || !frame.hasRolled) return;
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD_W, rect.height / FIELD_H);
    const ox = (rect.width - FIELD_W * scale) / 2;
    const x = (event.clientX - rect.left - ox) / scale;
    for (let i = 0; i < 5; i++) {
        const dieX = DIE_GAP + i * (DIE_SIZE + DIE_GAP);
        if (x >= dieX && x <= dieX + DIE_SIZE) {
            send(`hold:${i}`);
            return;
        }
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
