namespace NetGame.Game2048.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>滑动方向。</summary>
public enum SlideDirection
{
    Up,
    Down,
    Left,
    Right
}

/// <summary>一次滑动的结果，用于触发音效与界面刷新。</summary>
public enum MoveOutcome
{
    Idle,
    Moved,
    Merged,
    Won,
    Over
}
