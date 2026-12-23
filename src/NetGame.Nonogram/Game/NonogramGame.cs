namespace NetGame.Nonogram.Game;

/// <summary>
/// 霓虹数织（Nonogram）的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 每行每列给出连续涂黑段的长度，玩家按提示涂黑或打叉，所有行列都对上即完成。
/// 谜面用随机连续段生成，再校验「没有空行空列」，所以每局都有正经的提示可看；
/// 完成判定只看行列是否满足提示，而不是比对某一份唯一答案——这正是数织的规则。
/// </summary>
public sealed class NonogramGame
{
    public const int MaxSize = 12;

    private readonly int[] _state = new int[MaxSize * MaxSize];
    private readonly int[] _solution = new int[MaxSize * MaxSize];
    private readonly int[] _bestSeconds = new int[3];
    private readonly List<int[]> _rowClues = new();
    private readonly List<int[]> _colClues = new();
    private readonly Random _random;

    private double _elapsed;

    public NonogramGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public NonogramStatus Status { get; private set; } = NonogramStatus.Ready;
    public NonogramDifficulty Difficulty { get; private set; } = NonogramDifficulty.Easy;
    public int Size { get; private set; } = 8;
    public int CellCount => Size * Size;
    public int Filled { get; private set; }
    public int Hints { get; private set; }
    public int LastHintIndex { get; private set; } = -1;
    public bool IsNewRecord { get; private set; }
    public int TimeSeconds => (int)Math.Floor(_elapsed);
    public int BestSeconds => _bestSeconds[(int)Difficulty];
    public IReadOnlyList<int[]> RowClues => _rowClues;
    public IReadOnlyList<int[]> ColClues => _colClues;

    public int At(int index) => index >= 0 && index < CellCount ? _state[index] : 0;

    public void SetBest(NonogramDifficulty difficulty, int seconds)
    {
        int slot = (int)difficulty;
        if (seconds > 0 && (_bestSeconds[slot] == 0 || seconds < _bestSeconds[slot]))
        {
            _bestSeconds[slot] = seconds;
        }
    }

    /// <summary>按难度出一局新题。</summary>
    public void Start(NonogramDifficulty difficulty)
    {
        Difficulty = difficulty;
        Size = difficulty switch
        {
            NonogramDifficulty.Easy => 8,
            NonogramDifficulty.Normal => 10,
            _ => 12
        };

        Generate();

        Array.Clear(_state, 0, _state.Length);
        Filled = 0;
        Hints = 0;
        LastHintIndex = -1;
        IsNewRecord = false;
        _elapsed = 0;
        Status = NonogramStatus.Running;
    }

    /// <summary>回到准备状态。</summary>
    public void Restart()
    {
        Array.Clear(_state, 0, _state.Length);
        Filled = 0;
        Hints = 0;
        LastHintIndex = -1;
        IsNewRecord = false;
        _elapsed = 0;
        Status = NonogramStatus.Ready;
    }

    public void Update(double dt)
    {
        if (Status == NonogramStatus.Running && dt > 0)
        {
            _elapsed += Math.Min(dt, 0.5);
        }
    }

    /// <summary>设置一格的涂色：0 空、1 涂黑、2 打叉。</summary>
    public SetOutcome Set(int index, int value)
    {
        if (Status != NonogramStatus.Running || index < 0 || index >= CellCount)
        {
            return SetOutcome.Idle;
        }

        if (value < 0 || value > 2)
        {
            return SetOutcome.Idle;
        }

        if (_state[index] == value)
        {
            return SetOutcome.Rejected;
        }

        int before = _state[index];
        _state[index] = value;
        Filled += (value == 1 ? 1 : 0) - (before == 1 ? 1 : 0);

        if (IsComplete())
        {
            Finish();
            return SetOutcome.Completed;
        }

        return SetOutcome.Changed;
    }

    /// <summary>提示一格：把第一处与答案不符的格子直接改对。</summary>
    public int Hint()
    {
        if (Status != NonogramStatus.Running)
        {
            return -1;
        }

        for (int index = 0; index < CellCount; index++)
        {
            int want = _solution[index] == 1 ? 1 : 2;
            if (_state[index] == want)
            {
                continue;
            }

            Filled += (want == 1 ? 1 : 0) - (_state[index] == 1 ? 1 : 0);
            _state[index] = want;
            LastHintIndex = index;
            Hints++;

            if (IsComplete())
            {
                Finish();
            }

            return index;
        }

        return -1;
    }

