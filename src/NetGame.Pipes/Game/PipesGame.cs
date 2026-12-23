namespace NetGame.Pipes.Game;

/// <summary>一局水管工的阶段。</summary>
public enum PipesStatus
{
    Ready,
    Placing,
    Flowing,
    Over
}

/// <summary>局终原因。</summary>
public enum PipesResult
{
    None,
    Leak,
    Timeout
}

/// <summary>
/// 霓虹水管规则引擎：8×6 网格、可旋转的直管与弯管、从左上入水口出发沿管道推进，
/// 抵达右下出水口即过关并进入更快的一关；水走进死路或时间耗尽结束。
/// 全部逻辑在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class PipesGame
{
    public const int Cols = 8;
    public const int Rows = 6;
    public const int CellCount = Cols * Rows;

    /// <summary>方向位：上 1、右 2、下 4、左 8。</summary>
    public const int Up = 1;
    public const int Right = 2;
    public const int Down = 4;
    public const int Left = 8;

    private static readonly int[] Pieces = { Up | Down, Left | Right, Up | Right, Right | Down, Down | Left, Left | Up };
    private static readonly int[] Dx = { 0, 1, 0, -1 };
    private static readonly int[] Dy = { -1, 0, 1, 0 };
    private static readonly int[] Opposite = { 2, 3, 0, 1 };

    private readonly int[] _mask = new int[CellCount];
    private readonly bool[] _fixed = new bool[CellCount];
    private readonly bool[] _wet = new bool[CellCount];
    private readonly Random _random;

    private int _waterIndex = -1;
    private int _waterDir = 2;
    private double _flowTimer;
    private double _remaining;

    public PipesGame()
        : this(Environment.TickCount)
    {
    }

    public PipesGame(int seed)
    {
        _random = new Random(seed);
        Generate();
    }

    public PipesStatus Status { get; private set; } = PipesStatus.Ready;

    public PipesResult Result { get; private set; } = PipesResult.None;

    public int Level { get; private set; } = 1;

    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public int TimeLeft => Math.Max(0, (int)Math.Ceiling(_remaining));

    public int TimeLimit { get; private set; } = 40;

    public int WaterIndex => _waterIndex;

    public int WaterDirection => _waterDir;

    public double FlowSeconds => Math.Max(0.45, 1.15 - (Level - 1) * 0.06);

    public int OutletIndex => CellCount - 1;

    public int WaterLength
    {
        get
        {
            int count = 0;
            for (int i = 0; i < CellCount; i++)
            {
                if (_wet[i])
                {
                    count++;
                }
            }

            return count;
        }
    }

    public void SetBestScore(int value)
    {
        BestScore = Math.Max(0, value);
    }

    public void Start()
    {
        Level = 1;
        Score = 0;
        IsNewBest = false;
        Result = PipesResult.None;
        _remaining = TimeLimit;
        Generate();
        Status = PipesStatus.Placing;
    }

    /// <summary>顺时针旋转一格；固定件与已通水的格子不可旋转。</summary>
    public bool Rotate(int cell)
    {
        if ((Status != PipesStatus.Placing && Status != PipesStatus.Flowing)
            || cell < 0 || cell >= CellCount
            || _fixed[cell] || _wet[cell])
        {
            return false;
        }

        _mask[cell] = RotateClockwise(_mask[cell]);
        return true;
    }

    /// <summary>开始放水：水从入水口沿当前管道推进。</summary>
    public bool StartWater()
    {
        if (Status != PipesStatus.Placing)
        {
            return false;
        }

        Array.Clear(_wet);
        _wet[0] = true;
        _waterIndex = 0;
        _waterDir = 2;
        _flowTimer = 0;
        Status = PipesStatus.Flowing;
        return true;
    }

    public void Update(double deltaSeconds)
    {
        if (deltaSeconds <= 0 || (Status != PipesStatus.Placing && Status != PipesStatus.Flowing))
        {
            return;
        }

        _remaining -= deltaSeconds;
        if (_remaining <= 0)
        {
            _remaining = 0;
            Fail(PipesResult.Timeout);
            return;
        }

        if (Status != PipesStatus.Flowing)
        {
            return;
        }

        _flowTimer += deltaSeconds;
        int guard = 0;
        while (_flowTimer >= FlowSeconds && Status == PipesStatus.Flowing && guard < 40)
        {
            _flowTimer -= FlowSeconds;
            StepWater();
            guard++;
        }
    }

    public int CellMask(int cell) => _mask[cell];

    public bool CellFixed(int cell) => _fixed[cell];

    public bool CellWet(int cell) => _wet[cell];

    private void StepWater()
    {
        if (_waterIndex < 0)
        {
            Fail(PipesResult.Leak);
            return;
        }

        int dir = _waterDir;
        if ((_mask[_waterIndex] & (1 << dir)) == 0)
        {
            Fail(PipesResult.Leak);
            return;
        }

        int x = _waterIndex % Cols + Dx[dir];
        int y = _waterIndex / Cols + Dy[dir];
        if (x < 0 || x >= Cols || y < 0 || y >= Rows)
        {
            Fail(PipesResult.Leak);
            return;
        }

        int next = y * Cols + x;
        int entryBit = 1 << Opposite[dir];
        if (_wet[next] || (_mask[next] & entryBit) == 0)
        {
            Fail(PipesResult.Leak);
            return;
        }

        _wet[next] = true;
        _waterIndex = next;
        Score += 10;

        if (next == OutletIndex)
        {
            ClearLevel();
            return;
        }

        _waterDir = ExitDirection(next, entryBit);
    }

    private int ExitDirection(int cell, int entryBit)
    {
        int mask = _mask[cell];
        for (int dir = 0; dir < 4; dir++)
        {
            int bit = 1 << dir;
            if (bit != entryBit && (mask & bit) != 0)
            {
                return dir;
            }
        }

        return 0;
    }

    private void ClearLevel()
    {
        Score += 30 + (int)_remaining * 2;
        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }

        Level++;
        _remaining = TimeLimit;
        _waterIndex = -1;
        _waterDir = 2;
        _flowTimer = 0;
        Generate();
        Status = PipesStatus.Placing;
    }

    private void Fail(PipesResult result)
    {
        Status = PipesStatus.Over;
        Result = result;
        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }
    }

    private void Generate()
    {
        for (int cell = 0; cell < CellCount; cell++)
        {
            _mask[cell] = Pieces[_random.Next(Pieces.Length)];
            _fixed[cell] = false;
        }

        Array.Clear(_wet);
        _waterIndex = -1;
        _waterDir = 2;
        _flowTimer = 0;

        // 入水口在左上，水从左侧进入后向下；紧邻入水口下方的第一格保底带「上」接口，
        // 这样刚通水就至少能流进一格，不会因为随机到「左右直管」而立刻漏水。
        _mask[0] = Left | Down;
        _fixed[0] = true;
        int[] firstPieces = { Up | Down, Up | Right, Left | Up };
        _mask[Cols] = firstPieces[_random.Next(firstPieces.Length)];

        _mask[OutletIndex] = Up | Right;
        _fixed[OutletIndex] = true;
    }

    private static int RotateClockwise(int mask)
    {
        int rotated = 0;
        for (int dir = 0; dir < 4; dir++)
        {
            if ((mask & (1 << dir)) != 0)
            {
                rotated |= 1 << ((dir + 1) % 4);
            }
        }

        return rotated;
    }
}
