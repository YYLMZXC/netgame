namespace NetGame.Puzzle.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Solved
}

/// <summary>棋子滑动的方向。</summary>
public enum MoveDirection
{
    Up,
    Down,
    Left,
    Right
}
