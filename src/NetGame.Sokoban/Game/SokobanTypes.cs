namespace NetGame.Sokoban.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    LevelSolved,
    AllSolved
}

/// <summary>移动方向。</summary>
public enum MoveDirection
{
    Up,
    Down,
    Left,
    Right
}

/// <summary>格子坐标（列、行）。</summary>
public readonly record struct Cell(int X, int Y);
