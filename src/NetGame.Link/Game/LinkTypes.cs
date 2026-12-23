namespace NetGame.Link.Game;

/// <summary>一局连连看的状态。</summary>
public enum LinkStatus
{
    Ready,
    Running,
    Cleared,
    TimeUp
}

/// <summary>一次点选的结算结果。</summary>
public enum PickOutcome
{
    /// <summary>状态不对、点到空格或越界，无事发生。</summary>
    Ignored,

    /// <summary>选中了第一张图案。</summary>
    Selected,

    /// <summary>再次点同一张，取消选中。</summary>
    Deselected,

    /// <summary>两张图案不同，选中改到新的一张。</summary>
    Switched,

    /// <summary>图案相同但拐点超过两个 / 中间被挡住，连不通。</summary>
    Blocked,

    /// <summary>连上了，两张一起消掉。</summary>
    Matched
}

/// <summary>
/// 棋盘坐标。允许取 -1 与列/行数，表示棋盘外那一圈绕行通道。
/// </summary>
public readonly struct GridPoint
{
    public GridPoint(int x, int y)
    {
        X = x;
        Y = y;
    }

    public int X { get; }
    public int Y { get; }
}
