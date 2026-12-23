// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹 24 点渲染与输入层：发牌与表达式判定都在 C# (Math24Game)，
// 这里只负责画 4 张牌、输入行、提示与结果，以及把按键转成指令。

const BOARD_W = 520;
const BOARD_H = 440;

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
    return loadNumber('math24.best');
}

export function saveBest(best) {
    saveNumber('math24.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'type':
            playTone({ from: 660, to: 720, duration: 0.04, volume: 0.016 });
            break;
        case 'back':
            playTone({ from: 420, to: 340, duration: 0.05, volume: 0.016 });
            break;
        case 'reject':
            playTone({ from: 240, to: 170, duration: 0.09, volume: 0.024 });
            break;
        case 'wrong':
            playTone({ from: 380, to: 220, duration: 0.14, volume: 0.028 });
            break;
        case 'win':
            playTone({ from: 520, to: 1180, duration: 0.34, volume: 0.05 });
            break;
        case 'hint':
            playTone({ from: 540, to: 760, duration: 0.18, volume: 0.03 });
            break;
        case 'skip':
            playTone({ from: 700, to: 380, duration: 0.12, volume: 0.024 });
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

function cardFace(value) {
    if (value === 1) return 'A';
    if (value === 11) return 'J';
    if (value === 12) return 'Q';
    if (value === 13) return 'K';
    return String(value);
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#120a1f');
    bg.addColorStop(1, '#05030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 目标 24 徽章
    ctx.save();
    ctx.shadowColor = 'rgba(251, 191, 36, 0.5)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 26px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('= 24', BOARD_W / 2, 30);
    ctx.restore();

    // 4 张牌
    const cardW = 92;
    const cardH = 120;
    const gap = 18;
    const totalW = 4 * cardW + 3 * gap;
    const startX = (BOARD_W - totalW) / 2;
    const cardY = 56;

    (frame.hand || []).forEach((value, index) => {
        const x = startX + index * (cardW + gap);
        ctx.save();
        ctx.fillStyle = '#fdfcf7';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.shadowColor = 'rgba(192, 132, 252, 0.4)';
        ctx.shadowBlur = 14;
        roundRect(ctx, x, cardY, cardW, cardH, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 角标
        ctx.fillStyle = '#7c3aed';
        ctx.font = '700 15px "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(cardFace(value), x + 8, cardY + 7);

        // 中央大字
        ctx.fillStyle = '#1e1b2e';
        ctx.font = '800 44px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cardFace(value), x + cardW / 2, cardY + cardH / 2 + 2);
    });

    // 输入行
    const boxX = 40;
    const boxY = 206;
    const boxW = BOARD_W - 80;
    const boxH = 58;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 32, 0.85)';
    ctx.strokeStyle = frame.status === 'playing' ? 'rgba(192, 132, 252, 0.6)' : 'rgba(192, 132, 252, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = 'rgba(192, 132, 252, 0.35)';
    ctx.shadowBlur = 14;
    roundRect(ctx, boxX, boxY, boxW, boxH, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const shown = frame.input || '在此输入表达式，如 (3+3)*(8-4)';
    const isPlaceholder = !frame.input;
    ctx.fillStyle = isPlaceholder ? 'rgba(148, 163, 184, 0.45)' : '#f8fafc';
    ctx.font = '700 22px "Segoe UI", "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(shown, boxX + 16, boxY + boxH / 2 + 1);

    // 光标
    if (frame.status === 'playing' && !isPlaceholder) {
        const blink = Math.floor(frame.time / 500) % 2 === 0;
        if (blink) {
            const textWidth = ctx.measureText(frame.input).width;
            ctx.fillStyle = '#e9d5ff';
            ctx.fillRect(boxX + 16 + textWidth + 2, boxY + 18, 2, 22);
        }
    }

    // 结果提示
    let tip = '';
    let tipColor = 'rgba(226, 240, 247, 0.7)';
    if (frame.status === 'won') {
        tip = `正好 24！累计解出 ${frame.solved} 局`;
        tipColor = '#4ade80';
    } else if (frame.hint) {
        tip = `参考解：${frame.hint}`;
        tipColor = '#fbbf24';
    } else if (frame.lastResult === 'not24') {
        tip = '结果不是 24，再想想';
        tipColor = '#fb7185';
    } else if (frame.lastResult === 'wrongnumbers') {
        tip = '必须正好使用这 4 张牌各一次';
        tipColor = '#fb7185';
    } else if (frame.lastResult === 'invalidformat') {
        tip = '表达式格式有误';
        tipColor = '#fbbf24';
    }

    if (tip) {
        ctx.fillStyle = tipColor;
        ctx.font = '700 18px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tip, BOARD_W / 2, 296);
    }

    // 可用运算符提示
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('可用：+  -  *  /  (  )   ·   每张牌用且仅用一次', BOARD_W / 2, 340);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText('Enter 提交 · Backspace 退格 · Esc 下一题 · 点击棋盘开始', BOARD_W / 2, 406);

    ctx.restore();
}

function onPointerDown() {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    if (view.lastFrame.status !== 'playing') {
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

    if (frame.status !== 'playing') {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            send('start');
        }

        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        send('enter');
    } else if (event.key === 'Backspace') {
        event.preventDefault();
        send('back');
    } else if (/^[0-9+\-*/()]$/.test(event.key)) {
        event.preventDefault();
        send(`key:${event.key}`);
    } else if (event.key === 'x' || event.key === 'X') {
        event.preventDefault();
        send('key:*');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
