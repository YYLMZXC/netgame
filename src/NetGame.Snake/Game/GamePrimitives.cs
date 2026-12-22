namespace NetGame.Snake.Game;

/// <summary>贪吃蛇运行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>蛇头朝向。</summary>
public enum Direction
{
    None,
    Up,
    Down,
    Left,
    Right
}

/// <summary>单步推进的结果，用于触发音效与界面刷新。</summary>
public enum StepResult
{
    Idle,
    Moved,
    Ate,
    Died
}

/// <summary>棋盘上的整数网格坐标。</summary>
public readonly record struct Cell(int X, int Y);