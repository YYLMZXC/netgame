namespace NetGame.Jumper.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>踏板类型：普通、左右移动、踩一次就碎。</summary>
public enum PlatformKind
{
    Normal,
    Moving,
    Fragile
}

/// <summary>一块踏板的运行时状态。</summary>
public sealed class Platform
{
    public double X;
    public double Y;
    public double Width;
    public PlatformKind Kind;
    public double OriginX;
    public double Range;
    public double Speed;
    public double Phase;
    public bool Broken;
}
