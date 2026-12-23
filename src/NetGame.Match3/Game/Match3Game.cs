namespace NetGame.Match3.Game;

/// <summary>
/// 霓虹三消的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 8×8 棋盘、6 种宝石，交换相邻两颗后必须形成三连，否则回滚；
/// 消除后上方宝石下落、顶部补新宝石，能继续连成三连就形成连锁并叠加倍率。
/// 每步消耗一次移动机会，机会用完后结算最高分。
/// </summary>
public sealed class Match3Game
{
    public const int Columns = 8;
    public const int Rows = 8;
    public const int GemKinds = 6;
    public const int StartMoves = 30;
    public const int PointsPerGem = 15;

    private const double ClearSeconds = 0.2;
    private const double FallSeconds = 0.18;
    private const double SwapSeconds = 0.12;

    private readonly int[] _cells = new int[Columns * Rows];
    private readonly Random _random;
    private readonly List<int> _clears = new();
    private readonly List<GemFall> _falls = new();
    private readonly List<int> _matches = new();

    private double _phaseTimer;
    private double _phaseDuration = 1;
    private int _chain;
    private int _swapA = -1;
    private int _swapB = -1;
    private int _lastGain;

    public Match3Game(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        FillBoard();
        Phase = ResolvePhase.Idle;
        Status = Match3Status.Ready;
    }

    public Match3Status Status { get; private set; }
    public ResolvePhase Phase { get; private set; }
    public int CellCount => _cells.Length;
    public int Score { get; private set; }
    public int Moves { get; private set; }
    public int BestScore { get; private set; }
    public int Chain => _chain;
    public int MaxChain { get; private set; }
    public int LastGain => _lastGain;
    public bool IsNewRecord { get; private set; }
    public IReadOnlyList<int> Clears => _clears;
    public IReadOnlyList<GemFall> Falls => _falls;
    public int SwapA => _swapA;
    public int SwapB => _swapB;

    /// <summary>当前阶段的动画进度 0→1，等待操作时固定为 1。</summary>
    public double PhaseProgress
    {
        get
        {
            if (Phase == ResolvePhase.Idle || _phaseDuration <= 0)
            {
                return 1;
            }

            double progress = 1 - _phaseTimer / _phaseDuration;
            return progress < 0 ? 0 : progress > 1 ? 1 : progress;
        }
    }

    public int KindAt(int index)
    {
        return index >= 0 && index < _cells.Length ? _cells[index] : 0;
    }

    public void SetBestScore(int score)
    {
        if (score > BestScore)
        {
            BestScore = score;
        }
    }

    /// <summary>开始一局，重置分数与移动机会。</summary>
    public void Start()
    {
        Score = 0;
        Moves = StartMoves;
        _chain = 0;
        MaxChain = 0;
        _lastGain = 0;
        IsNewRecord = false;
        _clears.Clear();
        _falls.Clear();
        _matches.Clear();
        _swapA = -1;
        _swapB = -1;
        FillBoard();
        Phase = ResolvePhase.Idle;
        _phaseTimer = 0;
        _phaseDuration = 1;
        Status = Match3Status.Running;
    }

    public void Restart()
    {
        Start();
    }

    /// <summary>用指定棋盘开始一局（测试与关卡复现用）。</summary>
    public void LoadBoard(int[] cells, int moves)
    {
        if (cells is null || cells.Length != _cells.Length)
        {
            throw new ArgumentException("棋盘尺寸不匹配", nameof(cells));
        }

        for (int i = 0; i < _cells.Length; i++)
        {
            _cells[i] = Math.Clamp(cells[i], 0, GemKinds);
        }

        Score = 0;
        Moves = Math.Max(0, moves);
        _chain = 0;
        MaxChain = 0;
        _lastGain = 0;
        IsNewRecord = false;
        _clears.Clear();
        _falls.Clear();
        _matches.Clear();
        _swapA = -1;
        _swapB = -1;
        Phase = ResolvePhase.Idle;
        _phaseTimer = 0;
        _phaseDuration = 1;
        Status = Match3Status.Running;
    }

