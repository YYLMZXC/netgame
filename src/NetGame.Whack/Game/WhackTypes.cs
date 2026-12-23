namespace NetGame.Whack.Game;

/// <summary>回合状态。</summary>
public enum WhackStatus
{
    Ready,
    Running,
    Over
}

/// <summary>洞里冒出来的东西。</summary>
public enum HoleKind
{
    Empty,
    Mole,
    Gold,
    Bomb
}

/// <summary>一次敲击的结果。</summary>
public enum WhackResult
{
    None,
    Miss,
    Hit,
    Gold,
    Bomb
}
