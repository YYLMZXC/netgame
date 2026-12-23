namespace NetGame.Match3.Game;

/// <summary>游戏状态。</summary>
public enum Match3Status
{
    Ready,
    Running,
    Over
}

/// <summary>结算阶段：等待操作、交换动画、消除动画、下落动画。</summary>
public enum ResolvePhase
{
    Idle,
    Swapping,
    Clearing,
    Falling
}

/// <summary>一颗宝石从一行落到另一行的动画数据，供渲染层做插值。</summary>
public readonly struct GemFall
{
    public GemFall(int column, int fromRow, int toRow, int kind)
    {
        Column = column;
        FromRow = fromRow;
        ToRow = toRow;
        Kind = kind;
    }

    public int Column { get; }
    public int FromRow { get; }
    public int ToRow { get; }
    public int Kind { get; }
}
