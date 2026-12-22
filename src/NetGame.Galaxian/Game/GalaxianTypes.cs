namespace NetGame.Galaxian.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>每帧从渲染层传入的按键状态。</summary>
public struct PlayerInput
{
    public bool Left;
    public bool Right;
    public bool Fire;
}

/// <summary>编队中的小蜜蜂，Diving 时脱离队形俯冲。</summary>
public sealed class Enemy
{
    public int Row;
    public int Column;
    public double X;
    public double Y;
    public bool Alive = true;
    public bool Diving;
    public double DiveTime;
    public double DiveAmp;
    public double StartX;
    public double TargetX;
    public double FireCooldown;
}

/// <summary>子弹，区分玩家与敌人。</summary>
public sealed class Bullet
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public bool FromPlayer;
}

/// <summary>爆炸火花。</summary>
public sealed class Particle
{
    public double X;
    public double Y;
    public double VX;
    public double VY;
    public double Life;
    public int Kind;
}