    /// <summary>
    /// 交换两个相邻格子：形不成三连就立刻换回并返回 false；
    /// 交换成功扣除一次移动机会，随后进入消除、下落、连锁的动画阶段。
    /// </summary>
    public bool TrySwap(int a, int b)
    {
        if (Status != Match3Status.Running || Phase != ResolvePhase.Idle)
        {
            return false;
        }

        if (!IsAdjacent(a, b))
        {
            return false;
        }

        if (_cells[a] == 0 || _cells[b] == 0 || _cells[a] == _cells[b])
        {
            return false;
        }

        SwapCells(a, b);
        List<int> matches = FindMatches();
        if (matches.Count == 0)
        {
            SwapCells(a, b);
            return false;
        }

        Moves = Math.Max(0, Moves - 1);
        _chain = 0;
        _lastGain = 0;
        _swapA = a;
        _swapB = b;
        _matches.Clear();
        _matches.AddRange(matches);
        BeginPhase(ResolvePhase.Swapping, SwapSeconds);
        return true;
    }

    /// <summary>推进当前动画阶段；所有阶段结束后回到等待操作。</summary>
    public void Update(double dt)
    {
        if (dt <= 0 || Phase == ResolvePhase.Idle)
        {
            return;
        }

        _phaseTimer -= dt;
        if (_phaseTimer > 0)
        {
            return;
        }

        switch (Phase)
        {
            case ResolvePhase.Swapping:
                _swapA = -1;
                _swapB = -1;
                _chain = 1;
                BeginClearing(_matches);
                break;
            case ResolvePhase.Clearing:
                DropAndRefill();
                break;
            case ResolvePhase.Falling:
                ContinueResolve();
                break;
        }
    }

    /// <summary>把动画一路结算到等待操作，方便测试与无动画场景。</summary>
    public void Settle(int maxSteps = 128)
    {
        int guard = 0;
        while (Phase != ResolvePhase.Idle && guard < maxSteps)
        {
            double dt = _phaseTimer > 0 ? _phaseTimer + 0.001 : 0.05;
            Update(dt);
            guard++;
        }
    }

    public bool HasMatch()
    {
        return FindMatches().Count > 0;
    }

