namespace NetGame.Whack.Game;

/// <summary>一个洞的运行时状态。</summary>
public sealed class Hole
{
    /// <summary>洞里现在是什么。</summary>
    public HoleKind Kind { get; internal set; }

    /// <summary>剩余可见时间。</summary>
    public double Timer { get; internal set; }

    /// <summary>本次冒头的总时长，供渲染层算缩回进度。</summary>
    public double Lifetime { get; internal set; }

    /// <summary>冒出动画进度 0→1。</summary>
    public double Rise { get; internal set; }

    /// <summary>被敲中后的冲击闪光 1→0。</summary>
    public double Flash { get; internal set; }

    /// <summary>缩回后的冷却，避免同一个洞连续刷。</summary>
    public double Cooldown { get; internal set; }

    internal void Reset()
    {
        Kind = HoleKind.Empty;
        Timer = 0;
        Lifetime = 0;
        Rise = 0;
        Flash = 0;
        Cooldown = 0;
    }
}
