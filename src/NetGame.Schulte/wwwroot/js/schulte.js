// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹舒尔特方格渲染与输入层：洗牌、计时与判定都在 C# (SchulteGame)，
// 这里只负责画 5×5 数字格、下一个目标提示，以及把点击映射成格子索引。

const BOARD = 520;
const SIZE = 5;
const CELL = 86;
const GAP = 10;
const GRID = CELL * SIZE + GAP * (SIZE - 1); // 470
const GRID_X = (BOARD - GRID) / 2;
const GRID_Y = 64;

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
    prevNext: 1,
    prevMistakes: 0,
    flash: null // { index, hit, time }
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.prevNext = 1;
    view.prevMistakes = 0;
    view.flash = null;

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
    view.flash = null;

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
    return loadNumber('schulte.best') / 1000;
}

export function saveBest(seconds) {
    saveNumber('schulte.best', Math.round(seconds * 1000));
}

export function playSound(kind) {
    switch (kind) {
        case 'hit':
            playTone({ from: 760, to: 980, duration: 0.06, volume: 0.022 });
            break;
        case 'miss':
            playTone({ from: 300, to: 160, duration: 0.1, volume: 0.026 });
            break;
        case 'start':
            playTone({ from: 440, to: 880, duration: 0.16, volume: 0.032 });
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

    // 检测本次点击的命中/失误，用于闪色反馈
    if (view.flash) {
        if (frame.next > view.prevNext) {
            view.flash.hit = true;
        } else if (frame.mistakes > view.prevMistakes) {
            view.flash.hit = false;
        }
    }
    view.prevNext = frame.next;
    view.prevMistakes = frame.mistakes;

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

function cellRect(index) {
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    return {
        x: GRID_X + col * (CELL + GAP),
        y: GRID_Y + row * (CELL + GAP)
    };
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#04180f');
    bg.addColorStop(1, '#020a06');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD, height / BOARD);
    const ox = (width - BOARD * scale) / 2;
    const oy = (height - BOARD * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 顶部：下一个目标
    ctx.save();
    ctx.shadowColor = 'rgba(52, 211, 153, 0.5)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = frame.status === 'won' ? '#fbbf24' : '#6ee7b7';
    ctx.font = '800 24px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.status === 'won' ? '全部完成！' : `下一个：${frame.next}`, BOARD / 2, 34);
    ctx.restore();

    // 格子
    const flashIndex = view.flash ? view.flash.index : -1;
    const flashAge = view.flash ? frame.time - view.flash.time : 0;
    const flashAlpha = view.flash && flashAge < 260 ? 1 - flashAge / 260 : 0;
    if (flashAlpha <= 0) {
        view.flash = null;
    }

    for (let i = 0; i < (frame.grid || []).length; i++) {
        const rect = cellRect(i);
        const value = frame.grid[i];
        const isFlash = i === flashIndex && flashAlpha > 0;

        let fill = 'rgba(8, 26, 18, 0.92)';
        let stroke = 'rgba(52, 211, 153, 0.35)';
        let textColor = '#d1fae5';

        // 已点过的数字（小于 next）变暗
        if (value < frame.next) {
            fill = 'rgba(6, 18, 12, 0.55)';
            stroke = 'rgba(52, 211, 153, 0.12)';
            textColor = 'rgba(110, 231, 183, 0.25)';
        }

        if (isFlash) {
            const hit = view.flash.hit;
            fill = hit ? `rgba(74, 222, 128, ${0.35 * flashAlpha + 0.1})` : `rgba(248, 113, 113, ${0.35 * flashAlpha + 0.1})`;
            stroke = hit ? `rgba(74, 222, 128, ${0.9 * flashAlpha})` : `rgba(248, 113, 113, ${0.9 * flashAlpha})`;
            textColor = hit ? '#bbf7d0' : '#fecaca';
        }

        ctx.save();
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        if (isFlash) {
            ctx.shadowColor = view.flash.hit ? 'rgba(74,222,128,0.6)' : 'rgba(248,113,113,0.6)';
            ctx.shadowBlur = 16 * flashAlpha;
        }
        roundRect(ctx, rect.x, rect.y, CELL, CELL, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = textColor;
        ctx.font = '800 30px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(value), rect.x + CELL / 2, rect.y + CELL / 2 + 1);
    }

    ctx.restore();
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame || frame.status !== 'playing') {
        if (frame && frame.status !== 'playing') {
            send('start');
        }

        window.focus();
        return;
    }

    const index = hitTest(event);
    if (index >= 0) {
        view.flash = { index, hit: null, time: performance.now() };
        send(`click:${index}`);
    }
}

function hitTest(event) {
    if (!view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(view.width / BOARD, view.height / BOARD);
    const ox = (view.width - BOARD * scale) / 2;
    const oy = (view.height - BOARD * scale) / 2;
    const px = (event.clientX - rect.left - ox) / scale;
    const py = (event.clientY - rect.top - oy) / scale;

    for (let i = 0; i < SIZE * SIZE; i++) {
        const c = cellRect(i);
        if (px >= c.x && px <= c.x + CELL && py >= c.y && py <= c.y + CELL) {
            return i;
        }
    }

    return -1;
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

    if (frame.status !== 'playing' && (event.key === ' ' || event.key === 'Enter')) {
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
