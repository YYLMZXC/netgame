namespace NetGame.Pac.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Paused,
    LevelClear,
    Over
}

/// <summary>四向移动方向。</summary>
public enum Direction
{
    None,
    Up,
    Down,
    Left,
    Right
}

/// <summary>四种幽灵的追击风格。</summary>
public enum GhostKind
{
    Chaser,
    Ambusher,
    Flanker,
    Wanderer
}

/// <summary>格子上的一个会动的角色：位置按「所在格 + 前进方向的进度」表示。</summary>
public sealed class Actor
{
    public int TileX;
    public int TileY;
    public Direction Direction;
    public double Progress;

    public double X => TileX + OffsetX(Direction) * Progress;
    public double Y => TileY + OffsetY(Direction) * Progress;

    public static int OffsetX(Direction direction) => direction switch
    {
        Direction.Left => -1,
        Direction.Right => 1,
        _ => 0
    };

    public static int OffsetY(Direction direction) => direction switch
    {
        Direction.Up => -1,
        Direction.Down => 1,
        _ => 0
    };
}

/// <summary>一只幽灵。</summary>
public sealed class Ghost
{
    public Ghost(GhostKind kind, int spawnX, int spawnY)
    {
        Kind = kind;
        SpawnX = spawnX;
        SpawnY = spawnY;
        Body.TileX = spawnX;
        Body.TileY = spawnY;
    }

    public GhostKind Kind { get; }
    public int SpawnX { get; }
    public int SpawnY { get; }
    public Actor Body { get; } = new();
    public bool Frightened { get; set; }
    public double FrightenedTimer { get; set; }
    public double RespawnTimer { get; set; }
    public double X => Body.X;
    public double Y => Body.Y;
    public bool Hidden => RespawnTimer > 0;
}
