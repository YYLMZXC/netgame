namespace NetGame.Nonogram.Game;

/// <summary>数织状态。</summary>
public enum NonogramStatus
{
    Ready,
    Running,
    Over
}

/// <summary>数织难度：决定棋盘边长。</summary>
public enum NonogramDifficulty
{
    Easy = 0,
    Normal = 1,
    Hard = 2
}

/// <summary>一次涂格的结果。</summary>
public enum SetOutcome
{
    Idle,
    Rejected,
    Changed,
    Completed
}
