// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹二十一点的渲染与输入层：发牌、补牌、爆点与比大小都在 C# (BlackjackGame)，
// 这里只负责牌面、点数与状态文案，以及 H/S/R 按键映射。

const BOARD_W = 520;
const BOARD_H = 540;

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
    return loadNumber('blackjack.best');
}

export function saveBest(best) {
    saveNumber('blackjack.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'card':
            playTone({ from: 520, to: 380, duration: 0.06, volume: 0.02 });
            break;
        case 'win':
            playTone({ from: 560, to: 1120, duration: 0.28, volume: 0.045 });
            break;
        case 'lose':
            playTone({ from: 320, to: 150, duration: 0.26, volume: 0.034 });
            break;
        case 'push':
            playTone({ from: 460, to: 460, duration: 0.16, volume: 0.028 });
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

    const cardW = 66;
    const cardH = 92;
    const gap = 8;

    // 庄家
    drawLabel(ctx, '庄家', frame.revealed ? frame.dealerFullTotal : frame.dealerTotal, 48);
    drawHand(ctx, frame.dealerCards, 76, cardW, cardH, gap, frame.revealed);

    // 分隔
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 300);
    ctx.lineTo(BOARD_W - 40, 300);
    ctx.stroke();

    // 玩家
    drawLabel(ctx, '你', frame.playerTotal, 344);
    drawHand(ctx, frame.playerCards, 372, cardW, cardH, gap, true);

    // 状态提示
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let tip = '按 Enter 开始发牌';
    let color = 'rgba(226, 240, 247, 0.7)';
    if (frame.status === 'playing') {
        if (frame.playerTotal === 21) {
            tip = '二十一点！可以停牌';
            color = '#fbbf24';
        } else {
            tip = 'H 要牌 · S 停牌';
        }
    } else if (frame.status === 'won') {
        tip = '你赢了';
        color = '#4ade80';
    } else if (frame.status === 'lost') {
        tip = frame.playerTotal > 21 ? '爆牌了' : '庄家更大';
        color = '#f87171';
    } else if (frame.status === 'push') {
        tip = '平局，连胜保留';
        color = '#fbbf24';
    }

    ctx.fillStyle = color;
    ctx.font = '700 19px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(tip, BOARD_W / 2, 512);

    ctx.restore();
}

function drawLabel(ctx, name, total, y) {
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226, 240, 247, 0.66)';
    ctx.font = '600 14px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(name, 40, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a5f3fc';
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillText(String(total), BOARD_W - 40, y);
}

function drawHand(ctx, cards, y, cardW, cardH, gap, revealed) {
    const totalW = cards.length * cardW + Math.max(0, cards.length - 1) * gap;
    let x = (BOARD_W - totalW) / 2;

    cards.forEach((card, index) => {
        const hidden = index === 1 && !revealed;
        drawCard(ctx, x, y, cardW, cardH, card, hidden);
        x += cardW + gap;
    });
}

function drawCard(ctx, x, y, w, h, card, hidden) {
    ctx.save();

    if (hidden) {
        const back = ctx.createLinearGradient(x, y, x + w, y + h);
        back.addColorStop(0, '#0b2b3d');
        back.addColorStop(1, '#123f5a');
        ctx.fillStyle = back;
        roundRect(ctx, x, y, w, h, 9);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
        ctx.lineWidth = 1;
        ctx.save();
        roundRect(ctx, x, y, w, h, 9);
        ctx.clip();
        for (let i = -h; i < w; i += 9) {
            ctx.beginPath();
            ctx.moveTo(x + Math.max(0, i), y + Math.max(0, -i));
            ctx.lineTo(x + Math.min(w, i + h), y + Math.min(h, h - i));
            ctx.stroke();
        }

        ctx.restore();
    } else {
        ctx.fillStyle = '#eef4f8';
        roundRect(ctx, x, y, w, h, 9);
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const color = card.red ? '#dc2626' : '#0f172a';
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = '700 17px "Segoe UI", sans-serif';
        ctx.fillText(card.label, x + 7, y + 6);

        ctx.font = '600 14px "Segoe UI", sans-serif';
        ctx.fillText(card.suit, x + 8, y + 24);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 34px "Segoe UI", sans-serif';
        ctx.fillText(card.suit, x + w / 2, y + h / 2 + 6);

        ctx.save();
        ctx.translate(x + w - 8, y + h - 6);
        ctx.rotate(Math.PI);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = '700 15px "Segoe UI", sans-serif';
        ctx.fillText(card.label, 0, 0);
        ctx.restore();
    }

    ctx.restore();
}

function onPointerDown() {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    const status = view.lastFrame.status;
    if (status === 'ready' || status === 'won' || status === 'lost' || status === 'push') {
        send('start');
    } else if (status === 'playing') {
        send('hit');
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
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key === 'h') {
        event.preventDefault();
        send('hit');
    } else if (key === 's') {
        event.preventDefault();
        send('stand');
    } else if (key === 'Escape' || key === 'r') {
        event.preventDefault();
        send('restart');
    } else if (key === 'Enter') {
        event.preventDefault();
        send(frame && frame.status === 'playing' ? 'stand' : 'start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
