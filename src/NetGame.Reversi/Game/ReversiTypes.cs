namespace NetGame.Reversi.Game;

/// <summary>棋子的颜色，Empty 表示空格。</summary>
public enum Disc
{
    Empty = 0,
    Black = 1,
    White = 2
}

/// <summary>一局黑白棋的状态。</summary>
public enum ReversiStatus
{
    Ready,
    Running,
    Over
}

/// <summary>对局结果。</summary>
public enum ReversiResult
{
    None,
    PlayerWin,
    AiWin,
    Draw
}

/// <summary>一次落子的结果。</summary>
public enum PlaceOutcome
{
    /// <summary>状态不对、轮不到玩家或该点不合法。</summary>
    Illegal,

    /// <summary>落子成功，对局继续。</summary>
    Placed,

    /// <summary>这一手之后棋局结束。</summary>
    GameOver
}
