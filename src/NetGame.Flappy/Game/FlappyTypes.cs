namespace NetGame.Flappy.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>一对管道。</summary>
public sealed class Pipe
{
    public double X;
    public double GapY;
    public bool Scored;
}
