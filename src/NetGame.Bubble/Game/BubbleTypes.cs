namespace NetGame.Bubble.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>泡泡爆开时的小火花。</summary>
public sealed class Spark
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public double Life;
    public int Color;
}

/// <summary>飞行中的泡泡。</summary>
public sealed class Projectile
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public int Color;
}
