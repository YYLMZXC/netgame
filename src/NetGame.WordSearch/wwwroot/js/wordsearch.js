// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹找单词渲染与输入层：网格生成、单词摆放与命中判定都在 C# (WordSearchGame)，
// 这里只负责绘制字母网格、已找到的高亮，以及把拖选换算成起止格子坐标。

const SIZE = 10;
const PAD = 12;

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
    layout: null,
    drag: null // { r1, c1, r2, c2 }
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.drag = null;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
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
    view.drag = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('wordsearch.best');
}

export function saveBest(best) {
    saveNumber('wordsearch.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'find':
            playTone({ from: 660, to: 1320, duration: 0.14, volume: 0.04 });
            setTimeout(() => playTone({ from: 880, to: 1560, duration: 0.1, volume: 0.03 }), 70);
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
        .catch(() => {})
        .finally(() => { if (!view.disposed) requestAnimationFrame(loop); });
}

function resize() {
    if (!view.canvas) return;
    const rect = view.canvas.getBoundingClientRect();
    view.width = Math.max(1, Math.round(rect.width));
    view.height = Math.max(1, Math.round(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.canvas.width = Math.round(view.width * view.dpr);
    view.canvas.height = Math.round(view.height * view.dpr);
    computeLayout();
}

function computeLayout() {
    const gridSize = Math.min(view.width, view.height) - PAD * 2;
    const cell = gridSize / SIZE;
    const ox = (view.width - cell * SIZE) / 2;
    const oy = (view.height - cell * SIZE) / 2;
    view.layout = { ox, oy, cell };
}

function render(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    view.lastFrame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const bg = ctx.createLinearGradient(0, 0, 0, view.height);
    bg.addColorStop(0, '#061226');
    bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, view.width, view.height);

    const { ox, oy, cell } = view.layout;
    const foundSet = new Set(frame.foundCells || []);

    // 选中区域
    if (view.drag) {
        const cells = lineCells(view.drag.r1, view.drag.c1, view.drag.r2, view.drag.c2);
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        cells.forEach(idx => {
            const r = Math.floor(idx / SIZE);
            const c = idx % SIZE;
            ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
        });
        ctx.restore();
    }

    // 已找到高亮
    ctx.save();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
    foundSet.forEach(idx => {
        const r = Math.floor(idx / SIZE);
        const c = idx % SIZE;
        ctx.fillRect(ox + c * cell + 2, oy + r * cell + 2, cell - 4, cell - 4);
    });
    ctx.restore();

    // 字母
    const fontSize = Math.max(10, Math.floor(cell * 0.5));
    ctx.font = `700 ${fontSize}px "Segoe UI", "PingFang SC", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const idx = r * SIZE + c;
            const ch = frame.grid ? frame.grid[idx] : ' ';
            const x = ox + c * cell + cell / 2;
            const y = oy + r * cell + cell / 2;

            if (foundSet.has(idx)) {
                ctx.fillStyle = '#4ade80';
                ctx.shadowColor = 'rgba(74, 222, 128, 0.7)';
                ctx.shadowBlur = 8;
            } else {
                ctx.fillStyle = '#e2e8f0';
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
            }
            ctx.fillText(ch, x, y);
        }
    }

    // 网格线
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + i * cell, oy);
        ctx.lineTo(ox + i * cell, oy + SIZE * cell);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + i * cell);
        ctx.lineTo(ox + SIZE * cell, oy + i * cell);
        ctx.stroke();
    }
}

function lineCells(r1, c1, r2, c2) {
    const dr = Math.sign(r2 - r1);
    const dc = Math.sign(c2 - c1);
    const steps = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
    const out = [];
    for (let i = 0; i <= steps; i++) {
        const r = r1 + dr * i;
        const c = c1 + dc * i;
        if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) out.push(r * SIZE + c);
    }
    return out;
}

function cellFromEvent(event) {
    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const { ox, oy, cell } = view.layout;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (c < 0 || c >= SIZE || r < 0 || r >= SIZE) return null;
    return { r, c };
}

function snapTo8Dir(r1, c1, r2, c2) {
    const dr = r2 - r1;
    const dc = c2 - c1;
    const adr = Math.abs(dr);
    const adc = Math.abs(dc);
    // 选择主方向：若横距大于斜/竖 → 水平；竖距大 → 竖直；接近 → 对角
    if (adc >= adr * 2) return { r: r1, c: c2 };
    if (adr >= adc * 2) return { r: r2, c: c1 };
    // 对角：保持较大者的步数，另一轴取同号
    const steps = Math.max(adr, adc);
    return { r: r1 + Math.sign(dr) * steps, c: c1 + Math.sign(dc) * steps };
}

function onPointerDown(event) {
    if (view.disposed) return;
    const frame = view.lastFrame;
    if (frame && frame.status !== 'playing') {
        send('start');
        return;
    }
    const cell = cellFromEvent(event);
    if (!cell) return;
    view.drag = { r1: cell.r, c1: cell.c, r2: cell.r, c2: cell.c };
    event.preventDefault();
}

function onPointerMove(event) {
    if (!view.drag) return;
    const cell = cellFromEvent(event);
    if (!cell) return;
    const snapped = snapTo8Dir(view.drag.r1, view.drag.c1, cell.r, cell.c);
    view.drag.r2 = snapped.r;
    view.drag.c2 = snapped.c;
}

function onPointerUp() {
    if (!view.drag) return;
    const d = view.drag;
    view.drag = null;
    if (!view.dotNet) return;
    view.dotNet
        .invokeMethodAsync('OnSelect', d.r1, d.c1, d.r2, d.c2)
        .then(f => { view.lastFrame = f; })
        .catch(() => {});
}

function onPointerCancel() {
    view.drag = null;
}

function onPointerLeave() {
    // 不清除 drag，允许拖出边界后回来；松开时再判定
}

function onContextMenu(event) {
    event.preventDefault();
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        send('start');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
