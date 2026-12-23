// 滑音统一交给 NetGame.Shared 的公共工具。
import { playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹打地鼠的渲染与输入层：出洞节奏、命中判定与计分都在 C# (WhackGame)，
// 这里只负责画洞与地鼠、做冒出/冲击动画、飘分提示和把点按转成 whack 指令。

const BEST_KEY = 'whack.best';

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    lastFrame: null,
    disposed: true,
    hover: -1,
    popups: [],
    lastWhackCount: 0,
    layout: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hover = -1;
    view.popups = [];
    view.lastWhackCount = 0;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.popups = [];

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    try {
        return Number(window.localStorage.getItem(BEST_KEY)) || 0;
    } catch {
        return 0;
    }
}

export function saveBest(value) {
    try {
        window.localStorage.setItem(BEST_KEY, String(Number(value) || 0));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

export function playSound(kind) {
    if (kind === 'hit') {
        playTone({ from: 520, to: 760, duration: 0.07, volume: 0.03 });
    } else if (kind === 'gold') {
        playTone({ from: 760, to: 1080, duration: 0.12, volume: 0.04 });
    } else if (kind === 'bomb') {
        playTone({ from: 220, to: 90, duration: 0.16, volume: 0.035 });
    } else if (kind === 'miss') {
        playTone({ from: 260, to: 220, duration: 0.05, volume: 0.02 });
    } else if (kind === 'over') {
        playTone({ from: 560, to: 280, duration: 0.26, volume: 0.04 });
    } else {
        playTone({ from: 420, to: 640, duration: 0.12, volume: 0.03 });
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
    const cssWidth = Math.max(1, Math.round(rect.width));
    const cssHeight = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(cssWidth * dpr);
    view.canvas.height = Math.round(cssHeight * dpr);

    if (view.lastFrame) {
        render(view.lastFrame);
    }
}

function render(frame) {
    if (!view.ctx || !frame) {
        return;
    }

    view.lastFrame = frame;

    if (frame.whackCount && frame.whackCount !== view.lastWhackCount) {
        view.lastWhackCount = frame.whackCount;
        const layout = computeLayout(frame);
        const slot = slotCenter(layout, frame.lastIndex, frame.size);
        if (slot && frame.lastPoints !== 0) {
            view.popups.push({
                x: slot.x,
                y: slot.y - layout.cell * 0.32,
                text: frame.lastPoints > 0 ? `+${frame.lastPoints}` : String(frame.lastPoints),
                color: frame.lastResult === 4 ? '#fca5a5' : frame.lastResult === 3 ? '#fde047' : '#a5f3fc',
                start: frame.elapsed || 0
            });
        } else if (slot) {
            view.popups.push({
                x: slot.x,
                y: slot.y - layout.cell * 0.3,
                text: 'MISS',
                color: '#94a3b8',
                start: frame.elapsed || 0
            });
        }
    }

    draw(frame);
}

function computeLayout(frame) {
    const cols = frame.size;
    const rows = frame.size;
    const cell = Math.min(view.canvas.width / cols, view.canvas.height / rows);
    return {
        cols,
        rows,
        cell,
        offsetX: (view.canvas.width - cell * cols) / 2,
        offsetY: (view.canvas.height - cell * rows) / 2
    };
}

function slotCenter(layout, index, size) {
    if (index < 0) {
        return null;
    }

    const col = index % size;
    const row = Math.floor(index / size);
    return {
        x: layout.offsetX + (col + 0.5) * layout.cell,
        y: layout.offsetY + (row + 0.72) * layout.cell
    };
}

function draw(frame) {
    const ctx = view.ctx;
    const layout = computeLayout(frame);
    const cell = layout.cell;
    const now = frame.elapsed || 0;
    view.layout = layout;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, view.canvas.width, view.canvas.height);

    const bg = ctx.createLinearGradient(0, 0, 0, view.canvas.height);
    bg.addColorStop(0, '#081627');
    bg.addColorStop(1, '#040a14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.canvas.width, view.canvas.height);

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i < frame.size; i++) {
        ctx.beginPath();
        ctx.moveTo(layout.offsetX + i * cell, layout.offsetY);
        ctx.lineTo(layout.offsetX + i * cell, layout.offsetY + cell * frame.size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(layout.offsetX, layout.offsetY + i * cell);
        ctx.lineTo(layout.offsetX + cell * frame.size, layout.offsetY + i * cell);
        ctx.stroke();
    }
    ctx.restore();

    for (let index = 0; index < frame.holes.length; index++) {
        const hole = frame.holes[index];
        const slot = slotCenter(layout, index, frame.size);
        const hovered = view.hover === index && frame.status === 'running';

        if (hovered) {
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
            ctx.beginPath();
            ctx.ellipse(slot.x, slot.y, cell * 0.38, cell * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        drawHole(ctx, slot.x, slot.y, cell);

        if (hole.k > 0 && hole.rise > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(slot.x - cell * 0.42, slot.y - cell * 0.85, cell * 0.84, cell * 0.85);
            ctx.clip();
            drawMole(ctx, slot.x, slot.y, cell, hole, now);
            ctx.restore();
        }

        drawRim(ctx, slot.x, slot.y, cell);

        if (hole.flash > 0) {
            const radius = cell * (0.2 + 0.34 * (1 - hole.flash));
            ctx.save();
            ctx.globalAlpha = hole.flash;
            ctx.strokeStyle = hole.k === 3 || frame.lastResult === 4 ? '#fca5a5' : '#a5f3fc';
            ctx.lineWidth = Math.max(1.2, cell * 0.03);
            ctx.beginPath();
            ctx.arc(slot.x, slot.y - cell * 0.12, radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    for (let i = view.popups.length - 1; i >= 0; i--) {
        const popup = view.popups[i];
        const age = now - popup.start;
        if (age > 700) {
            view.popups.splice(i, 1);
            continue;
        }

        const t = age / 700;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = popup.color;
        ctx.font = `700 ${Math.max(12, cell * 0.3)}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(popup.text, popup.x, popup.y - t * cell * 0.5);
        ctx.restore();
    }
}

function drawHole(ctx, cx, cy, cell) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 8, 16, 0.95)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cell * 0.32, cell * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawRim(ctx, cx, cy, cell) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = Math.max(1, cell * 0.02);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cell * 0.32, cell * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

function drawMole(ctx, cx, cy, cell, hole, now) {
    const rise = Math.min(1, Math.max(0, hole.rise));
    const baseY = cy - cell * 0.06 + (1 - rise) * cell * 0.36;
    const radius = cell * 0.19 * (0.75 + rise * 0.25);

    if (hole.k === 3) {
        drawBomb(ctx, cx, baseY - radius * 0.8, radius, now);
        return;
    }

    const gold = hole.k === 2;
    const body = gold ? '#fde047' : '#fb923c';
    const dark = gold ? '#a16207' : '#9a3412';
    const glow = gold ? 'rgba(253, 224, 71, 0.9)' : 'rgba(251, 146, 60, 0.75)';

    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = cell * 0.2;

    // 耳朵
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx - radius * 0.78, baseY - radius * 1.05, radius * 0.34, 0, Math.PI * 2);
    ctx.arc(cx + radius * 0.78, baseY - radius * 1.05, radius * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // 身体
    const gradient = ctx.createRadialGradient(cx - radius * 0.3, baseY - radius * 0.7, radius * 0.2, cx, baseY, radius * 1.2);
    gradient.addColorStop(0, gold ? '#fef9c3' : '#fdba74');
    gradient.addColorStop(1, body);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, radius, radius * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    // 眼睛
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.ellipse(cx - radius * 0.38, baseY - radius * 0.28, radius * 0.16, radius * 0.2, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + radius * 0.38, baseY - radius * 0.28, radius * 0.16, radius * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.42, baseY - radius * 0.36, radius * 0.07, 0, Math.PI * 2);
    ctx.arc(cx + radius * 0.34, baseY - radius * 0.36, radius * 0.07, 0, Math.PI * 2);
    ctx.fill();

    // 鼻子
    ctx.fillStyle = gold ? '#f472b6' : '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + radius * 0.1, radius * 0.16, radius * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    if (gold) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = Math.max(1, cell * 0.018);
        ctx.beginPath();
        ctx.moveTo(cx + radius * 0.95, baseY - radius * 1.35);
        ctx.lineTo(cx + radius * 1.15, baseY - radius * 1.35);
        ctx.moveTo(cx + radius * 1.05, baseY - radius * 1.45);
        ctx.lineTo(cx + radius * 1.05, baseY - radius * 1.25);
        ctx.stroke();
    }

    ctx.restore();
}

function drawBomb(ctx, cx, cy, radius, now) {
    ctx.save();
    ctx.shadowColor = 'rgba(248, 113, 113, 0.75)';
    ctx.shadowBlur = radius * 1.6;

    const gradient = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.4, radius * 0.2, cx, cy, radius);
    gradient.addColorStop(0, '#475569');
    gradient.addColorStop(1, '#0f172a');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = Math.max(1, radius * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 引线
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(cx + radius * 0.45, cy - radius * 0.75);
    ctx.quadraticCurveTo(cx + radius * 0.9, cy - radius * 1.25, cx + radius * 0.55, cy - radius * 1.5);
    ctx.stroke();

    const spark = 0.5 + 0.5 * Math.sin(now / 90);
    ctx.fillStyle = `rgba(251, 191, 36, ${0.55 + spark * 0.45})`;
    ctx.beginPath();
    ctx.arc(cx + radius * 0.55, cy - radius * 1.5, radius * (0.14 + spark * 0.08), 0, Math.PI * 2);
    ctx.fill();

    // 高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx - radius * 0.32, cy - radius * 0.36, radius * 0.22, radius * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function indexAt(event) {
    if (!view.canvas || !view.layout) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const cell = Math.min(rect.width / view.layout.cols, rect.height / view.layout.rows);
    const offsetX = (rect.width - cell * view.layout.cols) / 2;
    const offsetY = (rect.height - cell * view.layout.rows) / 2;
    const px = event.clientX - rect.left - offsetX;
    const py = event.clientY - rect.top - offsetY;

    if (px < 0 || py < 0) {
        return -1;
    }

    const col = Math.floor(px / cell);
    const row = Math.floor(py / cell);
    if (col < 0 || col >= view.layout.cols || row < 0 || row >= view.layout.rows) {
        return -1;
    }

    return row * view.layout.cols + col;
}

function onPointerDown(event) {
    const index = indexAt(event);
    if (index < 0) {
        return;
    }

    send(`whack:${index}`);
}

function onPointerMove(event) {
    const index = indexAt(event);
    view.hover = index;
}

function onPointerLeave() {
    view.hover = -1;
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    if (event.key >= '1' && event.key <= '9') {
        event.preventDefault();
        send(`whack:${Number(event.key) - 1}`);
        return;
    }

    if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        send('restart');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
