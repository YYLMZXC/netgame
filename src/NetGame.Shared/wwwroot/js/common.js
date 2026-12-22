// 各游戏共用的存档与音效工具：页面脚本按需 import，避免每个游戏复制一份。

export function loadNumber(key) {
    try {
        const value = Number.parseInt(window.localStorage.getItem(key) ?? '0', 10);
        return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
        return 0;
    }
}

export function saveNumber(key, value) {
    try {
        window.localStorage.setItem(key, String(value));
    } catch {
        // 隐私模式下不可用，忽略。
    }
}

let audioContext = null;

function ensureContext() {
    if (!audioContext) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) {
            return null;
        }

        try {
            audioContext = new AudioCtor();
        } catch {
            return null;
        }
    }

    if (audioContext.state === 'suspended') {
        audioContext.resume().catch(() => {});
    }

    return audioContext;
}

/// 播放一段滑音：{ from, to, duration, volume, type }
export function playTone(options) {
    const context = ensureContext();
    if (!context) {
        return;
    }

    const from = options.from ?? 620;
    const to = options.to ?? 240;
    const duration = options.duration ?? 0.1;
    const volume = options.volume ?? 0.04;
    const now = context.currentTime;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.type = options.type ?? 'triangle';
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, to), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
}
