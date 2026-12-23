namespace NetGame.Platformer.Game;

/// <summary>一局平台跳跃的状态。</summary>
public enum PlatformerStatus
{
    Ready,
    Running,
    Paused,
    Over
}

/// <summary>整局结束时的结局。</summary>
public enum PlatformerResult
{
    None,
    Win,
    Dead
}

/// <summary>地形块：地面与悬空平台共用同一种矩形。</summary>
public sealed class Platform
{
    public double X { get; set; }
    public double Y { get; set; }
    public double W { get; set; }
    public double H { get; set; }
}

/// <summary>一枚金币。</summary>
public sealed class Coin
{
    public double X { get; set; }
    public double Y { get; set; }
    public bool Taken { get; set; }
}

/// <summary>在两点之间来回巡逻的小怪。</summary>
public sealed class Walker
{
    public double X { get; set; }
    public double Y { get; set; }
    public double W { get; set; } = 20;
    public double H { get; set; } = 18;
    public double MinX { get; set; }
    public double MaxX { get; set; }
    public double Speed { get; set; } = 46;
    public int Direction { get; set; } = 1;
    public bool Alive { get; set; } = true;
}

/// <summary>一关的静态布局：地形、金币、小怪与终点旗。</summary>
public sealed class LevelDefinition
{
    public string Name { get; set; } = string.Empty;
    public double Width { get; set; }
    public double GoalX { get; set; }
    public List<Platform> Platforms { get; } = new();
    public List<Coin> Coins { get; } = new();
    public List<Walker> Enemies { get; } = new();
}

