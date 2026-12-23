namespace NetGame.LaserMaze.Game;

/// <summary>霓虹激光状态。</summary>
public enum LaserStatus
{
    Ready,
    Playing,
    LevelClear,
    Over
}

/// <summary>激光方向。</summary>
public enum LaserDirection
{
    Right = 0,
    Down = 1,
    Left = 2,
    Up = 3
}

/// <summary>网格坐标（列 x，行 y）。</summary>
public readonly record struct CellPoint(int X, int Y);

/// <summary>一面可旋转的镜子，IsSlash 为 true 表示 /，false 表示 \。</summary>
public sealed class MirrorState
{
    public MirrorState(int x, int y, bool isSlash)
    {
        X = x;
        Y = y;
        IsSlash = isSlash;
    }

    public int X { get; }
    public int Y { get; }
    public bool IsSlash { get; internal set; }
}

/// <summary>
/// 霓虹激光规则引擎：7×7 网格上有发射器、目标和若干镜子。
/// 点击镜子可在 / 与 \ 之间旋转，激光沿直线传播，遇镜转向，照到目标即过关。
/// 四关逐关推进，步数越少越好；纯 C# 实现，不含任何浏览器 API。
/// </summary>
public sealed class LaserMazeGame
{
    public const int GridSize = 7;

    private sealed record MirrorSetup(int X, int Y, bool IsSlash);

    private sealed record LaserLevel(
        int EmitterX,
        int EmitterY,
        LaserDirection Direction,
        int TargetX,
        int TargetY,
        MirrorSetup[] Mirrors);

    private static readonly LaserLevel[] Levels =
    {
        new(0, 3, LaserDirection.Right, 3, 0, new[]
        {
            new MirrorSetup(3, 3, false)
        }),
        new(0, 1, LaserDirection.Right, 6, 4, new[]
        {
            new MirrorSetup(3, 1, true),
            new MirrorSetup(3, 4, true)
        }),
        new(0, 5, LaserDirection.Right, 5, 0, new[]
        {
            new MirrorSetup(2, 5, false),
            new MirrorSetup(2, 2, false),
            new MirrorSetup(5, 2, false)
        }),
        new(0, 0, LaserDirection.Right, 6, 2, new[]
        {
            new MirrorSetup(3, 0, true),
            new MirrorSetup(3, 4, false),
            new MirrorSetup(1, 4, true),
            new MirrorSetup(1, 2, false)
        })
    };

    private static readonly int[] Dx = { 1, 0, -1, 0 };
    private static readonly int[] Dy = { 0, 1, 0, -1 };

    private readonly List<MirrorState> _mirrors = new();
    private readonly List<CellPoint> _beam = new();
    private LaserLevel _level = Levels[0];

    public LaserStatus Status { get; private set; } = LaserStatus.Ready;
    public int LevelIndex { get; private set; }
    public int TotalLevels => Levels.Length;
    public int Moves { get; private set; }
    public int TotalMoves { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public int EmitterX { get; private set; }
    public int EmitterY { get; private set; }
    public LaserDirection EmitterDirection { get; private set; }
    public int TargetX { get; private set; }
    public int TargetY { get; private set; }
    public bool TargetHit { get; private set; }
    public string Feedback { get; private set; } = "点击镜子旋转，引导激光照向目标";
    public IReadOnlyList<MirrorState> Mirrors => _mirrors;
    public IReadOnlyList<CellPoint> Beam => _beam;

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        LevelIndex = 0;
        TotalMoves = 0;
        IsNewBest = false;
        Status = LaserStatus.Playing;
        LoadLevel();
        Feedback = "点击镜子旋转，引导激光照向目标";
    }

    /// <summary>点击某格：有镜子就旋转它并重新计算光路，返回是否真的转动了镜子。</summary>
    public bool ToggleMirror(int x, int y)
    {
        if (Status != LaserStatus.Playing)
        {
            return false;
        }

        MirrorState? mirror = FindMirror(x, y);
        if (mirror is null)
        {
            return false;
        }

        mirror.IsSlash = !mirror.IsSlash;
        Moves++;
        TotalMoves++;

        bool hit = ComputeBeam();
        if (hit)
        {
            OnTargetReached();
        }

        return true;
    }

    public bool NextLevel()
    {
        if (Status != LaserStatus.LevelClear || LevelIndex >= Levels.Length - 1)
        {
            return false;
        }

        LevelIndex++;
        LoadLevel();
        Status = LaserStatus.Playing;
        Feedback = $"第 {LevelIndex + 1} 关 · 点击镜子调整光路";
        return true;
    }

    private void LoadLevel()
    {
        _level = Levels[LevelIndex];
        EmitterX = _level.EmitterX;
        EmitterY = _level.EmitterY;
        EmitterDirection = _level.Direction;
        TargetX = _level.TargetX;
        TargetY = _level.TargetY;
        Moves = 0;
        _mirrors.Clear();
        foreach (MirrorSetup setup in _level.Mirrors)
        {
            _mirrors.Add(new MirrorState(setup.X, setup.Y, setup.IsSlash));
        }

        TargetHit = ComputeBeam();
    }

    private MirrorState? FindMirror(int x, int y)
    {
        foreach (MirrorState mirror in _mirrors)
        {
            if (mirror.X == x && mirror.Y == y)
            {
                return mirror;
            }
        }

        return null;
    }

    private bool ComputeBeam()
    {
        _beam.Clear();
        int x = _level.EmitterX;
        int y = _level.EmitterY;
        LaserDirection dir = _level.Direction;
        _beam.Add(new CellPoint(x, y));
        var visited = new HashSet<int>();
        bool hit = false;

        for (int step = 0; step < GridSize * GridSize * 4; step++)
        {
            int stateKey = ((y * GridSize + x) * 4) + (int)dir;
            if (!visited.Add(stateKey))
            {
                break;
            }

            int nx = x + Dx[(int)dir];
            int ny = y + Dy[(int)dir];
            if (nx < 0 || nx >= GridSize || ny < 0 || ny >= GridSize)
            {
                break;
            }

            x = nx;
            y = ny;
            _beam.Add(new CellPoint(x, y));

            if (x == _level.TargetX && y == _level.TargetY)
            {
                hit = true;
                break;
            }

            MirrorState? mirror = FindMirror(x, y);
            if (mirror is not null)
            {
                dir = Reflect(dir, mirror.IsSlash);
            }
        }

        TargetHit = hit;
        return hit;
    }

    private static LaserDirection Reflect(LaserDirection dir, bool isSlash)
    {
        if (isSlash)
        {
            return dir switch
            {
                LaserDirection.Right => LaserDirection.Up,
                LaserDirection.Up => LaserDirection.Right,
                LaserDirection.Left => LaserDirection.Down,
                LaserDirection.Down => LaserDirection.Left,
                _ => dir
            };
        }

        return dir switch
        {
            LaserDirection.Right => LaserDirection.Down,
            LaserDirection.Down => LaserDirection.Right,
            LaserDirection.Left => LaserDirection.Up,
            LaserDirection.Up => LaserDirection.Left,
            _ => dir
        };
    }

    private void OnTargetReached()
    {
        if (LevelIndex >= Levels.Length - 1)
        {
            Status = LaserStatus.Over;
            Feedback = $"全部通关！共 {TotalMoves} 步";
            if (Best == 0 || TotalMoves < Best)
            {
                Best = TotalMoves;
                IsNewBest = true;
            }

            return;
        }

        Status = LaserStatus.LevelClear;
        Feedback = $"第 {LevelIndex + 1} 关完成！用了 {Moves} 步";
    }
}