    public bool RowDone(int row)
    {
        if (row < 0 || row >= Size)
        {
            return false;
        }

        var line = new int[Size];
        for (int col = 0; col < Size; col++)
        {
            line[col] = _state[row * Size + col] == 1 ? 1 : 0;
        }

        return Matches(line, _rowClues[row]);
    }

    public bool ColDone(int col)
    {
        if (col < 0 || col >= Size)
        {
            return false;
        }

        var line = new int[Size];
        for (int row = 0; row < Size; row++)
        {
            line[row] = _state[row * Size + col] == 1 ? 1 : 0;
        }

        return Matches(line, _colClues[col]);
    }

    private void Finish()
    {
        Status = NonogramStatus.Over;

        int seconds = TimeSeconds;
        int slot = (int)Difficulty;
        if (seconds > 0 && (_bestSeconds[slot] == 0 || seconds < _bestSeconds[slot]))
        {
            _bestSeconds[slot] = seconds;
            IsNewRecord = true;
        }
    }

    private bool IsComplete()
    {
        for (int row = 0; row < Size; row++)
        {
            if (!RowDone(row))
            {
                return false;
            }
        }

        for (int col = 0; col < Size; col++)
        {
            if (!ColDone(col))
            {
                return false;
            }
        }

        return true;
    }

    private void Generate()
    {
        int size = Size;
        int area = size * size;

        for (int attempt = 0; attempt < 80; attempt++)
        {
            Array.Clear(_solution, 0, _solution.Length);

            for (int row = 0; row < size; row++)
            {
                FillRow(row, size);
            }

            int filled = 0;
            for (int i = 0; i < area; i++)
            {
                filled += _solution[i];
            }

            if (filled < area * 0.34 || filled > area * 0.66)
            {
                continue;
            }

            if (!EveryLineUsed(size))
            {
                continue;
            }

            break;
        }

        BuildClues(size);
    }

    private void FillRow(int row, int size)
    {
        int runs = _random.Next(1, 3);
        int position = 0;

        for (int r = 0; r < runs; r++)
        {
            int slotsLeft = runs - r - 1;
            int gap = r == 0 ? _random.Next(0, 3) : 1;
            position += gap;

            int maxLen = Math.Min(4, size - position - slotsLeft * 2);
            if (maxLen <= 0)
            {
                break;
            }

            int length = _random.Next(1, maxLen + 1);
            for (int i = 0; i < length && position + i < size; i++)
            {
                _solution[row * size + position + i] = 1;
            }

            position += length;
        }

        bool any = false;
        for (int col = 0; col < size; col++)
        {
            if (_solution[row * size + col] == 1)
            {
                any = true;
                break;
            }
        }

        if (!any)
        {
            _solution[row * size + _random.Next(size)] = 1;
        }
    }

    private bool EveryLineUsed(int size)
    {
        for (int row = 0; row < size; row++)
        {
            if (RowClueOf(row, size).Length == 0)
            {
                return false;
            }
        }

        for (int col = 0; col < size; col++)
        {
            if (ColClueOf(col, size).Length == 0)
            {
                return false;
            }
        }

        return true;
    }

    private void BuildClues(int size)
    {
        _rowClues.Clear();
        _colClues.Clear();

        for (int row = 0; row < size; row++)
        {
            _rowClues.Add(RowClueOf(row, size));
        }

        for (int col = 0; col < size; col++)
        {
            _colClues.Add(ColClueOf(col, size));
        }
    }

    private int[] RowClueOf(int row, int size)
    {
        var line = new int[size];
        for (int col = 0; col < size; col++)
        {
            line[col] = _solution[row * size + col];
        }

        return Runs(line);
    }

    private int[] ColClueOf(int col, int size)
    {
        var line = new int[size];
        for (int row = 0; row < size; row++)
        {
            line[row] = _solution[row * size + col];
        }

        return Runs(line);
    }

    private static int[] Runs(int[] line)
    {
        var runs = new List<int>();
        int current = 0;

        foreach (int cell in line)
        {
            if (cell == 1)
            {
                current++;
            }
            else if (current > 0)
            {
                runs.Add(current);
                current = 0;
            }
        }

        if (current > 0)
        {
            runs.Add(current);
        }

        return runs.ToArray();
    }

    private static bool Matches(int[] line, int[] clue)
    {
        int[] runs = Runs(line);
        if (runs.Length != clue.Length)
        {
            return false;
        }

        for (int i = 0; i < runs.Length; i++)
        {
            if (runs[i] != clue[i])
            {
                return false;
            }
        }

        return true;
    }
}
