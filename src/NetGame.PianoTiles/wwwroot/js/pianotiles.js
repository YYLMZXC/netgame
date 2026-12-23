// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹钢琴块渲染与输入层：下落、生成与判定都在 C# (PianoTilesGame)，
// 这里只负责把排快照画出来，并把点击/按键换算成车道。

const BOARD_W = 520;
const BOARD_H = 560;
const LANES = 4;
const ROW_H = 140;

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
    flash: null,
    ripple: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.prevStatus = 'ready';
    view.flash = null;
    view.ripple = null;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.flash = null;
    view.ripple = null;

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
    return loadNumber('pianotiles.best');
}

export function saveBest(best) {
    saveNumber('pianotiles.best', best);
}

const TONES = [523.25, 587.33, 659.25, 783.99]; // C5 D5 E5 G5

export function playSound(kind) {
    switch (kind) {
        case 'tap': {
            const f = TONES[Math.floor(Math.random() * TONES.length)];
            playTone({ from: f, to: f * 1.01, duration: 0.09, volume: 0.05 });
            break;
        }
        case 'miss':
            playTone({ from: 220, to: 110, duration: 0.22, volume: 0.05 });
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
    if (view.lastFrame) render(view.lastFrame);
}

function render(frame) {
    if (!view.ctx || !frame) return;
    if (frame.status !== view.prevStatus) {
        if (frame.status === 'over') view.flash = { time: performance.now() };
    }
    view.prevStatus = frame.status;
    view.lastFrame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bg.addColorStop(0, '#061226');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    const laneW = BOARD_W / LANES;

    // 排
    (frame.rows || []).forEach(row => {
        const y = row.y;
        for (let l = 0; l < LANES; l++) {
            const x = l * laneW;
            const isBlack = l === row.blackLane;
            ctx.save();
            if (row.tapped) ctx.globalAlpha = 0.28;
            if (isBlack) {
                ctx.shadowColor = 'rgba(125, 211, 252, 0.65)';
                ctx.shadowBlur = 14;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(x + 2, y + 2, laneW - 4, ROW_H - 4);
                ctx.strokeStyle = '#7dd3fc';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x + 2, y + 2, laneW - 4, ROW_H - 4);
            } else {
                ctx.fillStyle = (l % 2 === 0) ? 'rgba(148,163,184,0.08)' : 'rgba(148,163,184,0.12)';
                ctx.fillRect(x, y, laneW, ROW_H);
            }
            ctx.restore();
        }
    });

    // 车道分隔线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    for (let l = 1; l < LANES; l++) {
        ctx.beginPath();
        ctx.moveTo(l * laneW, 0);
        ctx.lineTo(l * laneW, BOARD_H);
        ctx.stroke();
    }

    // 底线
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, BOARD_H);
    ctx.lineTo(BOARD_W, BOARD_H);
    ctx.stroke();

    // 点击涟漪
    if (view.ripple) {
        const age = performance.now() - view.ripple.time;
        if (age < 280) {
            const t = age / 280;
            ctx.strokeStyle = `rgba(125, 211, 252, ${1 - t})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(view.ripple.x, view.ripple.y, 6 + t * 26, 0, Math.PI * 2);
            ctx.stroke();
        } else {
            view.ripple = null;
        }
    }

    // 分数
    ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
    ctx.font = '700 22px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${frame.score}`, 12, 12);

    ctx.restore();

    if (view.flash) {
        const age = performance.now() - view.flash.time;
        if (age < 320) {
            ctx.fillStyle = `rgba(248, 113, 113, ${(1 - age / 320) * 0.4})`;
            ctx.fillRect(0, 0, view.width, view.height);
        } else {
            view.flash = null;
        }
    }
}

function laneFromEvent(event) {
    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const bx = (x - ox) / scale;
    const laneW = BOARD_W / LANES;
    const lane = Math.floor(bx / laneW);
    return lane < 0 || lane >= LANES ? -1 : lane;
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;

    if (frame.status !== 'playing') {
        send('start');
        return;
    }

    const lane = laneFromEvent(event);
    if (lane < 0) return;

    view.ripple = {
        x: (event.clientX - view.canvas.getBoundingClientRect().left - (view.width - BOARD_W * Math.min(view.width / BOARD_W, view.height / BOARD_H)) / 2) / Math.min(view.width / BOARD_W, view.height / BOARD_H),
        y: (event.clientY - view.canvas.getBoundingClientRect().top - (view.height - BOARD_H * Math.min(view.width / BOARD_W, view.height / BOARD_H)) / 2) / Math.min(view.width / BOARD_W, view.height / BOARD_H),
        time: performance.now()
    };

    view.dotNet
        .invokeMethodAsync('OnTap', lane)
        .then(f => { view.lastFrame = f; })
        .catch(() => {});

    window.focus();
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
    if (['1', '2', '3', '4'].includes(event.key)) {
        event.preventDefault();
        const frame = view.lastFrame;
        if (frame && frame.status !== 'playing') {
            send('start');
            return;
        }
        send(`lane${event.key}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