    /// <summary>是否存在能形成三连的相邻交换。</summary>
    public bool HasAvailableMove()
    {
        for (int row = 0; row < Rows; row++)
        {
            for (int col = 0; col < Columns; col++)
            {
                int index = row * Columns + col;

                if (col + 1 < Columns)
                {
                    int right = index + 1;
                    SwapCells(index, right);
                    bool found = FindMatches().Count > 0;
                    SwapCells(index, right);
                    if (found)
                    {
                        return true;
                    }
                }

                if (row + 1 < Rows)
                {
                    int down = index + Columns;
                    SwapCells(index, down);
                    bool found = FindMatches().Count > 0;
                    SwapCells(index, down);
                    if (found)
                    {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /// <summary>重排现有宝石；只有在没有可用交换时才会被自动调用。</summary>
    public void ShuffleBoard()
    {
        int[] pool = new int[_cells.Length];
        Array.Copy(_cells, pool, _cells.Length);

        for (int attempt = 0; attempt < 40; attempt++)
        {
            for (int i = pool.Length - 1; i > 0; i--)
            {
                int j = _random.Next(i + 1);
                (pool[i], pool[j]) = (pool[j], pool[i]);
            }

            Array.Copy(pool, _cells, _cells.Length);
            if (!HasMatch() && HasAvailableMove())
            {
                return;
            }
        }

        int guard = 0;
        do
        {
            for (int i = 0; i < _cells.Length; i++)
            {
                _cells[i] = _random.Next(1, GemKinds + 1);
            }

            RemoveMatches();
            guard++;
        }
        while (!HasAvailableMove() && guard < 20);
    }

    private void BeginPhase(ResolvePhase phase, double duration)
    {
        Phase = phase;
        _phaseTimer = duration;
        _phaseDuration = duration;
    }

    private void BeginClearing(List<int> matches)
    {
        _clears.Clear();
        _clears.AddRange(matches);
        _falls.Clear();

        int gain = _clears.Count * PointsPerGem * Math.Max(1, _chain);
        Score += gain;
        _lastGain = gain;
        if (_chain > MaxChain)
        {
            MaxChain = _chain;
        }

        BeginPhase(ResolvePhase.Clearing, ClearSeconds);
    }

    private void DropAndRefill()
    {
        foreach (int index in _clears)
        {
            _cells[index] = 0;
        }

        _clears.Clear();
        _falls.Clear();

        for (int col = 0; col < Columns; col++)
        {
            int writeRow = Rows - 1;
            for (int row = Rows - 1; row >= 0; row--)
            {
                int kind = _cells[row * Columns + col];
                if (kind == 0)
                {
                    continue;
                }

                if (writeRow != row)
                {
                    _cells[writeRow * Columns + col] = kind;
                    _cells[row * Columns + col] = 0;
                    _falls.Add(new GemFall(col, row, writeRow, kind));
                }

                writeRow--;
            }

            int missing = writeRow + 1;
            for (int row = writeRow; row >= 0; row--)
            {
                int kind = _random.Next(1, GemKinds + 1);
                _cells[row * Columns + col] = kind;
                _falls.Add(new GemFall(col, row - missing, row, kind));
            }
        }

        BeginPhase(ResolvePhase.Falling, FallSeconds);
    }

    private void ContinueResolve()
    {
        _falls.Clear();
        List<int> matches = FindMatches();

        if (matches.Count > 0)
        {
            _chain++;
            BeginClearing(matches);
            return;
        }

        _chain = 0;
        _clears.Clear();
        _swapA = -1;
        _swapB = -1;
        Phase = ResolvePhase.Idle;
        _phaseTimer = 0;
        _phaseDuration = 1;

        if (Moves <= 0)
        {
            Status = Match3Status.Over;
            IsNewRecord = Score > 0 && Score > BestScore;
            if (IsNewRecord)
            {
                BestScore = Score;
            }

            return;
        }

        if (!HasAvailableMove())
        {
            ShuffleBoard();
        }
    }

    private bool IsAdjacent(int a, int b)
    {
        if (a < 0 || a >= _cells.Length || b < 0 || b >= _cells.Length || a == b)
        {
            return false;
        }

        int rowA = a / Columns;
        int colA = a % Columns;
        int rowB = b / Columns;
        int colB = b % Columns;
        return Math.Abs(rowA - rowB) + Math.Abs(colA - colB) == 1;
    }

    private void SwapCells(int a, int b)
    {
        (_cells[a], _cells[b]) = (_cells[b], _cells[a]);
    }

    /// <summary>找出当前棋盘上所有三连及以上的格子，按索引升序返回。</summary>
    private List<int> FindMatches()
    {
        bool[] flags = new bool[_cells.Length];

        for (int row = 0; row < Rows; row++)
        {
            int runStart = 0;
            for (int col = 1; col <= Columns; col++)
            {
                int kind = _cells[row * Columns + runStart];
                bool same = col < Columns
                    && kind != 0
                    && _cells[row * Columns + col] == kind;

                if (same)
                {
                    continue;
                }

                if (kind != 0 && col - runStart >= 3)
                {
                    for (int i = runStart; i < col; i++)
                    {
                        flags[row * Columns + i] = true;
                    }
                }

                runStart = col;
            }
        }

        for (int col = 0; col < Columns; col++)
        {
            int runStart = 0;
            for (int row = 1; row <= Rows; row++)
            {
                int kind = _cells[runStart * Columns + col];
                bool same = row < Rows
                    && kind != 0
                    && _cells[row * Columns + col] == kind;

                if (same)
                {
                    continue;
                }

                if (kind != 0 && row - runStart >= 3)
                {
                    for (int i = runStart; i < row; i++)
                    {
                        flags[i * Columns + col] = true;
                    }
                }

                runStart = row;
            }
        }

        var result = new List<int>();
        for (int i = 0; i < flags.Length; i++)
        {
            if (flags[i])
            {
                result.Add(i);
            }
        }

        return result;
    }

    private void RemoveMatches()
    {
        int guard = 0;
        while (HasMatch() && guard < 200)
        {
            List<int> matches = FindMatches();
            foreach (int index in matches)
            {
                _cells[index] = _random.Next(1, GemKinds + 1);
            }

            guard++;
        }
    }

    private void FillBoard()
    {
        for (int i = 0; i < _cells.Length; i++)
        {
            _cells[i] = _random.Next(1, GemKinds + 1);
        }

        RemoveMatches();

        int guard = 0;
        while (!HasAvailableMove() && guard < 20)
        {
            ShuffleBoard();
            guard++;
        }
    }
}
