namespace NetGame.Link.Game;

/// <summary>
/// 霓虹连连看的规则层：两张图案相同、且能用不超过两个拐点的折线连起来的牌可以消掉，
/// 折线允许绕出棋盘外的一圈通道。倒计时、连击、提示扣时、无解自动重排都在这里，
/// 不引用任何浏览器 API，可以脱离 WASM 在普通 .NET 里跑断言。
/// </summary>
public sealed class LinkGame
{
    public const int Columns = 8;
    public const int Rows = 6;
    public const int KindCount = 10;
    public const double RoundSeconds = 120;
    public const double PairBonusSeconds = 1.5;
    public const double HintCost = 3;
    public const double ShuffleCost = 5;
    public const double EffectSeconds = 0.3;
    public const double ComboWindow = 2.4;

    private static readonly int[] DirX = { 1, -1, 0, 0 };
    private static readonly int[] DirY = { 0, 0, 1, -1 };

    private readonly int[] _cells = new int[Columns * Rows];
    private readonly List<GridPoint> _path = new();
    private readonly List<GridPoint> _scratch = new();
    private readonly Random _random;

    public LinkGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public LinkStatus Status { get; private set; } = LinkStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public bool IsNewRecord { get; private set; }
    public int Selected { get; private set; } = -1;
    public int Combo { get; private set; }
    public double ComboTime { get; private set; }
    public double TimeLeft { get; private set; } = RoundSeconds;
    public int HintA { get; private set; } = -1;
    public int HintB { get; private set; } = -1;
    public double HintTime { get; private set; }
    public double EffectTime { get; private set; }
    public int ClearedPairs { get; private set; }
    public int AutoShuffles { get; private set; }

    /// <summary>最近一次成功连上的折线（含两端与拐点，坐标可能越出棋盘一圈）。</summary>
    public IReadOnlyList<GridPoint> Path => _path;

    public int CellCount => _cells.Length;

    /// <summary>剩余可消的对数。</summary>
    public int RemainingPairs
    {
        get
        {
            int count = 0;
            foreach (int cell in _cells)
            {
                if (cell != 0)
                {
                    count++;
                }
            }

            return count / 2;
        }
    }

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    /// <summary>指定格子的图案编号，0 表示已消掉。</summary>
    public int KindAt(int index)
    {
        return index < 0 || index >= _cells.Length ? 0 : _cells[index];
    }

    public void Start()
    {
        Score = 0;
        ClearedPairs = 0;
        AutoShuffles = 0;
        Combo = 0;
        ComboTime = 0;
        Selected = -1;
        IsNewRecord = false;
        TimeLeft = RoundSeconds;
        HintA = -1;
        HintB = -1;
        HintTime = 0;
        EffectTime = 0;
        _path.Clear();
        BuildBoard();
        Status = LinkStatus.Running;
    }

    public void Restart()
    {
        Start();
    }

    /// <summary>点一张牌：先选中，再点同图案且连得上的第二张即消除。</summary>
    public PickOutcome Pick(int index)
    {
        if (Status != LinkStatus.Running || index < 0 || index >= _cells.Length)
        {
            return PickOutcome.Ignored;
        }

        if (_cells[index] == 0)
        {
            return PickOutcome.Ignored;
        }

        if (Selected < 0)
        {
            Selected = index;
            return PickOutcome.Selected;
        }

        if (Selected == index)
        {
            Selected = -1;
            return PickOutcome.Deselected;
        }

        if (_cells[Selected] != _cells[index])
        {
            Selected = index;
            return PickOutcome.Switched;
        }

        int first = Selected;
        if (!TryBuildPath(first % Columns, first / Columns, index % Columns, index / Columns, _path))
        {
            return PickOutcome.Blocked;
        }

        _cells[first] = 0;
        _cells[index] = 0;
        Selected = -1;
        ApplyMatch();

        if (RemainingPairs == 0)
        {
            Finish(true);
            return PickOutcome.Matched;
        }

        // 消完这一对后若已无解，自动重排剩余图案，避免卡死。
        if (!TryFindMove(-1, out _, out _))
        {
            AutoShuffles++;
            ShuffleRemaining();
        }

        return PickOutcome.Matched;
    }

    /// <summary>提示一对可消的牌，代价是 3 秒。</summary>
    public bool Hint()
    {
        if (Status != LinkStatus.Running)
        {
            return false;
        }

        if (!TryFindMove(Selected, out int a, out int b))
        {
            return false;
        }

        HintA = a;
        HintB = b;
        HintTime = 2.6;
        SpendTime(HintCost);
        return true;
    }

    /// <summary>手动打乱剩余图案，代价是 5 秒。</summary>
    public bool ShuffleBoard()
    {
        if (Status != LinkStatus.Running)
        {
            return false;
        }

        Selected = -1;
        HintA = -1;
        HintB = -1;
        HintTime = 0;
        SpendTime(ShuffleCost);
        return ShuffleRemaining();
    }

