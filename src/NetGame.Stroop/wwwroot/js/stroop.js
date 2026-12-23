// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹 Stroop 渲染与输入层：出题、判题与计时都在 C# (StroopGame)，
// 这里只负责把词义用墨水色画出来、画 4 张色卡，并把点击/按键映射成选项。

const BOARD_W = 520;
const BOARD_H = 440;

const CHIP_W = 100;
const CHIP_H = 72;
const CHIP_GAP = 16;
const CHIP_TOTAL = CHIP_W * 4 + CHIP_GAP * 3;
const CHIP_X = (BOARD_W - CHIP_TOTAL) / 2;
const CHIP_Y = 250;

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
    prevCorrect: 0,
    prevWrong: 0,
    flash: null // { correct: bool, time }
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.prevCorrect = 0;
    view.prevWrong = 0;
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
    return loadNumber('stroop.best');
}

export function saveBest(best) {
    saveNumber('stroop.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'correct':
            playTone({ from: 660, to: 990, duration: 0.08, volume: 0.024 });
            break;
        case 'wrong':
            playTone({ from: 320, to: 170, duration: 0.13, volume: 0.028 });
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

    // 反馈闪色：检测正确/错误计数变化
    if (frame.correct > view.prevCorrect) {
        view.flash = { correct: true, time: performance.now() };
    } else if (frame.wrong > view.prevWrong) {
        view.flash = { correct: false, time: performance.now() };
    }
    view.prevCorrect = frame.correct;
    view.prevWrong = frame.wrong;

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

function chipRect(index) {
    return { x: CHIP_X + index * (CHIP_W + CHIP_GAP), y: CHIP_Y };
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#1a0c16');
    bg.addColorStop(1, '#08030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / BOARD_W, height / BOARD_H);
    const ox = (width - BOARD_W * scale) / 2;
    const oy = (height - BOARD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 顶部提示
    ctx.fillStyle = 'rgba(226, 240, 247, 0.6)';
    ctx.font = '600 15px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('选出墨水的颜色，不要读词义', BOARD_W / 2, 28);

    // 色词
    if (frame.status === 'playing') {
        ctx.save();
        ctx.shadowColor = frame.ink;
        ctx.shadowBlur = 26;
        ctx.fillStyle = frame.ink;
        ctx.font = '800 76px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(frame.word, BOARD_W / 2, 150);
        ctx.restore();

        // 4 张色卡
        (frame.options || []).forEach((opt, i) => {
            const r = chipRect(i);
            ctx.save();
            ctx.fillStyle = opt.hex;
            ctx.shadowColor = opt.hex;
            ctx.shadowBlur = 14;
            roundRect(ctx, r.x, r.y, CHIP_W, CHIP_H, 12);
            ctx.fill();
            ctx.restore();

            // 色卡上的数字标号
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.font = '800 14px "Segoe UI", sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(String(i + 1), r.x + 8, r.y + 7);

            // 色名
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.font = '700 18px "Segoe UI", "PingFang SC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(opt.name, r.x + CHIP_W / 2, r.y + CHIP_H / 2 + 4);
        });

        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.font = '600 12px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('点击色卡或按 1~4 作答', BOARD_W / 2, 378);
    }
    else if (frame.status === 'over') {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 34px "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('完成！', BOARD_W / 2, 180);
        ctx.fillStyle = 'rgba(226, 240, 247, 0.7)';
        ctx.font = '600 16px "Segoe UI", "PingFang SC", sans-serif';
        ctx.fillText('点击「再测一次」或按空格重新开始', BOARD_W / 2, 240);
    }

    ctx.restore();

    // 反馈闪色覆盖层（在缩放坐标系外，覆盖整个画布）
    if (view.flash) {
        const age = performance.now() - view.flash.time;
        if (age < 240) {
            const alpha = (1 - age / 240) * 0.35;
            ctx.fillStyle = view.flash.correct
                ? `rgba(74, 222, 128, ${alpha})`
                : `rgba(248, 113, 113, ${alpha})`;
            ctx.fillRect(0, 0, width, height);
        } else {
            view.flash = null;
        }
    }
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status !== 'playing') {
        send('start');
        window.focus();
        return;
    }

    const index = hitTest(event);
    if (index >= 0) {
        send(`answer:${index}`);
    }
}

function hitTest(event) {
    if (!view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const scale = Math.min(view.width / BOARD_W, view.height / BOARD_H);
    const ox = (view.width - BOARD_W * scale) / 2;
    const oy = (view.height - BOARD_H * scale) / 2;
    const px = (event.clientX - rect.left - ox) / scale;
    const py = (event.clientY - rect.top - oy) / scale;

    for (let i = 0; i < 4; i++) {
        const r = chipRect(i);
        if (px >= r.x && px <= r.x + CHIP_W && py >= r.y && py <= r.y + CHIP_H) {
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

    if (frame.status !== 'playing') {
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            send('start');
        }

        return;
    }

    if (event.key >= '1' && event.key <= '4') {
        event.preventDefault();
        send(`answer:${event.key - 1}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
