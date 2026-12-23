// 存档与滑音统一交给 NetGame.Shared 的公共工具。
import { loadNumber, saveNumber, playTone } from '/_content/NetGame.Shared/js/common.js';

// 霓虹平台跳跃的渲染与输入层：重力、跳跃、地形碰撞、金币、小怪与关卡推进都在 C# (PlatformerGame)，
// 这里只负责镜头、视差背景、地形与角色绘制，以及把键盘/触摸转成移动与跳跃指令。

const VIEW_W = 480;
const VIEW_H = 270;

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
    left: false,
    right: false,
    layout: null
};

export function init(canvas, dotNetRef) {
    dispose();

    view.canvas = canvas;
    view.ctx = canvas.getContext('2d');
    view.dotNet = dotNetRef;
    view.disposed = false;
    view.lastFrame = null;
    view.left = false;
    view.right = false;
    view.layout = null;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);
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
    view.left = false;
    view.right = false;

    if (view.observer) {
        view.observer.disconnect();
        view.observer = null;
    }

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    const canvas = view.canvas;
    if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('contextmenu', onContextMenu);
    }

    view.canvas = null;
    view.ctx = null;
}

export function loadBest() {
    return loadNumber('platformer.best');
}

export function saveBest(seconds) {
    saveNumber('platformer.best', seconds);
}

