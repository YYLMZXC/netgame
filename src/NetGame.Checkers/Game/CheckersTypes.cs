namespace NetGame.Checkers.Game;

/// <summary>跳棋状态。</summary>
public enum CheckersStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一局的结局。</summary>
public enum CheckersResult
{
    None,
    PlayerWin,
    AiWin,
    Draw
}

/// <summary>一次点击的结果。</summary>
public enum TapOutcome
{
    Idle,
    Illegal,
    Selected,
    Moved,
    PlayerWin,
    AiWin,
    Draw
}
