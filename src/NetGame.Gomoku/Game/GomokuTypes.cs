namespace NetGame.Gomoku.Game;

/// <summary>对局状态。</summary>
public enum GomokuStatus
{
    Ready,
    Running,
    Over
}

/// <summary>对局结果。</summary>
public enum GomokuResult
{
    None,
    PlayerWin,
    AiWin,
    Draw
}

/// <summary>落子反馈。</summary>
public enum MoveOutcome
{
    Idle,
    Illegal,
    Placed,
    PlayerWin,
    AiWin,
    Draw
}
