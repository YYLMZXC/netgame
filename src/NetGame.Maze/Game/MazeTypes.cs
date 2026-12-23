namespace NetGame.Maze.Game;

/// <summary>一局迷宫的状态。</summary>
public enum MazeStatus
{
    Ready,
    Running,
    LevelClear,
    Lost
}

/// <summary>四个移动方向。</summary>
public enum MazeDirection
{
    Up,
    Down,
    Left,
    Right
}
