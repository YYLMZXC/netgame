namespace NetGame.Tetris.Game;

/// <summary>七种标准俄罗斯方块。</summary>
public enum TetrominoType
{
    I,
    O,
    T,
    S,
    Z,
    J,
    L
}

/// <summary>一次操作的结果，用于触发音效与界面刷新。</summary>
public enum TetrisAction
{
    Idle,
    Moved,
    Rotated,
    Locked,
    Cleared,
    Over
}