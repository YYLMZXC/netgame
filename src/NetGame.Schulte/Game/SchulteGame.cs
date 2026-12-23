namespace NetGame.Schulte.Game;

/// <summary>一局舒尔特方格的状态。</summary>
public enum SchulteStatus
{
    Ready,
    Playing,
    Won
}

/// <summary>
/// 霓虹舒尔特方格规则引擎：5×5 格子随机填入 1~25，按从小到大的顺序点击，
/// 用时越短越好；点错会被计为失误。计时与判定全部在纯 C# 里完成。
/// </summary>
public sealed class SchulteGame
{
    public const int Size = 5;
    public const int Cells = Size * Size;

    private readonly Random _random;
    private readonly int[] _grid = new int[Cells];
    private DateTime _start;
    private TimeSpan _elapsedAtFinish;

    public SchulteGame()
        : this(Environment.TickCount)
    {
    }

    public SchulteGame(int seed)
    {
        _random = new Random(seed);
    }

    public SchulteStatus Status { get; private set; } = SchulteStatus.Ready;

    public IReadOnlyList<int> Grid => _grid;

    /// <summary>下一个需要点到的数字（1~25），完成后为 26。</summary>
    public int Next { get; private set; } = 1;

    public int Clicks { get; private set; }

    public int Mistakes { get; private set; }

    public TimeSpan BestTime { get; private set; }

    public bool IsNewBest { get; private set; }

    public TimeSpan Elapsed
    {
        get
        {
            if (Status == SchulteStatus.Ready)
            {
                return TimeSpan.Zero;
            }

            return Status == SchulteStatus.Won ? _elapsedAtFinish : DateTime.UtcNow - _start;
        }
    }

    public double ElapsedSeconds => Elapsed.TotalSeconds;

    public double BestSeconds => BestTime.TotalSeconds;

    public void SetBest(double bestSeconds)
    {
        if (bestSeconds > 0)
        {
            BestTime = TimeSpan.FromSeconds(bestSeconds);
        }
    }

    public void Start()
    {
        for (int i = 0; i < Cells; i++)
        {
            _grid[i] = i + 1;
        }

        // Fisher-Yates 洗牌
        for (int i = Cells - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (_grid[i], _grid[j]) = (_grid[j], _grid[i]);
        }

        Next = 1;
        Clicks = 0;
        Mistakes = 0;
        IsNewBest = false;
        _start = DateTime.UtcNow;
        Status = SchulteStatus.Playing;
    }

    /// <summary>点击索引 0~24 的格子，返回是否点中了当前目标。</summary>
    public bool Click(int index)
    {
        if (Status != SchulteStatus.Playing || index < 0 || index >= Cells)
        {
            return false;
        }

        Clicks++;
        if (_grid[index] == Next)
        {
            Next++;
            if (Next > Cells)
            {
                _elapsedAtFinish = DateTime.UtcNow - _start;
                Status = SchulteStatus.Won;
                if (BestTime == TimeSpan.Zero || _elapsedAtFinish < BestTime)
                {
                    BestTime = _elapsedAtFinish;
                    IsNewBest = true;
                }
            }

            return true;
        }

        Mistakes++;
        return false;
    }
}
