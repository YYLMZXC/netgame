// 存档与音效统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹海战棋渲染与输入层：布阵、命中判定、电脑 AI 都在 C# (BattleshipGame)，
// 这里只画两块海域，并把点击/悬停转成 place / fire / hover 指令。

const view = {
    canvas: null,
    ctx: null,
    dotNet: null,
    observer: null,
    dpr: 1,
    width: 0,
    height: 0,
    disposed: true,
    frame: null,
    hoverSent: -2
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.frame = null;
    view.hoverSent = -2;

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
    view.frame = null;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    if (view.canvas) {
        view.canvas.removeEventListener('pointerdown', onPointerDown);
        view.canvas.removeEventListener('pointermove', onPointerMove);
        view.canvas.removeEventListener('pointerleave', onPointerLeave);
    }
    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('battleship.best');
}

export function saveBest(best) {
    saveNumber('battleship.best', best);
}

export function playSound(kind) {
    switch (kind) {
        case 'place':
            playTone({ from: 420, to: 620, duration: 0.07, volume: 0.03 });
            break;
        case 'rotate':
            playTone({ from: 500, to: 560, duration: 0.05, volume: 0.02 });
            break;
        case 'miss':
            playTone({ from: 300, to: 180, duration: 0.12, volume: 0.025 });
            break;
        case 'hit':
            playTone({ from: 620, to: 980, duration: 0.12, volume: 0.045 });
            break;
        case 'sunk':
            playTone({ from: 880, to: 220, duration: 0.3, volume: 0.05, type: 'sawtooth' });
            break;
        case 'alarm':
            playTone({ from: 240, to: 160, duration: 0.18, volume: 0.03, type: 'square' });
            break;
        case 'win':
            playTone({ from: 523, to: 1568, duration: 0.4, volume: 0.05 });
            break;
        case 'lose':
            playTone({ from: 320, to: 70, duration: 0.5, volume: 0.05, type: 'sawtooth' });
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
}

function render(frame) {
    view.frame = frame;
    draw(frame);
}

function draw(frame) {
    const ctx = view.ctx;
    if (!ctx || !frame) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);

    const scale = Math.min(view.width / frame.fieldWidth, view.height / frame.fieldHeight);
    const ox = (view.width - frame.fieldWidth * scale) / 2;
    const oy = (view.height - frame.fieldHeight * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const grd = ctx.createLinearGradient(0, 0, 0, frame.fieldHeight);
    grd.addColorStop(0, '#0a1430');
    grd.addColorStop(1, '#050d1a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, frame.fieldWidth, frame.fieldHeight);

    // 标题
    ctx.font = '13px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5eead4';
    ctx.fillText('我方海域', frame.cell * frame.size / 2, 22);
    ctx.fillStyle = '#fb7185';
    ctx.fillText('敌方海域', frame.cell * frame.size + frame.gap + frame.cell * frame.size / 2, 22);

    drawGrid(ctx, frame, 0, frame.playerView, false);
    drawGrid(ctx, frame, frame.cell * frame.size + frame.gap, frame.enemyView, true);

    ctx.restore();
}

function drawGrid(ctx, frame, offsetX, cells, isEnemy) {
    const size = frame.size;
    const cell = frame.cell;
    const top = frame.top;

    for (let i = 0; i < size * size; i++) {
        const col = i % size;
        const row = Math.floor(i / size);
        const x = offsetX + col * cell;
        const y = top + row * cell;
        const value = cells[i];

        ctx.fillStyle = 'rgba(10, 22, 40, 0.85)';
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

        const cx = x + cell / 2;
        const cy = y + cell / 2;

        if (!isEnemy) {
            if (value === 1 || value === 3 || value === 4) {
                ctx.save();
                ctx.shadowColor = value === 1 ? '#38bdf8' : '#fb7185';
                ctx.shadowBlur = 8;
                ctx.fillStyle = value === 1 ? 'rgba(56, 189, 248, 0.75)' : 'rgba(251, 113, 133, 0.8)';
                roundRect(ctx, x + 5, y + 5, cell - 10, cell - 10, 5);
                ctx.fill();
                ctx.restore();
            }
            if (value === 2) {
                ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
                ctx.beginPath();
                ctx.arc(cx, cy, 3, 0, Math.PI * 2);
                ctx.fill();
            } else if (value === 3 || value === 4) {
                drawCross(ctx, cx, cy, cell * 0.24, value === 4 ? '#fbbf24' : '#fda4af');
            }
        } else {
            if (value === 1) {
                ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
                ctx.beginPath();
                ctx.arc(cx, cy, 3, 0, Math.PI * 2);
                ctx.fill();
            } else if (value === 2 || value === 3) {
                ctx.save();
                ctx.shadowColor = value === 3 ? '#fbbf24' : '#fb7185';
                ctx.shadowBlur = 10;
                ctx.fillStyle = value === 3 ? 'rgba(251, 191, 36, 0.85)' : 'rgba(251, 113, 133, 0.8)';
                roundRect(ctx, x + 5, y + 5, cell - 10, cell - 10, 5);
                ctx.fill();
                ctx.restore();
                drawCross(ctx, cx, cy, cell * 0.24, '#050d1a');
            } else if (value === 4) {
                ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
                ctx.lineWidth = 1.5;
                roundRect(ctx, x + 6, y + 6, cell - 12, cell - 12, 5);
                ctx.stroke();
            }
        }
    }

    // 最近一枪标记
    const lastShot = isEnemy ? frame.lastPlayerShot : frame.lastAiShot;
    if (lastShot >= 0 && frame.phase !== 'Placement') {
        const col = lastShot % size;
        const row = Math.floor(lastShot / size);
        ctx.strokeStyle = isEnemy ? '#fbbf24' : '#fb7185';
        ctx.lineWidth = 2;
        ctx.strokeRect(offsetX + col * cell + 2, top + row * cell + 2, cell - 4, cell - 4);
    }

    // 布阵预览
    if (!isEnemy && frame.phase === 'Placement' && frame.preview.length > 0) {
        ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
        for (const index of frame.preview) {
            const col = index % size;
            const row = Math.floor(index / size);
            roundRect(ctx, offsetX + col * cell + 4, top + row * cell + 4, cell - 8, cell - 8, 5);
            ctx.fill();
        }
    }
}

function drawCross(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function toLogical(event) {
    const frame = view.frame;
    const rect = view.canvas.getBoundingClientRect();
    if (!frame || rect.width === 0) return null;
    const scale = Math.min(rect.width / frame.fieldWidth, rect.height / frame.fieldHeight);
    const ox = (rect.width - frame.fieldWidth * scale) / 2;
    const oy = (rect.height - frame.fieldHeight * scale) / 2;
    return {
        x: (event.clientX - rect.left - ox) / scale,
        y: (event.clientY - rect.top - oy) / scale
    };
}

function hitCell(point) {
    const frame = view.frame;
    if (!frame || !point) return { board: -1, index: -1 };
    const size = frame.size;
    const cell = frame.cell;
    const gridWidth = cell * size;
    const enemyX = gridWidth + frame.gap;
    const row = Math.floor((point.y - frame.top) / cell);
    if (row < 0 || row >= size) return { board: -1, index: -1 };

    if (point.x >= 0 && point.x < gridWidth) {
        const col = Math.floor(point.x / cell);
        if (col >= 0 && col < size) return { board: 0, index: row * size + col };
    } else if (point.x >= enemyX && point.x < enemyX + gridWidth) {
        const col = Math.floor((point.x - enemyX) / cell);
        if (col >= 0 && col < size) return { board: 1, index: row * size + col };
    }
    return { board: -1, index: -1 };
}

function isEditable(target) {
    const tag = target?.tagName ?? '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function onKeyDown(event) {
    if (isEditable(event.target)) return;
    if (event.repeat) return;
    if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        send('rotate');
    } else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        send('start');
    } else if (event.key === 'Escape') {
        event.preventDefault();
        send('restart');
    }
}

function onPointerDown(event) {
    event.preventDefault();
    const frame = view.frame;
    if (!frame) return;
    const hit = hitCell(toLogical(event));
    if (hit.board < 0) return;
    if (frame.phase === 'Placement' && hit.board === 0) {
        send(`place:${hit.index}`);
    } else if (frame.phase === 'Battle' && hit.board === 1) {
        send(`fire:${hit.index}`);
    }
}

function onPointerMove(event) {
    const frame = view.frame;
    if (!frame || frame.phase !== 'Placement') return;
    const hit = hitCell(toLogical(event));
    const index = hit.board === 0 ? hit.index : -1;
    if (index !== view.hoverSent) {
        view.hoverSent = index;
        send(`hover:${index}`);
    }
}

function onPointerLeave() {
    if (view.hoverSent !== -1) {
        view.hoverSent = -1;
        send('hover:-1');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) return;
    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
