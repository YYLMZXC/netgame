// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹节拍渲染与输入层：谱面、时间推进、判定和计分都在 C# (NeonBeatGame)，
// 这里负责画四轨音符、判定线、按键提示与判定反馈，并把点击/键盘映射到轨道。

const BOARD_W = 560;
const BOARD_H = 420;
const LANES = 4;
const LANE_W = BOARD_W / LANES;
const HIT_LINE_Y = 360;
const APPROACH_TIME = 1.55;
const PIXELS_PER_SECOND = HIT_LINE_Y / APPROACH_TIME;
const NOTE_H = 30;

const LANE_COLORS = ['#22d3ee', '#a78bfa', '#fb7185', '#fbbf24'];
const KEY_LABELS = ['D', 'F', 'J', 'K'];
const KEY_SUBS = ['1', '2', '3', '4'];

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
    dragging: false,
    prevJudgeSerial: 0,
    prevStatus: 'ready',
    laneFlash: [0, 0, 0, 0],
    popup: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.prevJudgeSerial = 0;
    view.prevStatus = 'ready';
    view.laneFlash = [0, 0, 0, 0];
    view.popup = null;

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
    view.popup = null;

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
    return loadNumber('neonbeat.best');
}

export function saveBest(best) {
    saveNumber('neonbeat.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'perfect':
            playTone({ from: 880, to: 1320, duration: 0.08, volume: 0.038 });
            break;
        case 'great':
            playTone({ from: 740, to: 990, duration: 0.07, volume: 0.032 });
            break;
        case 'good':
            playTone({ from: 620, to: 740, duration: 0.06, volume: 0.026 });
            break;
        case 'empty':
            playTone({ from: 210, to: 120, duration: 0.08, volume: 0.022 });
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

    if (frame.judgeSerial !== view.prevJudgeSerial) {
        view.prevJudgeSerial = frame.judgeSerial;
        if (frame.lastLane >= 0 && frame.lastLane < LANES) {
            const judge = frame.judge || 'empty';
            const color = judge === 'perfect' ? '#67e8f9'
                : judge === 'great' ? '#86efac'
                    : judge === 'good' ? '#fde68a' : '#94a3b8';
            const text = judge === 'perfect' ? '完美！'
                : judge === 'great' ? '优秀'
                    : judge === 'good' ? '不错' : '空拍';
            view.laneFlash[frame.lastLane] = performance.now();
            view.popup = {
                text,
                color,
                lane: frame.lastLane,
                time: performance.now()
            };
        }
    }

    if (frame.status !== view.prevStatus) {
        if (frame.status === 'playing') {
            view.prevJudgeSerial = frame.judgeSerial || 0;
            view.laneFlash = [0, 0, 0, 0];
            view.popup = null;
        }
        view.prevStatus = frame.status;
    }

    view.lastFrame = frame;
    draw(frame);
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function draw(frame) {
    const ctx = view.ctx;
    const now = performance.now();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;

    ctx.fillStyle = '#030814';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bg.addColorStop(0, '#071226');
    bg.addColorStop(0.7, '#050b17');
    bg.addColorStop(1, '#02040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // 四轨背景
    for (let lane = 0; lane < LANES; lane++) {
        const x = lane * LANE_W;
        const laneGradient = ctx.createLinearGradient(0, 0, 0, BOARD_H);
        laneGradient.addColorStop(0, 'rgba(15, 31, 54, 0.25)');
        laneGradient.addColorStop(0.82, `${LANE_COLORS[lane]}18`);
        laneGradient.addColorStop(1, `${LANE_COLORS[lane]}30`);
        ctx.fillStyle = laneGradient;
        ctx.fillRect(x, 0, LANE_W, BOARD_H);

        if (lane > 0) {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, BOARD_H);
            ctx.stroke();
        }
    }

    // 进度条
    const barW = 240;
    const barX = (BOARD_W - barW) / 2;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    roundRect(ctx, barX, 10, barW, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, barX, 10, Math.max(2, barW * (frame.progress || 0)), 5, 2.5);
    ctx.fill();

    // 连击背景字
    if (frame.combo >= 3) {
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '800 54px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${frame.combo} COMBO`, BOARD_W / 2, 150);
        ctx.restore();
    }

    // 判定线
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(8, HIT_LINE_Y);
    ctx.lineTo(BOARD_W - 8, HIT_LINE_Y);
    ctx.stroke();
    ctx.restore();

    // 轨道命中闪光
    for (let lane = 0; lane < LANES; lane++) {
        const age = now - view.laneFlash[lane];
        if (age < 240) {
            const alpha = (1 - age / 240) * 0.26;
            const x = lane * LANE_W;
            const flashGradient = ctx.createLinearGradient(0, HIT_LINE_Y - 100, 0, HIT_LINE_Y);
            flashGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
            flashGradient.addColorStop(1, LANE_COLORS[lane]);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = flashGradient;
            ctx.fillRect(x + 2, HIT_LINE_Y - 100, LANE_W - 4, 100);
            ctx.restore();
        }
    }

    // 音符
    (frame.notes || []).forEach(note => {
        const y = HIT_LINE_Y - (note.time - frame.time) * PIXELS_PER_SECOND;
        if (y < -NOTE_H || y > BOARD_H + NOTE_H) return;

        const x = note.lane * LANE_W + 10;
        const w = LANE_W - 20;
        const color = LANE_COLORS[note.lane] || '#38bdf8';

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = color;
        roundRect(ctx, x, y - NOTE_H / 2, w, NOTE_H, 9);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        roundRect(ctx, x + 7, y - NOTE_H / 2 + 4, w - 14, 5, 2.5);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.2;
        roundRect(ctx, x + 1, y - NOTE_H / 2 + 1, w - 2, NOTE_H - 2, 8);
        ctx.stroke();
        ctx.restore();
    });

    // 键位提示
    for (let lane = 0; lane < LANES; lane++) {
        const cx = lane * LANE_W + LANE_W / 2;
        const color = LANE_COLORS[lane];
        ctx.save();
        ctx.fillStyle = 'rgba(5, 12, 24, 0.85)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        roundRect(ctx, cx - 22, HIT_LINE_Y + 18, 44, 30, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = '700 17px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(KEY_LABELS[lane], cx, HIT_LINE_Y + 33);

        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.fillText(KEY_SUBS[lane], cx + 17, HIT_LINE_Y + 43);
        ctx.restore();
    }

    // 判定浮字
    if (view.popup) {
        const age = now - view.popup.time;
        if (age < 520) {
            const t = age / 520;
            const cx = view.popup.lane * LANE_W + LANE_W / 2;
            ctx.save();
            ctx.globalAlpha = 1 - t;
            ctx.fillStyle = view.popup.color;
            ctx.font = '800 24px "Segoe UI", "PingFang SC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = view.popup.color;
            ctx.shadowBlur = 12;
            ctx.fillText(view.popup.text, cx, HIT_LINE_Y - 54 - t * 26);
            ctx.restore();
        } else {
            view.popup = null;
        }
    }

    // 边界描边
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, BOARD_W - 2, BOARD_H - 2);

    ctx.restore();
}

function laneFromX(clientX) {
    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const bx = ((clientX - rect.left) - ox) / scale;
    const lane = Math.floor(bx / LANE_W);
    return lane >= 0 && lane < LANES ? lane : -1;
}

function sendTap(lane) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet
        .invokeMethodAsync('OnTap', lane)
        .then(frame => {
            if (frame) render(frame);
        })
        .catch(() => { /* 组件销毁时静默忽略 */ });
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (!frame) return;

    event.preventDefault();
    if (frame.status !== 'playing') {
        send('start');
        return;
    }

    const lane = laneFromX(event.clientX);
    if (lane >= 0) sendTap(lane);
}

function onContextMenu(event) {
    event.preventDefault();
}

const KEY_TO_LANE = {
    d: 0, f: 1, j: 2, k: 3,
    '1': 0, '2': 1, '3': 2, '4': 3
};

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

    const frame = view.lastFrame;

    if (event.key === 'Escape' || event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (!frame) return;

    if (frame.status !== 'playing') {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            send('start');
        }
        return;
    }

    const key = event.key.toLowerCase();
    if (key in KEY_TO_LANE) {
        event.preventDefault();
        if (event.repeat) return;
        sendTap(KEY_TO_LANE[key]);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
