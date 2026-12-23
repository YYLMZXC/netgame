namespace NetGame.Peg.Game;

/// <summary>孔明棋状态。</summary>
public enum PegStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一次点击的结果。</summary>
public enum TapOutcome
{
    Idle,
    Illegal,
    Selected,
    Moved,
    Finished
}
