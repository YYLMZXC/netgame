// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹汉诺塔的渲染与输入层：拿放规则、步数、撤销与纪录都在 C# (HanoiGame)，
// 这里只负责三根柱子的布局、圆盘绘制，并把点击换算成 peg 指令。

const DISK_COLORS = ['#7dd3fc', '#5eead4', '#4ade80', '#fbbf24', '#fb7185', '#c084fc'];

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    lastFrame: null,
    disposed: true,
    layout: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.layout = null;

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
    view.layout = null;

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

export function loadBestMoves(disks) {
    return loadNumber(`hanoi.best.moves.${disks}`);
}

export function loadBestTime(disks) {
    return loadNumber(`hanoi.best.time.${disks}`);
}

export function saveBest(disks, moves, seconds) {
    saveNumber(`hanoi.best.moves.${disks}`, moves);
    saveNumber(`hanoi.best.time.${disks}`, seconds);
}

export function playSound(kind) {
    switch (kind) {
        case 'pick':
            playTone({ from: 560, to: 680, duration: 0.06, volume: 0.025 });
            break;
        case 'move':
            playTone({ from: 480, to: 380, duration: 0.07, volume: 0.03 });
            break;
        case 'reject':
            playTone({ from: 240, to: 170, duration: 0.1, volume: 0.026 });
            break;
        case 'undo':
            playTone({ from: 500, to: 320, duration: 0.09, volume: 0.024 });
            break;
        case 'win':
            playTone({ from: 600, to: 1100, duration: 0.36, volume: 0.05 });
            break;
        default:
            playTone({ from: 470, to: 700, duration: 0.14, volume: 0.03 });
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
    const radius = Math.min(r, w / 2, h / 2);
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
    const disks = Math.max(1, frame.disks);

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#081726');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const pad = width * 0.05;
    const column = (width - pad * 2) / 3;
    const baseY = height * 0.85;
    const pegTop = height * 0.16;
    const diskH = Math.max(9, Math.min(height * 0.055, (baseY - pegTop) / (disks + 1.4)));
    const minW = column * 0.32;
    const maxW = column * 0.84;

    view.layout = { pad, column, baseY, pegTop, diskH };

    // 底座
    ctx.save();
    const baseGrad = ctx.createLinearGradient(0, baseY, 0, baseY + diskH * 0.7);
    baseGrad.addColorStop(0, 'rgba(56, 189, 248, 0.5)');
    baseGrad.addColorStop(1, 'rgba(8, 20, 34, 0.9)');
    ctx.fillStyle = baseGrad;
    roundRect(ctx, pad * 0.5, baseY, width - pad, diskH * 0.7, diskH * 0.3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 三根柱子与柱子编号
    for (let i = 0; i < 3; i++) {
        const x = pad + column * (i + 0.5);
        const validTarget = frame.valid && frame.valid[i];
        const selected = frame.selected === i;

        ctx.save();
        if (validTarget) {
            ctx.beginPath();
            ctx.ellipse(x, baseY + diskH * 0.36, column * 0.36, diskH * 0.5, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(94, 234, 212, 0.14)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(94, 234, 212, 0.6)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }

        const pegGrad = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
        pegGrad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
        pegGrad.addColorStop(0.5, selected ? 'rgba(251, 191, 36, 0.95)' : 'rgba(125, 211, 252, 0.75)');
        pegGrad.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
        ctx.fillStyle = pegGrad;
        roundRect(ctx, x - Math.max(2.5, width * 0.004), pegTop, Math.max(5, width * 0.008), baseY - pegTop, 3);
        ctx.fill();

        ctx.fillStyle = selected ? 'rgba(251, 191, 36, 0.85)' : 'rgba(125, 211, 252, 0.4)';
        ctx.font = `600 ${Math.max(10, Math.round(width * 0.02))}px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(String(i + 1), x, baseY + diskH * 0.9);
        ctx.restore();
    }

    // 圆盘
    for (let peg = 0; peg < 3; peg++) {
        const stack = frame.pegs[peg] || [];
        const x = pad + column * (peg + 0.5);

        for (let j = 0; j < stack.length; j++) {
            if (frame.selected === peg && j === stack.length - 1) {
                continue;
            }

            const size = stack[j];
            const w = minW + (maxW - minW) * ((size - 1) / Math.max(1, disks - 1));
            const y = baseY - (j + 1) * diskH;
            drawDisk(ctx, x, y, w, diskH, size, false);
        }
    }

    // 拿起的圆盘悬在柱子顶端
    if (frame.selected >= 0) {
        const stack = frame.pegs[frame.selected] || [];
        if (stack.length > 0) {
            const size = stack[stack.length - 1];
            const w = minW + (maxW - minW) * ((size - 1) / Math.max(1, disks - 1));
            const x = pad + column * (frame.selected + 0.5);
            drawDisk(ctx, x, pegTop - diskH * 1.9, w, diskH, size, true);
        }
    }
}

function drawDisk(ctx, cx, y, w, h, size, lifted) {
    const color = DISK_COLORS[(size - 1) % DISK_COLORS.length];
    const x = cx - w / 2;

    ctx.save();
    if (lifted) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;
    }

    roundRect(ctx, x, y, w, h, h * 0.42);
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, 'rgba(3, 10, 18, 0.9)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = lifted ? 'rgba(255, 255, 255, 0.9)' : 'rgba(226, 246, 255, 0.42)';
    ctx.lineWidth = lifted ? 2 : 1.1;
    ctx.stroke();

    ctx.save();
    roundRect(ctx, x, y, w, h, h * 0.42);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(x, y, w, Math.max(1.2, h * 0.14));
    ctx.restore();

    ctx.restore();
}

function onPointerDown(event) {
    if (view.disposed || !view.layout || !view.canvas) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status === 'ready') {
        send('start');
        window.focus();
        return;
    }

    if (frame.status !== 'running') {
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const layout = view.layout;
    const peg = Math.floor((x - layout.pad) / layout.column);

    if (peg < 0 || peg > 2) {
        return;
    }

    send(`peg:${peg}`);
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

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === '1' || key === '2' || key === '3') {
        event.preventDefault();
        send(`peg:${Number(key) - 1}`);
    } else if (lower === 'u' || lower === 'z') {
        event.preventDefault();
        send('undo');
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (key === 'Enter') {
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
