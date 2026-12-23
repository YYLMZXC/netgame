namespace NetGame.Lights.Game;

/// <summary>
/// 霓虹点灯（Lights Out）的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 5×5 棋盘上点一格会翻转它自己和上下左右四格，把所有灯熄灭即通关。
/// 开局不是手写关卡，而是从「全灭」倒着按若干次生成的，所以每一局都一定有解；
/// 每局还会用 GF(2) 消元算出最少需要几步，玩家可以拿它当目标，正正好走完就是完美通关。
/// </summary>
public sealed class LightsGame
{
    public const int Size = 5;
    public const int CellCount = Size * Size;

    private static readonly (int Dr, int Dc)[] Cross = { (0, 0), (-1, 0), (1, 0), (0, -1), (0, 1) };

    private readonly int[] _cells = new int[CellCount];
    private readonly List<int> _lastChanged = new();
    private readonly Random _random;

    public LightsGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public LightsStatus Status { get; private set; } = LightsStatus.Ready;
    public int Moves { get; private set; }
    public int OnCount { get; private set; }
    public int OptimalMoves { get; private set; }
    public int SolvedCount { get; private set; }
    public int PerfectCount { get; private set; }
    public bool WasPerfect { get; private set; }
    public int LastMove { get; private set; } = -1;
    public IReadOnlyList<int> LastChanged => _lastChanged;

    public int At(int index) => index >= 0 && index < CellCount ? _cells[index] : 0;

    public void SetPerfectCount(int value)
    {
        if (value > PerfectCount)
        {
            PerfectCount = value;
        }
    }

    /// <summary>生成一局新灯阵（保证有解）并开始。</summary>
    public void Start()
    {
        Array.Clear(_cells, 0, _cells.Length);
        OnCount = 0;
        _lastChanged.Clear();
        LastMove = -1;
        Moves = 0;
        WasPerfect = false;

        int presses = _random.Next(7, 12);
        var pool = new List<int>(CellCount);
        for (int i = 0; i < CellCount; i++)
        {
            pool.Add(i);
        }

        for (int k = 0; k < presses && pool.Count > 0; k++)
        {
            int pick = _random.Next(pool.Count);
            Flip(pool[pick]);
            pool.RemoveAt(pick);
        }

        while (OnCount == 0)
        {
            Flip(_random.Next(CellCount));
        }

        _lastChanged.Clear();
        OptimalMoves = SolveMinimum(_cells).Count;
        Status = LightsStatus.Running;
    }

    /// <summary>回到准备状态，等待开始。</summary>
    public void Restart()
    {
        Array.Clear(_cells, 0, _cells.Length);
        OnCount = 0;
        Moves = 0;
        OptimalMoves = 0;
        LastMove = -1;
        WasPerfect = false;
        _lastChanged.Clear();
        Status = LightsStatus.Ready;
    }

    /// <summary>点一格：翻转十字五星，全部熄灭即通关。</summary>
    public ToggleOutcome Toggle(int index)
    {
        if (Status != LightsStatus.Running || index < 0 || index >= CellCount)
        {
            return ToggleOutcome.Idle;
        }

        Flip(index);
        Moves++;
        LastMove = index;

        if (OnCount == 0)
        {
            Finish();
            return ToggleOutcome.Solved;
        }

        return ToggleOutcome.Toggled;
    }

    private void Finish()
    {
        Status = LightsStatus.Over;
        SolvedCount++;

        if (OptimalMoves > 0 && Moves == OptimalMoves)
        {
            WasPerfect = true;
            PerfectCount++;
        }
    }

    private void Flip(int index)
    {
        _lastChanged.Clear();

        int row = index / Size;
        int col = index % Size;

        foreach ((int dr, int dc) in Cross)
        {
            int r = row + dr;
            int c = col + dc;
            if (r < 0 || r >= Size || c < 0 || c >= Size)
            {
                continue;
            }

            int cell = r * Size + c;
            _cells[cell] ^= 1;
            OnCount += _cells[cell] == 1 ? 1 : -1;
            _lastChanged.Add(cell);
        }
    }

    /// <summary>
    /// 在 GF(2) 上解「按哪些格」的方程组，返回步数最少的一组按法。
    /// 棋盘只有 25 个格子，消元后自由变量最多两个，直接枚举组合即可拿到最优解。
    /// </summary>
    private static List<int> SolveMinimum(int[] target)
    {
        const int n = CellCount;
        const uint body = (1u << n) - 1u;

        var rows = new uint[n];
        for (int cell = 0; cell < n; cell++)
        {
            int row = cell / Size;
            int col = cell % Size;
            uint mask = 0;

            foreach ((int dr, int dc) in Cross)
            {
                int r = row + dr;
                int c = col + dc;
                if (r < 0 || r >= Size || c < 0 || c >= Size)
                {
                    continue;
                }

                mask |= 1u << (r * Size + c);
            }

            rows[cell] = mask | (target[cell] == 1 ? 1u << n : 0u);
        }

        var pivotCols = new List<int>();
        int used = 0;

        for (int col = 0; col < n && used < n; col++)
        {
            int pivot = -1;
            for (int r = used; r < n; r++)
            {
                if (((rows[r] >> col) & 1u) == 1u)
                {
                    pivot = r;
                    break;
                }
            }

            if (pivot < 0)
            {
                continue;
            }

            (rows[used], rows[pivot]) = (rows[pivot], rows[used]);
            for (int r = 0; r < n; r++)
            {
                if (r != used && ((rows[r] >> col) & 1u) == 1u)
                {
                    rows[r] ^= rows[used];
                }
            }

            pivotCols.Add(col);
            used++;
        }

        for (int r = used; r < n; r++)
        {
            if ((rows[r] & body) == 0u && ((rows[r] >> n) & 1u) == 1u)
            {
                return new List<int>();
            }
        }

        uint particular = 0;
        for (int i = 0; i < pivotCols.Count; i++)
        {
            if (((rows[i] >> n) & 1u) == 1u)
            {
                particular |= 1u << pivotCols[i];
            }
        }

        var kernels = new List<uint>();
        for (int col = 0; col < n; col++)
        {
            if (pivotCols.Contains(col))
            {
                continue;
            }

            uint vector = 1u << col;
            for (int i = 0; i < pivotCols.Count; i++)
            {
                if (((rows[i] >> col) & 1u) == 1u)
                {
                    vector |= 1u << pivotCols[i];
                }
            }

            kernels.Add(vector);
        }

        uint best = particular;
        int bestWeight = Weight(particular);

        int combos = 1 << Math.Min(kernels.Count, 10);
        for (int mask = 1; mask < combos; mask++)
        {
            uint candidate = particular;
            for (int k = 0; k < kernels.Count; k++)
            {
                if (((mask >> k) & 1) == 1)
                {
                    candidate ^= kernels[k];
                }
            }

            int weight = Weight(candidate);
            if (weight < bestWeight)
            {
                bestWeight = weight;
                best = candidate;
            }
        }

        var presses = new List<int>(bestWeight);
        for (int i = 0; i < n; i++)
        {
            if (((best >> i) & 1u) == 1u)
            {
                presses.Add(i);
            }
        }

        return presses;
    }

    private static int Weight(uint value)
    {
        int weight = 0;
        for (int i = 0; i < CellCount; i++)
        {
            if (((value >> i) & 1u) == 1u)
            {
                weight++;
            }
        }

        return weight;
    }
}