    public void Update(double dt)
    {
        if (Status != LinkStatus.Running || dt <= 0)
        {
            return;
        }

        if (EffectTime > 0)
        {
            EffectTime = Math.Max(0, EffectTime - dt);
        }

        if (HintTime > 0)
        {
            HintTime = Math.Max(0, HintTime - dt);
        }

        if (ComboTime > 0)
        {
            ComboTime -= dt;
            if (ComboTime <= 0)
            {
                ComboTime = 0;
                Combo = 0;
            }
        }

        TimeLeft -= dt;
        if (TimeLeft <= 0)
        {
            TimeLeft = 0;
            Finish(false);
        }
    }

    /// <summary>两张牌之间是否存在不超过两个拐点的通路。</summary>
    public bool CanLink(int a, int b)
    {
        if (a == b || a < 0 || b < 0 || a >= _cells.Length || b >= _cells.Length)
        {
            return false;
        }

        if (_cells[a] == 0 || _cells[a] != _cells[b])
        {
            return false;
        }

        return TryBuildPath(a % Columns, a / Columns, b % Columns, b / Columns, _scratch);
    }

    /// <summary>至少找出一对可消的牌，找不到说明死局。</summary>
    public bool TryFindMove(int exclude, out int a, out int b)
    {
        a = -1;
        b = -1;

        for (int i = 0; i < _cells.Length; i++)
        {
            if (_cells[i] == 0 || i == exclude)
            {
                continue;
            }

            for (int j = i + 1; j < _cells.Length; j++)
            {
                if (_cells[j] == 0 || j == exclude || _cells[j] != _cells[i])
                {
                    continue;
                }

                if (CanLink(i, j))
                {
                    a = i;
                    b = j;
                    return true;
                }
            }
        }

        return false;
    }

    /// <summary>测试与调试用：直接铺一副棋盘（0 为空，1..KindCount 为图案）。</summary>
    public bool LoadBoard(IReadOnlyList<int> cells)
    {
        if (cells is null || cells.Count != _cells.Length)
        {
            return false;
        }

        for (int i = 0; i < _cells.Length; i++)
        {
            _cells[i] = cells[i];
        }

        Score = 0;
        ClearedPairs = 0;
        Combo = 0;
        ComboTime = 0;
        Selected = -1;
        IsNewRecord = false;
        TimeLeft = RoundSeconds;
        HintA = -1;
        HintB = -1;
        HintTime = 0;
        EffectTime = 0;
        _path.Clear();
        Status = LinkStatus.Running;
        return true;
    }

    /// <summary>测试用：直接改剩余时间。</summary>
    public void SetTimeLeft(double seconds)
    {
        TimeLeft = Math.Clamp(seconds, 0, RoundSeconds);
    }

    private void SpendTime(double seconds)
    {
        TimeLeft = Math.Max(0, TimeLeft - seconds);
        if (TimeLeft <= 0)
        {
            Finish(false);
        }
    }

    private void ApplyMatch()
    {
        ClearedPairs++;
        Combo++;
        ComboTime = ComboWindow;

        // 连击每层多给 2 分，封顶 10 分。
        Score += 10 + Math.Min(Combo - 1, 5) * 2;
        TimeLeft = Math.Min(RoundSeconds, TimeLeft + PairBonusSeconds);

        HintA = -1;
        HintB = -1;
        HintTime = 0;
        EffectTime = EffectSeconds;
    }

    private void Finish(bool cleared)
    {
        if (Status != LinkStatus.Running)
        {
            return;
        }

        Status = cleared ? LinkStatus.Cleared : LinkStatus.TimeUp;

        // 清空全部图案时把剩下的秒数折算成奖励分。
        if (cleared)
        {
            Score += (int)Math.Round(TimeLeft * 4);
        }

        Selected = -1;
        HintA = -1;
        HintB = -1;
        HintTime = 0;

        IsNewRecord = Score > 0 && Score > BestScore;
        if (IsNewRecord)
        {
            BestScore = Score;
        }
    }

    private void BuildBoard()
    {
        var values = new List<int>(_cells.Length);
        int pair = 0;
        for (int i = 0; i < _cells.Length; i += 2)
        {
            int kind = 1 + pair % KindCount;
            values.Add(kind);
            values.Add(kind);
            pair++;
        }

        for (int attempt = 0; attempt < 200; attempt++)
        {
            ShuffleList(values);
            values.CopyTo(_cells);
            if (TryFindMove(-1, out _, out _))
            {
                return;
            }
        }
    }

