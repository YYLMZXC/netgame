namespace NetGame.Minesweeper.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Won,
    Lost
}

/// <summary>难度：9×9 10 雷 / 16×16 40 雷。</summary>
public enum Difficulty
{
    Beginner,
    Intermediate
}

/// <summary>一次揭开操作的结果，用于触发音效与界面刷新。</summary>
public enum RevealResult
{
    Idle,
    Revealed,
    Lost,
    Won
}

/// <summary>格子对外编码，渲染层据此绘制。</summary>
public static class CellView
{
    public const int Hidden = 0;
    public const int Flagged = 1;
    /// <summary>2..10 表示已揭开的空格或数字 0..8。</summary>
    public const int NumberBase = 2;
    public const int ExplodedMine = 11;
    public const int Mine = 12;
    public const int WrongFlag = 13;
}
