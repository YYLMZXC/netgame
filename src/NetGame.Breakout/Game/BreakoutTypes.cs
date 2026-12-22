namespace NetGame.Breakout.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over,
    Cleared
}

/// <summary>每帧从渲染层传入的按键状态。</summary>
public struct PlayerInput
{
    public bool Left;
    public bool Right;
}

/// <summary>一次操作产生的可听事件，用于播放音效。</summary>
public enum GameEvent
{
    None,
    Launch,
    Brick,
    Paddle,
    Wall,
    Lose,
    Clear,
    Over
}

/// <summary>砖块碎片火花。</summary>
public sealed class Particle
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public double Life;
    public int Kind;
}
