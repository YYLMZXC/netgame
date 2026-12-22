namespace NetGame.Tank.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>坦克朝向。</summary>
public enum Direction
{
    Up,
    Down,
    Left,
    Right
}

/// <summary>每帧从渲染层传入的按键状态。</summary>
public struct PlayerInput
{
    public bool Up;
    public bool Down;
    public bool Left;
    public bool Right;
    public bool Fire;
}

/// <summary>地图格子类型。</summary>
public enum TileKind
{
    Empty = 0,
    Brick = 1,
    Steel = 2,
    Base = 3
}

/// <summary>坦克：玩家与敌人共用。</summary>
public sealed class Tank
{
    public double X;
    public double Y;
    public Direction Dir = Direction.Up;
    public bool IsPlayer;
    public bool Alive = true;
    public double FireCooldown;
    public double MoveTimer;
    public double Invincible;
}

/// <summary>炮弹。</summary>
public sealed class Shell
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
