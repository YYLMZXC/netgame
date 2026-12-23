namespace NetGame.Racer.Game;

/// <summary>比赛状态。</summary>
public enum RaceStatus
{
    Ready,
    Running,
    Crashed
}

/// <summary>一辆迎面而来的障碍车。</summary>
public sealed class Obstacle
{
    public Obstacle(int lane, float y, int color)
    {
        Lane = lane;
        X = lane + 0.5f;
        Y = y;
        Color = color;
    }

    public int Lane { get; }

    /// <summary>横向位置，以车道为单位（0.5 / 1.5 / 2.5）。</summary>
    public float X { get; }

    /// <summary>纵向位置，0 在画面顶端，1 在画面底端。</summary>
    public float Y { get; internal set; }

    /// <summary>0~2 的配色序号，只影响渲染。</summary>
    public int Color { get; }
}
