// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹猜词的渲染与输入层：判定、键盘状态、最佳次数都在 C# (WordleGame)，
// 这里只负责格子、屏幕键盘与命中测试，以及物理键盘到命令的映射。

const BOARD_W = 520;
const BOARD_H = 640;

const COLORS = {
    correct: '#22c55e',
    present: '#fbbf24',
    absent: '#334155'
};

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
    return loadNumber('wordle.best');
}

export function saveBest(best) {
    saveNumber('wordle.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'type':
            playTone({ from: 620, to: 700, duration: 0.04, volume: 0.018 });
            break;
        case 'back':
            playTone({ from: 420, to: 340, duration: 0.05, volume: 0.018 });
            break;
        case 'submit':
            playTone({ from: 480, to: 620, duration: 0.12, volume: 0.028 });
            break;
        case 'win':
            playTone({ from: 560, to: 1180, duration: 0.32, volume: 0.048 });
            break;
        case 'lose':
            playTone({ from: 300, to: 140, duration: 0.3, volume: 0.034 });
            break;
        case 'reject':
            playTone({ from: 240, to: 180, duration: 0.07, volume: 0.022 });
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

const KEYS_ROW1 = 'QWERTYUIOP'.split('');
const KEYS_ROW2 = 'ASDFGHJKL'.split('');
const KEYS_ROW3 = 'ZXCVBNM'.split('');

function computeLayout() {
    const cell = 58;
    const gap = 8;
    const gridW = cell * 5 + gap * 4;
    const gridX = (BOARD_W - gridW) / 2;
    const gridY = 62;
    const rowH = cell + gap;

    const keyW = 44;
    const keyH = 40;
    const keyGap = 6;
    const row1W = keyW * 10 + keyGap * 9;
    const row2W = keyW * 9 + keyGap * 8;
    const row3W = 66 + keyW * 7 + 66 + keyGap * 8;

    return {
        cell,
        gap,
        gridX,
        gridY,
        rowH,
        gridW,
        keyW,
        keyH,
        keyGap,
        row1Y: 486,
        row2Y: 532,
        row3Y: 578,
        row1X: (BOARD_W - row1W) / 2,
        row2X: (BOARD_W - row2W) / 2,
        row3X: (BOARD_W - row3W) / 2
    };
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const time = frame.time || 0;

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
    view.layout = { scale, ox, oy, ...computeLayout() };

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const layout = view.layout;

    for (let row = 0; row < 6; row++) {
        const data = frame.rows[row];
        const y = layout.gridY + row * layout.rowH;
        const isCurrent = frame.status === 'playing' && row === countFilled(frame);

        for (let col = 0; col < 5; col++) {
            const x = layout.gridX + col * (layout.cell + layout.gap);
            const letter = data.letters[col] || '';
            const mark = data.marks[col] ?? 0;

            ctx.save();
            if (letter && mark > 0) {
                ctx.fillStyle = mark === 2 ? COLORS.correct : mark === 1 ? COLORS.present : COLORS.absent;
                roundRect(ctx, x, y, layout.cell, layout.cell, 10);
                ctx.fill();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                ctx.lineWidth = 1;
                ctx.stroke();
            } else {
                ctx.fillStyle = 'rgba(10, 22, 36, 0.65)';
                roundRect(ctx, x, y, layout.cell, layout.cell, 10);
                ctx.fill();

                if (isCurrent && col === data.letters.length) {
                    ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
                    ctx.shadowBlur = 10;
                    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
                    ctx.lineWidth = 2;
                } else {
                    ctx.strokeStyle = letter ? 'rgba(148, 163, 184, 0.55)' : 'rgba(56, 189, 248, 0.2)';
                    ctx.lineWidth = 1.3;
                }

                roundRect(ctx, x, y, layout.cell, layout.cell, 10);
                ctx.stroke();
            }

            if (letter) {
                ctx.fillStyle = '#f8fafc';
                ctx.font = '700 26px "Segoe UI", "PingFang SC", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(letter, x + layout.cell / 2, y + layout.cell / 2 + 1);
            }

            ctx.restore();
        }
    }

    // 屏幕键盘
    const rows = [
        { keys: KEYS_ROW1, x: layout.row1X, y: layout.row1Y },
        { keys: KEYS_ROW2, x: layout.row2X, y: layout.row2Y }
    ];

    for (const row of rows) {
        row.keys.forEach((key, index) => {
            drawKey(ctx, frame, key, row.x + index * (layout.keyW + layout.keyGap), row.y, layout.keyW, layout.keyH);
        });
    }

    // 第三行：ENTER + 字母 + 退格
    let x = layout.row3X;
    drawKey(ctx, frame, 'ENTER', x, layout.row3Y, 66, layout.keyH, true);
    x += 66 + layout.keyGap;
    for (const key of KEYS_ROW3) {
        drawKey(ctx, frame, key, x, layout.row3Y, layout.keyW, layout.keyH);
        x += layout.keyW + layout.keyGap;
    }

    drawKey(ctx, frame, 'BACK', x, layout.row3Y, 66, layout.keyH, true);

    // 顶部提示
    ctx.fillStyle = 'rgba(226, 240, 247, 0.55)';
    ctx.font = '600 13px "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let tip = '五字母单词 · 六次机会';
    if (frame.status === 'won') {
        tip = `答案 ${frame.answer}`;
    } else if (frame.status === 'lost') {
        tip = `答案是 ${frame.answer}`;
    } else if (frame.status === 'playing') {
        tip = `还剩 ${frame.left} 次机会`;
    }

    ctx.fillText(tip, BOARD_W / 2, 30);

    ctx.restore();
}

function drawKey(ctx, frame, label, x, y, w, h, wide = false) {
    const mark = frame.keys[label] ?? -1;
    ctx.save();
    if (mark === 2) {
        ctx.fillStyle = COLORS.correct;
    } else if (mark === 1) {
        ctx.fillStyle = COLORS.present;
    } else if (mark === 0) {
        ctx.fillStyle = '#3f4c5e';
    } else {
        ctx.fillStyle = 'rgba(17, 32, 48, 0.9)';
    }

    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();

    if (mark < 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 1;
        roundRect(ctx, x, y, w, h, 8);
        ctx.stroke();
    }

    ctx.fillStyle = mark >= 0 ? '#f8fafc' : 'rgba(226, 240, 247, 0.78)';
    ctx.font = wide ? '600 11px "Segoe UI", sans-serif' : '600 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label === 'BACK' ? '⌫' : label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
}

function countFilled(frame) {
    let filled = 0;
    for (const row of frame.rows) {
        if (row.letters.length === 5) {
            filled++;
        } else {
            break;
        }
    }

    return filled;
}

function keyAt(vx, vy) {
    const layout = view.layout;
    if (!layout) {
        return null;
    }

    const rowKeys = [
        { keys: KEYS_ROW1, x: layout.row1X, y: layout.row1Y },
        { keys: KEYS_ROW2, x: layout.row2X, y: layout.row2Y }
    ];

    for (const row of rowKeys) {
        if (vy < row.y || vy > row.y + layout.keyH) {
            continue;
        }

        for (let i = 0; i < row.keys.length; i++) {
            const x = row.x + i * (layout.keyW + layout.keyGap);
            if (vx >= x && vx <= x + layout.keyW) {
                return row.keys[i];
            }
        }
    }

    if (vy >= layout.row3Y && vy <= layout.row3Y + layout.keyH) {
        if (vx >= layout.row3X && vx <= layout.row3X + 66) {
            return 'ENTER';
        }

        let x = layout.row3X + 66 + layout.keyGap;
        for (const key of KEYS_ROW3) {
            if (vx >= x && vx <= x + layout.keyW) {
                return key;
            }

            x += layout.keyW + layout.keyGap;
        }

        if (vx >= x && vx <= x + 66) {
            return 'BACK';
        }
    }

    return null;
}

function toBoard(event) {
    const layout = view.layout;
    if (!layout || !view.canvas) {
        return null;
    }

    const rect = view.canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left - layout.ox) / layout.scale,
        y: (event.clientY - rect.top - layout.oy) / layout.scale
    };
}

function onPointerDown(event) {
    if (view.disposed || !view.lastFrame) {
        return;
    }

    if (view.lastFrame.status === 'ready') {
        send('start');
        window.focus();
        return;
    }

    if (view.lastFrame.status !== 'playing') {
        return;
    }

    const point = toBoard(event);
    if (!point) {
        return;
    }

    const key = keyAt(point.x, point.y);
    if (key === 'ENTER') {
        send('enter');
    } else if (key === 'BACK') {
        send('back');
    } else if (key) {
        send(`key:${key}`);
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

    if (frame.status !== 'playing') {
        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        send('enter');
    } else if (event.key === 'Backspace') {
        event.preventDefault();
        send('back');
    } else if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        send(`key:${event.key.toUpperCase()}`);
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
