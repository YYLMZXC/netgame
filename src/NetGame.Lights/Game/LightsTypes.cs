namespace NetGame.Lights.Game;

/// <summary>点灯状态。</summary>
public enum LightsStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一次点击的结果。</summary>
public enum ToggleOutcome
{
    Idle,
    Toggled,
    Solved
}
