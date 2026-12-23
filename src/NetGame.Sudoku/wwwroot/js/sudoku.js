// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹数独的渲染与输入层：出题、唯一解校验、填数与计时都在 C# (SudokuGame)，
// 这里只负责画盘面、数字与选中高亮，并把点击/按键转成 select 与 fill 指令。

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
    grid: null,
    selected: -1,
    lastHints: 0,
    hintFlashUntil: 0,
    hintIndex: -1
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.selected = -1;
    view.lastHints = 0;
    view.hintFlashUntil = 0;
    view.hintIndex = -1;

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);

    view.observer = new ResizeObserver(resize);
    view.observer.observe(canvas);

    resize();
    requestAnimationFrame(loop);
}

export function dispose() {
    view.disposed = true;
    view.dotNet = null;
    view.lastFrame = null;
    view.grid = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest(key) {
    return loadNumber(`sudoku.best.${key}`);
}

export function saveBest(key, value) {
    saveNumber(`sudoku.best.${key}`, value);
}

export function playSound(kind) {
    switch (kind) {
        case 'fill':
            playTone({ from: 520, to: 430, duration: 0.055, volume: 0.024 });
            break;
        case 'wrong':
            playTone({ from: 220, to: 140, duration: 0.12, volume: 0.03 });
            break;
        case 'hint':
            playTone({ from: 600, to: 780, duration: 0.12, volume: 0.03 });
            break;
        case 'win':
            playTone({ from: 620, to: 980, duration: 0.26, volume: 0.04 });
            break;
        case 'start':
            playTone({ from: 460, to: 700, duration: 0.16, volume: 0.032 });
            break;
        default:
            playTone({ from: 520, to: 320, duration: 0.16, volume: 0.03 });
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

    if (frame.hints > view.lastHints) {
        view.hintFlashUntil = performance.now() + 950;
        view.hintIndex = frame.hintIndex;
    }

    view.lastHints = frame.hints;
    view.selected = frame.selected;
    view.lastFrame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const size = frame.size;
    const pad = Math.min(width, height) * 0.03;
    const cell = (Math.min(width, height) - pad * 2) / size;
    const offsetX = (width - cell * size) / 2;
    const offsetY = (height - cell * size) / 2;
    const now = performance.now();

    view.grid = { size, cell, offsetX, offsetY };

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#071320');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawCells(ctx, frame, cell, offsetX, offsetY);

    if (view.hintFlashUntil > now && view.hintIndex >= 0) {
        const row = Math.floor(view.hintIndex / size);
        const col = view.hintIndex % size;
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2;
        ctx.strokeRect(offsetX + col * cell + 2, offsetY + row * cell + 2, cell - 4, cell - 4);
        ctx.restore();
    }

    drawGridLines(ctx, size, cell, offsetX, offsetY);
    drawNumbers(ctx, frame, cell, offsetX, offsetY);
}

function drawCells(ctx, frame, cell, offsetX, offsetY) {
    const size = frame.size;
    const selected = view.selected;

    for (let index = 0; index < frame.cells.length; index++) {
        const row = Math.floor(index / size);
        const col = index % size;
        const x = offsetX + col * cell;
        const y = offsetY + row * cell;

        if ((row + col) % 2 === 0) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.035)';
            ctx.fillRect(x, y, cell, cell);
        }

        if (selected >= 0) {
            const selRow = Math.floor(selected / size);
            const selCol = selected % size;
            const sameBox = Math.floor(row / 3) === Math.floor(selRow / 3)
                && Math.floor(col / 3) === Math.floor(selCol / 3);

            if (row === selRow || col === selCol || sameBox) {
                ctx.fillStyle = 'rgba(94, 234, 212, 0.07)';
                ctx.fillRect(x, y, cell, cell);
            }

            const value = frame.cells[index];
            if (value !== 0 && value === frame.cells[selected]) {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
                ctx.fillRect(x, y, cell, cell);
            }
        }
    }

    if (selected >= 0) {
        const row = Math.floor(selected / size);
        const col = selected % size;
        ctx.save();
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.9)';
        ctx.shadowColor = 'rgba(94, 234, 212, 0.75)';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2;
        ctx.strokeRect(offsetX + col * cell + 1.5, offsetY + row * cell + 1.5, cell - 3, cell - 3);
        ctx.restore();
    }
}

