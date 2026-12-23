namespace NetGame.Sudoku.Game;

/// <summary>
/// 霓虹数独的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 开局用回溯随机生成完整解，再逐格挖空并保证唯一解；玩家填数只做校验与计时，
/// 提示直接填一格正确答案，完成时按难度记录最佳用时。
/// </summary>
public sealed class SudokuGame
{
    public const int Size = 9;
    public const int CellCount = Size * Size;
    public const int BoxSize = 3;

    private readonly int[] _solution = new int[CellCount];
    private readonly int[] _board = new int[CellCount];
    private readonly bool[] _given = new bool[CellCount];
    private readonly int[] _bestSeconds = new int[3];
    private readonly Random _random;

    private double _elapsed;

    public SudokuGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public SudokuStatus Status { get; private set; } = SudokuStatus.Ready;
    public SudokuDifficulty Difficulty { get; private set; } = SudokuDifficulty.Easy;
    public int SelectedIndex { get; private set; } = -1;
    public int Errors { get; private set; }
    public int Hints { get; private set; }
    public int LastHintIndex { get; private set; } = -1;
    public bool IsNewRecord { get; private set; }
    public int TimeSeconds => (int)Math.Floor(_elapsed);
    public int BestSeconds => _bestSeconds[(int)Difficulty];

    public int Remaining
    {
        get
        {
            int count = 0;
            for (int i = 0; i < CellCount; i++)
            {
                if (_board[i] == 0)
                {
                    count++;
                }
            }

            return count;
        }
    }

    public int At(int index) => index >= 0 && index < CellCount ? _board[index] : 0;

    public bool IsGiven(int index) => index >= 0 && index < CellCount && _given[index];

    public bool IsWrong(int index) => index >= 0 && index < CellCount
                                     && _board[index] != 0 && _board[index] != _solution[index];

    public void SetBest(SudokuDifficulty difficulty, int seconds)
    {
        if (seconds > 0 && (_bestSeconds[(int)difficulty] == 0 || seconds < _bestSeconds[(int)difficulty]))
        {
            _bestSeconds[(int)difficulty] = seconds;
        }
    }

    /// <summary>开始一局新题：生成唯一解谜面并清空计时与统计。</summary>
    public void Start(SudokuDifficulty difficulty)
    {
        Difficulty = difficulty;
        Generate();
        Status = SudokuStatus.Running;
        SelectedIndex = -1;
        Errors = 0;
        Hints = 0;
        LastHintIndex = -1;
        IsNewRecord = false;
        _elapsed = 0;
    }

    public void Update(double dt)
    {
        if (Status == SudokuStatus.Running && dt > 0)
        {
            _elapsed += Math.Min(dt, 0.5);
        }
    }

    public void Select(int index)
    {
        if (Status == SudokuStatus.Running && index >= 0 && index < CellCount)
        {
            SelectedIndex = index;
        }
    }

    /// <summary>向当前选中的格子填数；0 表示清除。</summary>
    public FillOutcome Fill(int value)
    {
        if (Status != SudokuStatus.Running || SelectedIndex < 0)
        {
            return FillOutcome.Idle;
        }

        int index = SelectedIndex;
        if (_given[index])
        {
            return FillOutcome.Rejected;
        }

        if (value == 0)
        {
            if (_board[index] == 0)
            {
                return FillOutcome.Rejected;
            }

            _board[index] = 0;
            return FillOutcome.Cleared;
        }

        if (value < 1 || value > Size || _board[index] == value)
        {
            return FillOutcome.Rejected;
        }

        _board[index] = value;
        if (value != _solution[index])
        {
            Errors++;
            return FillOutcome.Wrong;
        }

        if (IsComplete())
        {
            Finish();
            return FillOutcome.Solved;
        }

        return FillOutcome.Filled;
    }

    /// <summary>提示一格：优先填选中空格，否则随机挑一个空格；返回填入的下标。</summary>
    public int Hint()
    {
        if (Status != SudokuStatus.Running)
        {
            return -1;
        }

        int index = SelectedIndex;
        if (index < 0 || _given[index] || _board[index] != 0)
        {
            index = PickEmptyCell();
        }

        if (index < 0)
        {
            return -1;
        }

        _board[index] = _solution[index];
        Hints++;
        LastHintIndex = index;
        SelectedIndex = index;

        if (IsComplete())
        {
            Finish();
        }

        return index;
    }

