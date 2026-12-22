namespace NetGame.Slicer.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>水果种类，Bomb 是需要避开的炸弹。</summary>
public enum FruitKind
{
    Watermelon,
    Orange,
    Apple,
    Lemon,
    Bomb
}

/// <summary>洒出的果汁火花。</summary>
public sealed class Spark
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public double Life;
    public int Kind;
}

/// <summary>被切开后的半个水果，用于表现切开效果。</summary>
public sealed class FruitHalf
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public double Angle;
    public double Spin;
    public double Life;
    public int Kind;
}

/// <summary>抛出的水果。</summary>
public sealed class Fruit
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public double Radius;
    public double Angle;
    public double Spin;
    public int Kind;
    public bool Sliced;
}

/// <summary>一次挥砍的结算结果。</summary>
public struct SliceOutcome
{
    public int Sliced;
    public bool HitBomb;
}
