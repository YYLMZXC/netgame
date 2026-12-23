// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹纸牌接龙的渲染与输入层：发牌、叠牌规则、收牌区与撤销都在 C# (SolitaireGame)，
// 这里只负责算牌桌布局、画牌，并把点击换算成 stock / waste / foundation / column 指令。

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const SUITS = [
    { glyph: '♠', color: '#7dd3fc', soft: 'rgba(125, 211, 252, 0.55)' },
    { glyph: '♥', color: '#fb7185', soft: 'rgba(251, 113, 133, 0.55)' },
    { glyph: '♦', color: '#fbbf24', soft: 'rgba(251, 191, 36, 0.55)' },
    { glyph: '♣', color: '#5eead4', soft: 'rgba(94, 234, 212, 0.55)' }
];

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
    hit: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.hit = null;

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
    view.hit = null;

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

export function loadBestTime() {
    return loadNumber('solitaire.best.time');
}

export function loadBestMoves() {
    return loadNumber('solitaire.best.moves');
}

export function saveBest(seconds, moves) {
    saveNumber('solitaire.best.time', seconds);
    saveNumber('solitaire.best.moves', moves);
}

export function playSound(kind) {
    switch (kind) {
        case 'draw':
            playTone({ from: 480, to: 380, duration: 0.05, volume: 0.02 });
            break;
        case 'recycle':
            playTone({ from: 320, to: 520, duration: 0.12, volume: 0.025 });
            break;
        case 'select':
            playTone({ from: 620, to: 700, duration: 0.045, volume: 0.02 });
            break;
        case 'flip':
            playTone({ from: 540, to: 760, duration: 0.06, volume: 0.022 });
            break;
        case 'move':
            playTone({ from: 420, to: 540, duration: 0.06, volume: 0.024 });
            break;
        case 'reject':
            playTone({ from: 240, to: 180, duration: 0.09, volume: 0.022 });
            break;
        case 'undo':
            playTone({ from: 500, to: 320, duration: 0.09, volume: 0.022 });
            break;
        case 'win':
            playTone({ from: 620, to: 1120, duration: 0.34, volume: 0.05 });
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

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#081726');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const pad = width * 0.022;
    const gap = width * 0.012;
    const cardW = (width - pad * 2 - gap * 6) / 7;
    const cardH = cardW * 1.44;
    const topY = pad;
    const colsY = topY + cardH + gap * 1.9;
    const avail = Math.max(cardH * 2, height - colsY - pad);

    let downH = cardH * 0.17;
    let upH = cardH * 0.29;
    let need = cardH;
    for (let c = 0; c < frame.columns.length; c++) {
        const cards = frame.columns[c];
        const faceUp = cards.length === 0 ? 0 : Math.min(frame.faceUp[c] || 0, cards.length);
        need = Math.max(need, stackHeight(cards.length, faceUp, downH, upH, cardH));
    }

    if (need > avail) {
        const scale = (avail - cardH) / Math.max(1, need - cardH);
        downH = Math.max(cardH * 0.06, downH * scale);
        upH = Math.max(cardH * 0.1, upH * scale);
    }

    view.hit = {
        pad,
        gap,
        cardW,
        cardH,
        topY,
        colsY,
        downH,
        upH,
        stock: { x: pad, y: topY, w: cardW, h: cardH },
        waste: { x: pad + cardW + gap, y: topY, w: cardW, h: cardH },
        foundations: [],
        columns: []
    };

    // 顶部：牌堆、废牌堆，再隔一列空位摆四个收牌区。
    drawStock(ctx, frame, view.hit.stock);
    drawWaste(ctx, frame, view.hit.waste);

    for (let f = 0; f < 4; f++) {
        const x = pad + (cardW + gap) * (3 + f);
        const rect = { x, y: topY, w: cardW, h: cardH };
        view.hit.foundations.push(rect);
        drawFoundation(ctx, frame, f, rect);
    }

    for (let c = 0; c < 7; c++) {
        const x = pad + (cardW + gap) * c;
        const slot = { x, y: colsY, w: cardW, h: cardH };
        const cards = frame.columns[c] || [];
        const info = { slot, cards: [], column: c };
        view.hit.columns.push(info);

        drawSlot(ctx, slot, c < 4 ? SUITS[c].glyph : '', 'rgba(56, 189, 248, 0.22)');

        const faceUp = Math.min(frame.faceUp[c] || 0, cards.length);
        const down = cards.length - faceUp;
        let y = colsY;

        for (let i = 0; i < cards.length; i++) {
            if (i > 0) {
                y += down > 0 && i <= down ? downH : upH;
            }

            const rect = { x, y, w: cardW, h: cardH };
            info.cards.push(rect);

            const isFaceUp = i >= down;
            const selected = frame.selectKind === 2
                && frame.selectColumn === c
                && i >= frame.selectIndex;

            if (isFaceUp) {
                drawFace(ctx, rect, cards[i], selected);
            } else {
                drawBack(ctx, rect, false);
            }
        }
    }
}

function stackHeight(count, faceUp, downH, upH, cardH) {
    if (count === 0) {
        return cardH;
    }

    const down = count - faceUp;
    let total = cardH;
    if (down > 0) {
        total += (down - 1) * downH;
        total += faceUp > 0 ? downH : 0;
    }

    if (faceUp > 1) {
        total += (faceUp - 1) * upH;
    }

    return total;
}

function drawStock(ctx, frame, rect) {
    if (frame.stock > 0) {
        drawBack(ctx, rect, false);

        ctx.save();
        ctx.fillStyle = 'rgba(3, 8, 15, 0.72)';
        roundRect(ctx, rect.x + rect.w * 0.66, rect.y + rect.h * 0.05, rect.w * 0.3, rect.h * 0.16, rect.w * 0.06);
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.font = `700 ${Math.max(8, Math.round(rect.w * 0.17))}px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(frame.stock), rect.x + rect.w * 0.81, rect.y + rect.h * 0.13);
        ctx.restore();
        return;
    }

    drawSlot(ctx, rect, '', 'rgba(56, 189, 248, 0.28)');

    ctx.save();
    ctx.strokeStyle = frame.wasteCount > 0 ? 'rgba(251, 191, 36, 0.9)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const r = rect.w * 0.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.35, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.95, cy - r * 0.62);
    ctx.lineTo(cx + r * 1.25, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.02);
    ctx.closePath();
    ctx.fillStyle = frame.wasteCount > 0 ? 'rgba(251, 191, 36, 0.9)' : 'rgba(56, 189, 248, 0.4)';
    ctx.fill();
    ctx.restore();
}

function drawWaste(ctx, frame, rect) {
    if (frame.wasteCount > 0 && frame.waste >= 0) {
        drawFace(ctx, rect, frame.waste, frame.selectKind === 1);
        return;
    }

    drawSlot(ctx, rect, '', 'rgba(56, 189, 248, 0.18)');
}

function drawFoundation(ctx, frame, index, rect) {
    const top = frame.foundations[index];
    if (top >= 0) {
        drawFace(ctx, rect, top, false);
        return;
    }

    drawSlot(ctx, rect, SUITS[index].glyph, 'rgba(56, 189, 248, 0.24)');
}

function drawSlot(ctx, rect, glyph, stroke) {
    ctx.save();
    roundRect(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, rect.w * 0.1);
    ctx.fillStyle = 'rgba(7, 17, 30, 0.55)';
    ctx.fill();
    ctx.setLineDash([Math.max(3, rect.w * 0.07), Math.max(3, rect.w * 0.06)]);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    if (glyph) {
        ctx.fillStyle = 'rgba(148, 197, 255, 0.24)';
        ctx.font = `${Math.round(rect.w * 0.52)}px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, rect.x + rect.w / 2, rect.y + rect.h * 0.56);
    }

    ctx.restore();
}

