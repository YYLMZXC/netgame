namespace NetGame.Game2048.Game;

/// <summary>
/// 数字合并（2048）的全部规则实现：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 每次滑动把四条线分别向目标方向压缩、合并同名数字，再随机补一个新块。
/// </summary>
public sealed class Game2048
{
    public const int Size = 4;
    public const int WinValue = 2048;

    private readonly int[,] _board = new int[Size, Size];
    private readonly Random _random;
    private bool _winDismissed;

    public Game2048(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int HighScore { get; private set; }
    public int Moves { get; private set; }

    /// <summary>是否已经合成过 2048。</summary>
    public bool HasWon { get; private set; }

    /// <summary>当前棋盘上的最大数字。</summary>
    public int BestTile { get; private set; }

    /// <summary>达成 2048 后的结算界面是否仍需显示。</summary>
    public bool ShowWin => HasWon && !_winDismissed;

    /// <summary>读取某格的数字，0 表示空。</summary>
    public int GetCell(int column, int row) => _board[column, row];

    public void Start()
    {
        for (int column = 0; column < Size; column++)
        {
            for (int row = 0; row < Size; row++)
            {
                _board[column, row] = 0;
            }
        }

        Score = 0;
        Moves = 0;
        HasWon = false;
        _winDismissed = false;
        BestTile = 0;
        Status = GameStatus.Running;

        SpawnTile();
        SpawnTile();
        UpdateBestTile();
    }

    public bool TogglePause()
    {
        switch (Status)
        {
            case GameStatus.Running:
                Status = GameStatus.Paused;
                return true;
            case GameStatus.Paused:
                Status = GameStatus.Running;
                return true;
            default:
                return false;
        }
    }

    /// <summary>达成 2048 后选择继续挑战更高数字。</summary>
    public void ContinueAfterWin() => _winDismissed = true;

    /// <summary>用本地存档里的历史最高分初始化。</summary>
    public void SetHighScore(int value)
    {
        if (value > HighScore)
        {
            HighScore = value;
        }
    }

    /// <summary>向指定方向滑动一次：线内压缩合并，有变化时补新块并判定胜负。</summary>
    public MoveOutcome Move(SlideDirection direction)
    {
        if (Status != GameStatus.Running || ShowWin)
        {
            return MoveOutcome.Idle;
        }

        int gained = 0;
        bool merged = false;
        bool moved = false;

        for (int index = 0; index < Size; index++)
        {
            int[] line = ReadLine(direction, index);
            int[] next = Collapse(line, ref gained, ref merged);
            if (AreEqual(line, next))
            {
                continue;
            }

            WriteLine(direction, index, next);
            moved = true;
        }

        if (!moved)
        {
            return MoveOutcome.Idle;
        }

        Moves++;
        Score += gained;
        UpdateHighScore();
        SpawnTile();
        UpdateBestTile();

        bool reachedWin = BestTile >= WinValue && !HasWon;
        if (reachedWin)
        {
            HasWon = true;
        }

        if (IsGameOver())
        {
            Status = GameStatus.Over;
            return MoveOutcome.Over;
        }

        if (reachedWin)
        {
            return MoveOutcome.Won;
        }

        return merged ? MoveOutcome.Merged : MoveOutcome.Moved;
    }

    /// <summary>取出某条线上的数字，顺序从「目标方向的边缘」开始。</summary>
    private int[] ReadLine(SlideDirection direction, int index)
    {
        var line = new int[Size];
        for (int offset = 0; offset < Size; offset++)
        {
            line[offset] = GetAt(direction, index, offset);
        }

        return line;
    }

    private void WriteLine(SlideDirection direction, int index, int[] line)
    {
        for (int offset = 0; offset < Size; offset++)
        {
            SetAt(direction, index, offset, line[offset]);
        }
    }

    private int GetAt(SlideDirection direction, int index, int offset)
    {
        switch (direction)
        {
            case SlideDirection.Left:
                return _board[offset, index];
            case SlideDirection.Right:
                return _board[Size - 1 - offset, index];
            case SlideDirection.Up:
                return _board[index, offset];
            default:
                return _board[index, Size - 1 - offset];
        }
    }

    private void SetAt(SlideDirection direction, int index, int offset, int value)
    {
        switch (direction)
        {
            case SlideDirection.Left:
                _board[offset, index] = value;
                break;
            case SlideDirection.Right:
                _board[Size - 1 - offset, index] = value;
                break;
            case SlideDirection.Up:
                _board[index, offset] = value;
                break;
            default:
                _board[index, Size - 1 - offset] = value;
                break;
        }
    }

    /// <summary>压缩一行：去掉空格，把相邻相同数字相加（每格每次滑动只合并一次）。</summary>
    private static int[] Collapse(int[] line, ref int gained, ref bool merged)
    {
        var compact = new int[Size];
        int count = 0;
        for (int i = 0; i < Size; i++)
        {
            if (line[i] != 0)
            {
                compact[count] = line[i];
                count++;
            }
        }

        var result = new int[Size];
        int write = 0;
        for (int i = 0; i < count; i++)
        {
            if (i + 1 < count && compact[i] == compact[i + 1])
            {
                int combined = compact[i] * 2;
                result[write] = combined;
                write++;
                gained += combined;
                merged = true;
                i++;
            }
            else
            {
                result[write] = compact[i];
                write++;
            }
        }

        return result;
    }

    private static bool AreEqual(int[] left, int[] right)
    {
        for (int i = 0; i < Size; i++)
        {
            if (left[i] != right[i])
            {
                return false;
            }
        }

        return true;
    }

    private bool IsGameOver()
    {
        for (int column = 0; column < Size; column++)
        {
            for (int row = 0; row < Size; row++)
            {
                int value = _board[column, row];
                if (value == 0)
                {
                    return false;
                }

                if (column + 1 < Size && _board[column + 1, row] == value)
                {
                    return false;
                }

                if (row + 1 < Size && _board[column, row + 1] == value)
                {
                    return false;
                }
            }
        }

        return true;
    }

    /// <summary>在随机空位补一个新数字：90% 是 2，10% 是 4。</summary>
    private void SpawnTile()
    {
        var empty = new List<int>();
        for (int column = 0; column < Size; column++)
        {
            for (int row = 0; row < Size; row++)
            {
                if (_board[column, row] == 0)
                {
                    empty.Add(column * Size + row);
                }
            }
        }

        if (empty.Count == 0)
        {
            return;
        }

        int slot = empty[_random.Next(empty.Count)];
        _board[slot / Size, slot % Size] = _random.Next(10) == 0 ? 4 : 2;
    }

    private void UpdateHighScore()
    {
        if (Score > HighScore)
        {
            HighScore = Score;
        }
    }

    private void UpdateBestTile()
    {
        int best = 0;
        for (int column = 0; column < Size; column++)
        {
            for (int row = 0; row < Size; row++)
            {
                best = Math.Max(best, _board[column, row]);
            }
        }

        BestTile = best;
    }
}