export function playSound(kind) {
    switch (kind) {
        case 'coin':
            playTone({ from: 880, to: 1320, duration: 0.09, volume: 0.032 });
            break;
        case 'stomp':
            playTone({ from: 320, to: 180, duration: 0.09, volume: 0.045 });
            break;
        case 'hurt':
            playTone({ from: 300, to: 120, duration: 0.26, volume: 0.05, type: 'sawtooth' });
            break;
        case 'level':
            playTone({ from: 520, to: 1040, duration: 0.3, volume: 0.045 });
            break;
        case 'win':
            playTone({ from: 560, to: 1240, duration: 0.42, volume: 0.05 });
            break;
        case 'over':
            playTone({ from: 240, to: 90, duration: 0.4, volume: 0.045, type: 'sawtooth' });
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

function draw(frame) {
    const ctx = view.ctx;
    const width = view.width;
    const height = view.height;
    const time = frame.time || 0;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#040a12');
    bg.addColorStop(1, '#02060b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / VIEW_W, height / VIEW_H);
    const ox = (width - VIEW_W * scale) / 2;
    const oy = (height - VIEW_H * scale) / 2;
    view.layout = { scale, ox, oy };

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.clip();

    const camera = frame.cameraX || 0;

    drawSky(ctx, camera, time);

    ctx.save();
    ctx.translate(-camera, 0);

    // 地形
    for (const solid of frame.platforms) {
        drawSolid(ctx, solid);
    }

    // 金币
    for (const coin of frame.coins) {
        drawCoin(ctx, coin.x, coin.y, time);
    }

    // 终点旗
    drawGoal(ctx, frame.goalX, time);

    // 小怪
    for (const enemy of frame.enemies) {
        drawEnemy(ctx, enemy, time);
    }

    drawPlayer(ctx, frame.player, time, frame.status);

    ctx.restore();

    ctx.restore();
}

function drawSky(ctx, camera, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#071523');
    sky.addColorStop(0.6, '#061020');
    sky.addColorStop(1, '#08202f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // 星星（视差 0.2）
    ctx.fillStyle = 'rgba(226, 246, 255, 0.55)';
    for (let i = 0; i < 46; i++) {
        const baseX = (i * 137.51) % VIEW_W;
        const x = ((baseX - camera * 0.2) % VIEW_W + VIEW_W) % VIEW_W;
        const y = (i * 53.7) % 150 + 8;
        const size = i % 5 === 0 ? 1.6 : 1;
        ctx.fillRect(x, y, size, size);
    }

    // 远景楼群（视差 0.45）
    for (let i = 0; i < 26; i++) {
        const baseX = i * 96;
        const x = baseX - camera * 0.45;
        const shifted = ((x % (26 * 96)) + 26 * 96) % (26 * 96) - 96;
        const h = 46 + ((i * 37) % 66);
        ctx.fillStyle = 'rgba(10, 30, 46, 0.6)';
        ctx.fillRect(shifted, 234 - h, 62, h);

        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        for (let row = 0; row < Math.floor(h / 16); row++) {
            for (let col = 0; col < 3; col++) {
                if ((i + row * 3 + col) % 4 === 0) {
                    ctx.fillRect(shifted + 9 + col * 16, 234 - h + 10 + row * 16, 6, 4);
                }
            }
        }
    }

    // 地面雾光
    const glow = ctx.createLinearGradient(0, 196, 0, VIEW_H);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 196, VIEW_W, VIEW_H - 196);
}

function drawSolid(ctx, solid) {
    const isGround = solid.h > 20;

    const fill = ctx.createLinearGradient(0, solid.y, 0, solid.y + solid.h);
    fill.addColorStop(0, isGround ? 'rgba(15, 48, 74, 0.98)' : 'rgba(12, 38, 60, 0.95)');
    fill.addColorStop(1, 'rgba(3, 10, 18, 0.98)');
    ctx.fillStyle = fill;
    roundRect(ctx, solid.x, solid.y, solid.w, solid.h, isGround ? 3 : 5);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = isGround ? 'rgba(56, 189, 248, 0.85)' : 'rgba(94, 234, 212, 0.8)';
    ctx.shadowColor = isGround ? 'rgba(56, 189, 248, 0.7)' : 'rgba(94, 234, 212, 0.7)';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(solid.x + 2, solid.y + 1);
    ctx.lineTo(solid.x + solid.w - 2, solid.y + 1);
    ctx.stroke();
    ctx.restore();
}

function drawCoin(ctx, x, y, time) {
    const pulse = 0.75 + 0.25 * Math.sin(time / 260 + x * 0.05);
    const r = 5.4;

    ctx.save();
    ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
    ctx.shadowBlur = 12 * pulse;
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.75 + 0.25 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 247, 214, 0.9)';
    ctx.beginPath();
    ctx.arc(x - 1.4, y - 1.6, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawEnemy(ctx, enemy, time) {
    const cx = enemy.x + enemy.w / 2;
    const cy = enemy.y + enemy.h / 2;
    const bob = Math.sin(time / 180 + enemy.x * 0.04) * 1.2;

    ctx.save();
    ctx.translate(cx, cy + bob);

    ctx.shadowColor = 'rgba(192, 132, 252, 0.8)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = 'rgba(147, 51, 234, 0.92)';
    roundRect(ctx, -enemy.w / 2, -enemy.h / 2, enemy.w, enemy.h, 6);
    ctx.fill();

    ctx.shadowBlur = 0;
    // 尖刺
    ctx.fillStyle = 'rgba(216, 180, 254, 0.9)';
    for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 5 - 2, -enemy.h / 2);
        ctx.lineTo(i * 5 + 2, -enemy.h / 2);
        ctx.lineTo(i * 5, -enemy.h / 2 - 4);
        ctx.closePath();
        ctx.fill();
    }

    // 眼睛看向行进方向
    const eyeOffset = enemy.dir >= 0 ? 2.2 : -2.2;
    ctx.fillStyle = '#04070e';
    ctx.beginPath();
    ctx.arc(-4 + eyeOffset, -1, 2, 0, Math.PI * 2);
    ctx.arc(4 + eyeOffset, -1, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(251, 113, 133, 0.95)';
    ctx.beginPath();
    ctx.arc(-4 + eyeOffset, -1, 0.9, 0, Math.PI * 2);
    ctx.arc(4 + eyeOffset, -1, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawGoal(ctx, goalX, time) {
    const poleX = goalX + 4;
    const top = 234 - 56;

    ctx.save();
    ctx.strokeStyle = 'rgba(226, 246, 255, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(poleX, 234);
    ctx.lineTo(poleX, top);
    ctx.stroke();

    ctx.shadowColor = 'rgba(94, 234, 212, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(94, 234, 212, 0.92)';
    ctx.beginPath();
    ctx.moveTo(poleX, top + 2);
    const wave = Math.sin(time / 220) * 2.4;
    ctx.quadraticCurveTo(poleX + 14, top + 4 + wave, poleX + 24, top + 9);
    ctx.quadraticCurveTo(poleX + 14, top + 14 - wave, poleX, top + 18);
    ctx.closePath();
    ctx.fill();

    // 底座光点
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(94, 234, 212, 0.35)';
    ctx.beginPath();
    ctx.ellipse(poleX, 233, 12, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawPlayer(ctx, player, time, status) {
    const w = player.w;
    const h = player.h;
    const x = player.x;
    const y = player.y;

    let alpha = 1;
    if (player.invulnerable && status === 'running') {
        alpha = 0.35 + 0.65 * Math.abs(Math.sin(time / 90));
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(125, 211, 252, 0.9)';
    ctx.shadowBlur = 14;

    const body = ctx.createLinearGradient(x, y, x, y + h);
    body.addColorStop(0, '#a5f3fc');
    body.addColorStop(0.55, '#38bdf8');
    body.addColorStop(1, '#0e7490');
    ctx.fillStyle = body;
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();

    ctx.shadowBlur = 0;

    // 面罩朝向
    const eyeX = player.facing >= 0 ? x + w - 6 : x + 2;
    ctx.fillStyle = 'rgba(4, 18, 27, 0.92)';
    roundRect(ctx, eyeX, y + 6, 4.4, 6, 2);
    ctx.fill();

    // 天线
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.beginPath();
    ctx.arc(x + w / 2, y - 5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 跑动小脚
    if (status === 'running' && player.grounded && Math.abs(player.vx) > 20) {
        const swing = Math.sin(time / 70) * 2.4;
        ctx.fillStyle = 'rgba(14, 116, 144, 0.95)';
        ctx.fillRect(x + 2, y + h - 1, 5, 3 + swing * 0.4);
        ctx.fillRect(x + w - 7, y + h - 1, 5, 3 - swing * 0.4);
    }

    ctx.restore();
}

function syncMove() {
    if (view.left && !view.right) {
        send('left');
    } else if (view.right && !view.left) {
        send('right');
    } else {
        send('stop');
    }
}

function onPointerDown(event) {
    if (view.disposed) {
        return;
    }

    const frame = view.lastFrame;
    if (frame && frame.status === 'ready') {
        send('start');
        window.focus();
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

    if (key === 'ArrowLeft' || lower === 'a') {
        event.preventDefault();
        view.left = true;
        syncMove();
    } else if (key === 'ArrowRight' || lower === 'd') {
        event.preventDefault();
        view.right = true;
        syncMove();
    } else if (key === ' ' || key === 'ArrowUp' || lower === 'w') {
        event.preventDefault();
        if (!event.repeat) {
            send('jump');
        }
    } else if (lower === 'p' || key === 'Escape') {
        event.preventDefault();
        send('pause');
    } else if (lower === 'r') {
        event.preventDefault();
        send('restart');
    } else if (key === 'Enter') {
        event.preventDefault();
        send('start');
    }
}

function onKeyUp(event) {
    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : '';

    if (key === 'ArrowLeft' || lower === 'a') {
        view.left = false;
        syncMove();
    } else if (key === 'ArrowRight' || lower === 'd') {
        view.right = false;
        syncMove();
    } else if (key === ' ' || key === 'ArrowUp' || lower === 'w') {
        send('release-jump');
    }
}

function onVisibilityChange() {
    if (document.hidden) {
        send('auto-pause');
    }
}

function send(command) {
    if (!view.dotNet || view.disposed) {
        return;
    }

    view.dotNet.invokeMethodAsync('OnCommand', command).catch(() => {});
}