function drawBack(ctx, rect, selected) {
    const { x, y, w, h } = rect;

    ctx.save();
    roundRect(ctx, x, y, w, h, w * 0.1);
    const fill = ctx.createLinearGradient(x, y, x + w, y + h);
    fill.addColorStop(0, '#0b2340');
    fill.addColorStop(1, '#061423');
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.2;
    for (let offset = -h; offset < w + h; offset += Math.max(4, w * 0.12)) {
        ctx.beginPath();
        ctx.moveTo(x + offset, y);
        ctx.lineTo(x + offset + h, y + h);
        ctx.stroke();
    }

    roundRect(ctx, x + w * 0.12, y + h * 0.1, w * 0.76, h * 0.8, w * 0.08);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = selected ? '#fbbf24' : 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 1.5;
    if (selected) {
        ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
        ctx.shadowBlur = 14;
    }

    roundRect(ctx, x, y, w, h, w * 0.1);
    ctx.stroke();
    ctx.restore();
}

function drawFace(ctx, rect, id, selected) {
    const { x, y, w, h } = rect;
    const suit = Math.floor(id / 13);
    const rank = id % 13 + 1;
    const theme = SUITS[suit] || SUITS[0];

    ctx.save();
    roundRect(ctx, x, y, w, h, w * 0.1);
    const fill = ctx.createLinearGradient(x, y, x, y + h);
    fill.addColorStop(0, '#0d2438');
    fill.addColorStop(1, '#071421');
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.strokeStyle = selected ? '#fbbf24' : theme.soft;
    ctx.lineWidth = selected ? 2.6 : 1.3;
    if (selected) {
        ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
        ctx.shadowBlur = 16;
    }

    ctx.stroke();
    ctx.shadowBlur = 0;

    // 左上角点数
    const label = RANKS[rank - 1];
    const font = Math.max(8, Math.round(w * (label.length > 1 ? 0.25 : 0.3)));
    ctx.fillStyle = selected ? '#fde68a' : theme.color;
    ctx.font = `700 ${font}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, x + w * 0.09, y + h * 0.05);

    // 中央花色
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(w * 0.52)}px "Segoe UI Symbol", "Segoe UI", sans-serif`;
    ctx.globalAlpha = 0.95;
    ctx.fillText(theme.glyph, x + w / 2, y + h * 0.6);

    // 右下角小点数旋转过来
    ctx.globalAlpha = 0.7;
    ctx.font = `600 ${Math.max(7, Math.round(font * 0.72))}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x + w * 0.92, y + h * 0.95);

    if (selected) {
        roundRect(ctx, x - 1.5, y - 1.5, w + 3, h + 3, w * 0.11);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    ctx.restore();
}

function inside(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function onPointerDown(event) {
    if (view.disposed || !view.hit || !view.canvas) {
        return;
    }

    const frame = view.lastFrame;
    if (!frame) {
        return;
    }

    if (frame.status === 'ready') {
        send('start');
        return;
    }

    const rect = view.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const hit = view.hit;

    if (frame.status === 'over') {
        return;
    }

    if (inside(hit.stock, x, y)) {
        send('stock');
        window.focus();
        return;
    }

    if (inside(hit.waste, x, y)) {
        send('waste');
        window.focus();
        return;
    }

    for (let f = 0; f < hit.foundations.length; f++) {
        if (inside(hit.foundations[f], x, y)) {
            send(`foundation:${f}`);
            window.focus();
            return;
        }
    }

    for (const column of hit.columns) {
        for (let i = column.cards.length - 1; i >= 0; i--) {
            if (inside(column.cards[i], x, y)) {
                send(`column:${column.column}:${i}`);
                window.focus();
                return;
            }
        }

        if (inside(column.slot, x, y)) {
            send(`column:${column.column}:-1`);
            window.focus();
            return;
        }
    }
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

    if ((event.ctrlKey || event.metaKey) && lower === 'z') {
        event.preventDefault();
        send('undo');
    } else if (lower === 'u' || lower === 'z') {
        event.preventDefault();
        send('undo');
    } else if (lower === 'a') {
        event.preventDefault();
        send('auto');
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (lower === 'f') {
        event.preventDefault();
        send('stock');
    } else if (key === ' ') {
        event.preventDefault();
        send('stock');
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