function drawGridLines(ctx, size, cell, offsetX, offsetY) {
    ctx.save();
    for (let i = 0; i <= size; i++) {
        const thick = i % 3 === 0;
        ctx.strokeStyle = thick ? 'rgba(94, 234, 212, 0.55)' : 'rgba(94, 234, 212, 0.18)';
        ctx.lineWidth = thick ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(offsetX + i * cell, offsetY);
        ctx.lineTo(offsetX + i * cell, offsetY + size * cell);
        ctx.moveTo(offsetX, offsetY + i * cell);
        ctx.lineTo(offsetX + size * cell, offsetY + i * cell);
        ctx.stroke();
    }

    ctx.restore();
}

function drawNumbers(ctx, frame, cell, offsetX, offsetY) {
    const size = frame.size;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(cell * 0.54)}px "Segoe UI", system-ui, sans-serif`;

    for (let index = 0; index < frame.cells.length; index++) {
        const value = frame.cells[index];
        if (value === 0) {
            continue;
        }

        const row = Math.floor(index / size);
        const col = index % size;
        const x = offsetX + col * cell + cell / 2;
        const y = offsetY + row * cell + cell / 2 + cell * 0.02;

        if (frame.wrong[index]) {
            ctx.fillStyle = 'rgba(251, 113, 133, 0.95)';
            ctx.shadowColor = 'rgba(251, 113, 133, 0.6)';
            ctx.shadowBlur = 8;
        } else if (frame.given[index]) {
            ctx.fillStyle = 'rgba(203, 240, 232, 0.95)';
            ctx.shadowColor = 'rgba(94, 234, 212, 0.35)';
            ctx.shadowBlur = 5;
        } else {
            ctx.fillStyle = 'rgba(125, 211, 252, 0.98)';
            ctx.shadowColor = 'rgba(56, 189, 248, 0.5)';
            ctx.shadowBlur = 7;
        }

        ctx.fillText(String(value), x, y);
    }

    ctx.restore();
}

function pointToIndex(event) {
    const grid = view.grid;
    if (!grid || !view.canvas) {
        return -1;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const col = Math.floor((x - grid.offsetX) / grid.cell);
    const row = Math.floor((y - grid.offsetY) / grid.cell);

    if (row < 0 || row >= grid.size || col < 0 || col >= grid.size) {
        return -1;
    }

    return row * grid.size + col;
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const index = pointToIndex(event);
    if (index >= 0) {
        view.selected = index;
        send(`select:${index}`);
    }

    window.focus();
}

function moveSelection(dRow, dCol) {
    if (view.selected < 0) {
        send('select:40');
        return;
    }

    const row = Math.floor(view.selected / 9) + dRow;
    const col = (view.selected % 9) + dCol;
    if (row < 0 || row > 8 || col < 0 || col > 8) {
        return;
    }

    view.selected = row * 9 + col;
    send(`select:${view.selected}`);
}

function onKeyDown(event) {
    const tagName = event.target?.tagName ?? '';
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowUp') {
        event.preventDefault();
        moveSelection(-1, 0);
    } else if (key === 'ArrowDown') {
        event.preventDefault();
        moveSelection(1, 0);
    } else if (key === 'ArrowLeft') {
        event.preventDefault();
        moveSelection(0, -1);
    } else if (key === 'ArrowRight') {
        event.preventDefault();
        moveSelection(0, 1);
    } else if (/^[1-9]$/.test(key)) {
        event.preventDefault();
        send(`fill:${key}`);
    } else if (key === 'Backspace' || key === 'Delete' || key === '0') {
        event.preventDefault();
        send('clear');
    } else if (lower === 'h') {
        event.preventDefault();
        send('hint');
    } else if (lower === 'r' || key === 'Enter') {
        event.preventDefault();
        send(lower === 'r' ? 'restart' : 'start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