    private bool ShuffleRemaining()
    {
        var values = new List<int>();
        for (int i = 0; i < _cells.Length; i++)
        {
            if (_cells[i] != 0)
            {
                values.Add(_cells[i]);
            }
        }

        int count = values.Count;
        if (count == 0)
        {
            return false;
        }

        var slots = new List<int>(_cells.Length);
        for (int i = 0; i < _cells.Length; i++)
        {
            slots.Add(i);
        }

        // 重排是把剩余图案重新撒到整块棋盘上（而不是只换原有格子的位置），
        // 这样被围死的牌也能被打散，不会出现怎么打乱都无解的情况。
        for (int attempt = 0; attempt < 300; attempt++)
        {
            ShuffleList(values);
            ShuffleList(slots);
            Array.Clear(_cells, 0, _cells.Length);

            for (int i = 0; i < count; i++)
            {
                _cells[slots[i]] = values[i];
            }

            if (TryFindMove(-1, out _, out _))
            {
                return true;
            }
        }

        return false;
    }

    private void ShuffleList(List<int> values)
    {
        for (int i = values.Count - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            int temp = values[i];
            values[i] = values[j];
            values[j] = temp;
        }
    }

    private bool TryBuildPath(int ax, int ay, int bx, int by, List<GridPoint> path)
    {
        path.Clear();

        // 0 拐：同一行或同一列，且中间全空。
        if (IsStraightClear(ax, ay, bx, by))
        {
            AddPoint(path, ax, ay);
            AddPoint(path, bx, by);
            return true;
        }

        // 1 拐：两个候选拐角任选其一。
        if (TryCorner(ax, ay, bx, by, out int cx, out int cy))
        {
            AddPoint(path, ax, ay);
            AddPoint(path, cx, cy);
            AddPoint(path, bx, by);
            return true;
        }

        // 2 拐：先沿四个方向直走到任意空格 r，再从 r 用 1 拐接到终点。
        for (int d = 0; d < 4; d++)
        {
            int rx = ax;
            int ry = ay;

            while (true)
            {
                rx += DirX[d];
                ry += DirY[d];
                if (!Passable(rx, ry))
                {
                    break;
                }

                if (IsStraightClear(rx, ry, bx, by))
                {
                    AddPoint(path, ax, ay);
                    AddPoint(path, rx, ry);
                    AddPoint(path, bx, by);
                    return true;
                }

                if (!TryCorner(rx, ry, bx, by, out cx, out cy))
                {
                    continue;
                }

                AddPoint(path, ax, ay);
                AddPoint(path, rx, ry);
                AddPoint(path, cx, cy);
                AddPoint(path, bx, by);
                return true;
            }
        }

        return false;
    }

    private bool TryCorner(int x1, int y1, int x2, int y2, out int cx, out int cy)
    {
        if (Passable(x2, y1) && IsStraightClear(x1, y1, x2, y1) && IsStraightClear(x2, y1, x2, y2))
        {
            cx = x2;
            cy = y1;
            return true;
        }

        if (Passable(x1, y2) && IsStraightClear(x1, y1, x1, y2) && IsStraightClear(x1, y2, x2, y2))
        {
            cx = x1;
            cy = y2;
            return true;
        }

        cx = 0;
        cy = 0;
        return false;
    }

    private bool IsStraightClear(int x1, int y1, int x2, int y2)
    {
        if (x1 != x2 && y1 != y2)
        {
            return false;
        }

        int dx = Math.Sign(x2 - x1);
        int dy = Math.Sign(y2 - y1);
        int x = x1 + dx;
        int y = y1 + dy;
        int guard = 0;

        while ((x != x2 || y != y2) && guard < 64)
        {
            if (!Passable(x, y))
            {
                return false;
            }

            x += dx;
            y += dy;
            guard++;
        }

        return true;
    }

    /// <summary>棋盘内必须是空格；棋盘外那一圈永远可以走。</summary>
    private bool Passable(int x, int y)
    {
        if (x < -1 || x > Columns || y < -1 || y > Rows)
        {
            return false;
        }

        if (x < 0 || x >= Columns || y < 0 || y >= Rows)
        {
            return true;
        }

        return _cells[y * Columns + x] == 0;
    }

    private static void AddPoint(List<GridPoint> path, int x, int y)
    {
        if (path.Count > 0)
        {
            GridPoint last = path[path.Count - 1];
            if (last.X == x && last.Y == y)
            {
                return;
            }

            // 与前一段共线时直接延长，折线只保留真正的拐点。
            if (path.Count > 1)
            {
                GridPoint prev = path[path.Count - 2];
                if ((prev.X == last.X && last.X == x) || (prev.Y == last.Y && last.Y == y))
                {
                    path[path.Count - 1] = new GridPoint(x, y);
                    return;
                }
            }
        }

        path.Add(new GridPoint(x, y));
    }
}
