// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹猜拳的渲染与输入层：判定、比分、连胜与电脑出拳都在 C# (RpsGame)，
// 这里只负责手势图形、比分点、回合历史与按键映射。

const BOARD_W = 520;
const BOARD_H = 480;

const NAMES = ['石头', '剪刀', '布'];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    lastFrame: null,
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
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);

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

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('rps.best');
}

export function saveBest(best) {
    saveNumber('rps.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'win':
            playTone({ from: 560, to: 1040, duration: 0.22, volume: 0.04 });
            break;
        case 'lose':
            playTone({ from: 320, to: 160, duration: 0.22, volume: 0.03 });
            break;
        case 'draw':
            playTone({ from: 440, to: 440, duration: 0.12, volume: 0.026 });
            break;
        default:
            playTone({ from: 470, to: 720, duration: 0.14, volume: 0.03 });
            break;
    }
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
        .invokeMethodAsync('OnFrame', timestamp)
        .then(render)
        .catch(() => { /* 组件销毁时静默忽略 */ })
        .finally(() => {
            if (!view.disposed) {
                requestAnimationFrame(loop);
            }
        });
}

function resize() {
    if (!view.canvas) {
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);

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
    const width = view.width;
    const height = view.height;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#08131f');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 两块手势面板
    drawPanel(ctx, 34, 96, 172, 190, '你', frame.playerWins, frame.lastPlayer, 'rgba(34, 211, 238, 0.5)', '#a5f3fc');
    drawPanel(ctx, 314, 96, 172, 190, '电脑', frame.cpuWins, frame.lastCpu, 'rgba(244, 114, 182, 0.45)', '#fbcfe8');

    // 中间 VS 与结果
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(226, 240, 247, 0.35)';
    ctx.font = '700 22px "Segoe UI", sans-serif';
    ctx.fillText('VS', 260, 176);

    let result = '出手吧';
    let color = 'rgba(226, 240, 247, 0.7)';
    if (frame.lastOutcome === 'win') {
        result = '这回合你赢';
        color = '#4ade80';
    } else if (frame.lastOutcome === 'lose') {
        result = '这回合你输';
        color = '#f87171';
    } else if (frame.lastOutcome === 'draw') {
        result = '平局';
        color = '#fbbf24';
    }

    if (frame.status === 'won') {
        result = '这场你赢了';
        color = '#4ade80';
    } else if (frame.status === 'lost') {
        result = '这场电脑赢了';
        color = '#f87171';
    }

    ctx.fillStyle = color;
    ctx.font = '700 19px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(result, 260, 230);

    // 连胜
    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(`连胜 ${frame.streak} · 最佳 ${frame.best}`, 260, 258);

    // 回合历史
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText('最近回合', 46, 326);

    const history = frame.history.slice(-12);
    history.forEach((round, index) => {
        const x = 46 + index * 34;
        const y = 344;
        ctx.save();
        ctx.fillStyle = round.outcome === 'win'
            ? 'rgba(74, 222, 128, 0.2)'
            : round.outcome === 'lose'
                ? 'rgba(248, 113, 113, 0.2)'
                : 'rgba(251, 191, 36, 0.16)';
        ctx.strokeStyle = round.outcome === 'win'
            ? 'rgba(74, 222, 128, 0.7)'
            : round.outcome === 'lose'
                ? 'rgba(248, 113, 113, 0.7)'
                : 'rgba(251, 191, 36, 0.6)';
        ctx.lineWidth = 1.2;
        roundRect(ctx, x, y, 28, 28, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = round.outcome === 'win'
            ? '#4ade80'
            : round.outcome === 'lose'
                ? '#f87171'
                : '#fbbf24';
        ctx.font = '700 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(NAMES[round.player]?.[0] ?? '?', x + 14, y + 14);
        ctx.restore();
    });

    // 提示
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('先赢三局 · 1 石头 / 2 剪刀 / 3 布', 260, 420);

    ctx.restore();
}

function drawPanel(ctx, x, y, w, h, label, score, move, stroke, accent) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 22, 36, 0.82)';
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 240, 247, 0.7)';
    ctx.font = '600 14px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + 24);

    // 比分点
    for (let i = 0; i < 3; i++) {
        const cx = x + w / 2 - 18 + i * 18;
        const cy = y + 46;
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        if (i < score) {
            ctx.fillStyle = accent;
            ctx.fill();
        } else {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }
    }

    if (move >= 0) {
        drawHand(ctx, x + w / 2, y + 120, 34, move, accent);
    } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.font = '700 28px "Segoe UI", sans-serif';
        ctx.fillText('?', x + w / 2, y + 118);
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(move >= 0 ? NAMES[move] : '等待出拳', x + w / 2, y + 170);

    ctx.restore();
}

function drawHand(ctx, cx, cy, size, move, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';

    if (move === 0) {
        // 石头：带棱角的圆
        ctx.beginPath();
        ctx.arc(cx, cy, size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.28;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 14);
        ctx.lineTo(cx + 4, cy - 4);
        ctx.lineTo(cx - 6, cy + 10);
        ctx.stroke();
    } else if (move === 1) {
        // 剪刀：两把交叉的刀
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy - 20);
        ctx.lineTo(cx + 14, cy + 16);
        ctx.moveTo(cx + 18, cy - 20);
        ctx.lineTo(cx - 14, cy + 16);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - 16, cy + 18, 6, 0, Math.PI * 2);
        ctx.arc(cx + 16, cy + 18, 6, 0, Math.PI * 2);
        ctx.stroke();
    } else {
        // 布：一张纸
        ctx.globalAlpha = 0.2;
        roundRect(ctx, cx - 20, cy - 24, 40, 48, 5);
        ctx.fill();
        ctx.globalAlpha = 1;
        roundRect(ctx, cx - 20, cy - 24, 40, 48, 5);
        ctx.stroke();
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(cx - 12, cy + i * 10);
            ctx.lineTo(cx + 12, cy + i * 10);
            ctx.stroke();
        }
    }

    ctx.restore();
}

function onPointerDown() {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    if (view.lastFrame.status === 'ready' || view.lastFrame.status === 'won' || view.lastFrame.status === 'lost') {
        send('start');
    }

    window.focus();
}

function onContextMenu(event) {
    event.preventDefault();
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const frame = view.lastFrame;
    if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
        return;
    }

    if (!frame) {
        return;
    }

    if (frame.status === 'ready') {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            send('start');
        }

        return;
    }

    if (event.key === '1') {
        event.preventDefault();
        send('rock');
    } else if (event.key === '2') {
        event.preventDefault();
        send('scissors');
    } else if (event.key === '3') {
        event.preventDefault();
        send('paper');
    } else if (event.key === 'Enter') {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