    private int PickEmptyCell()
    {
        Span<int> empty = stackalloc int[CellCount];
        int count = 0;
        for (int i = 0; i < CellCount; i++)
        {
            if (_board[i] == 0 && !_given[i])
            {
                empty[count++] = i;
            }
        }

        return count == 0 ? -1 : empty[_random.Next(count)];
    }

    private bool IsComplete()
    {
        for (int i = 0; i < CellCount; i++)
        {
            if (_board[i] == 0 || _board[i] != _solution[i])
            {
                return false;
            }
        }

        return true;
    }

    private void Finish()
    {
        Status = SudokuStatus.Won;
        int seconds = Math.Max(1, TimeSeconds);
        int best = _bestSeconds[(int)Difficulty];
        if (best == 0 || seconds < best)
        {
            _bestSeconds[(int)Difficulty] = seconds;
            IsNewRecord = true;
        }
    }

    // ===== 生成与求解 =====

    private void Generate()
    {
        Array.Clear(_solution);
        FillSolution(0);

        Array.Copy(_solution, _board, CellCount);
        for (int i = 0; i < CellCount; i++)
        {
            _given[i] = true;
        }

        int target = Difficulty switch
        {
            SudokuDifficulty.Easy => 38,
            SudokuDifficulty.Medium => 46,
            _ => 52
        };

        int removed = 0;
        for (int pass = 0; pass < 3 && removed < target; pass++)
        {
            int[] order = ShuffledIndices();
            foreach (int index in order)
            {
                if (removed >= target)
                {
                    break;
                }

                if (_board[index] == 0)
                {
                    continue;
                }

                int value = _board[index];
                _board[index] = 0;
                if (CountSolutions(_board, 2) != 1)
                {
                    _board[index] = value;
                    continue;
                }

                _given[index] = false;
                removed++;
            }
        }
    }

    private int[] ShuffledIndices()
    {
        int[] order = new int[CellCount];
        for (int i = 0; i < CellCount; i++)
        {
            order[i] = i;
        }

        for (int i = CellCount - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (order[i], order[j]) = (order[j], order[i]);
        }

        return order;
    }

    private bool FillSolution(int index)
    {
        if (index == CellCount)
        {
            return true;
        }

        Span<int> digits = stackalloc int[Size];
        for (int i = 0; i < Size; i++)
        {
            digits[i] = i + 1;
        }

        for (int i = Size - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (digits[i], digits[j]) = (digits[j], digits[i]);
        }

        foreach (int value in digits)
        {
            if (!IsSafe(_solution, index, value))
            {
                continue;
            }

            _solution[index] = value;
            if (FillSolution(index + 1))
            {
                return true;
            }

            _solution[index] = 0;
        }

        return false;
    }

    private static int CountSolutions(int[] board, int limit)
    {
        int[] copy = new int[CellCount];
        Array.Copy(board, copy, CellCount);
        return Count(copy, limit);
    }

    private static int Count(int[] board, int limit)
    {
        int index = Array.IndexOf(board, 0);
        if (index < 0)
        {
            return 1;
        }

        int count = 0;
        for (int value = 1; value <= Size; value++)
        {
            if (!IsSafe(board, index, value))
            {
                continue;
            }

            board[index] = value;
            count += Count(board, limit - count);
            board[index] = 0;

            if (count >= limit)
            {
                break;
            }
        }

        return count;
    }

    private static bool IsSafe(int[] board, int index, int value)
    {
        int row = index / Size;
        int col = index % Size;

        for (int i = 0; i < Size; i++)
        {
            if (board[row * Size + i] == value || board[i * Size + col] == value)
            {
                return false;
            }
        }

        int boxRow = row / BoxSize * BoxSize;
        int boxCol = col / BoxSize * BoxSize;
        for (int r = boxRow; r < boxRow + BoxSize; r++)
        {
            for (int c = boxCol; c < boxCol + BoxSize; c++)
            {
                if (board[r * Size + c] == value)
                {
                    return false;
                }
            }
        }

        return true;
    }
}
