namespace NetGame.TicTacToe.Game;

/// <summary>一局井字棋的状态。</summary>
public enum TicTacToeStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一局井字棋的结局。</summary>
public enum TicTacToeResult
{
    None,
    PlayerWin,
    ComputerWin,
    Draw
}

/// <summary>三档电脑强度。</summary>
public enum TicTacToeDifficulty
{
    Easy,
    Normal,
    Hard
}

/// <summary>一次落子的反馈。</summary>
public enum TicTacToeOutcome
{
    Idle,
    Rejected,
    Placed,
    PlayerWin,
    ComputerWin,
    Draw
}

/// <summary>
/// 霓虹井字棋规则引擎：3×3 棋盘，玩家先手画 X，电脑画 O。
/// 困难档用极小化极大搜索保证不会输，普通档七成走最优、简单档纯随机。
/// 胜负、平局、连胜与最佳连胜都在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class TicTacToeGame
{
    public const int CellCount = 9;
    public const int Player = 1;
    public const int Computer = 2;

    /// <summary>八种三连：三行、三列、两条对角。</summary>
    public static readonly int[][] Lines =
    {
        new[] { 0, 1, 2 },
        new[] { 3, 4, 5 },
        new[] { 6, 7, 8 },
        new[] { 0, 3, 6 },
        new[] { 1, 4, 7 },
        new[] { 2, 5, 8 },
        new[] { 0, 4, 8 },
        new[] { 2, 4, 6 }
    };

    /// <summary>搜索时优先尝试中心、四角，再试四边，让电脑落子更自然。</summary>
    private static readonly int[] MoveOrder = { 4, 0, 2, 6, 8, 1, 3, 5, 7 };

    private readonly int[] _cells = new int[CellCount];
    private readonly Random _random;

    public TicTacToeGame()
        : this(Environment.TickCount)
    {
    }

    public TicTacToeGame(int seed)
    {
        _random = new Random(seed);
    }

    public TicTacToeStatus Status { get; private set; } = TicTacToeStatus.Ready;

    public TicTacToeResult Result { get; private set; } = TicTacToeResult.None;

    public TicTacToeDifficulty Difficulty { get; private set; } = TicTacToeDifficulty.Hard;

    public int Moves { get; private set; }

    public int Wins { get; private set; }

    public int Draws { get; private set; }

    public int Losses { get; private set; }

    public int CurrentStreak { get; private set; }

    public int BestStreak { get; private set; }

    public bool IsNewStreakRecord { get; private set; }

    public IReadOnlyList<int> WinningLine { get; private set; } = Array.Empty<int>();

    public int this[int index] => _cells[index];

    public bool IsPlayerTurn => Status == TicTacToeStatus.Running;

    public void SetDifficulty(TicTacToeDifficulty difficulty)
    {
        Difficulty = difficulty;
    }

    public void SetRecords(int wins, int draws, int losses, int bestStreak)
    {
        Wins = Math.Max(0, wins);
        Draws = Math.Max(0, draws);
        Losses = Math.Max(0, losses);
        BestStreak = Math.Max(0, bestStreak);
        CurrentStreak = 0;
    }

    public void Start()
    {
        Array.Clear(_cells);
        Moves = 0;
        Result = TicTacToeResult.None;
        WinningLine = Array.Empty<int>();
        IsNewStreakRecord = false;
        Status = TicTacToeStatus.Running;
    }

    /// <summary>玩家落子；落子后若棋局未结束，电脑立刻跟着下一手。</summary>
    public TicTacToeOutcome TapCell(int index)
    {
        if (Status != TicTacToeStatus.Running || index < 0 || index >= CellCount || _cells[index] != 0)
        {
            return TicTacToeOutcome.Rejected;
        }

        _cells[index] = Player;
        Moves++;

        if (TryFinish(out TicTacToeOutcome outcome))
        {
            return outcome;
        }

        int reply = ChooseComputerMove();
        if (reply >= 0)
        {
            _cells[reply] = Computer;
            Moves++;
        }

        if (TryFinish(out outcome))
        {
            return outcome;
        }

        return TicTacToeOutcome.Placed;
    }

    public bool CanPlay(int index) =>
        Status == TicTacToeStatus.Running && index >= 0 && index < CellCount && _cells[index] == 0;

    /// <summary>某个子是否属于三连的一部分。</summary>
    public bool IsWinningCell(int index) => WinningLine.Contains(index);

    private int ChooseComputerMove()
    {
        var empties = new List<int>(5);
        for (int i = 0; i < CellCount; i++)
        {
            if (_cells[i] == 0)
            {
                empties.Add(i);
            }
        }

        if (empties.Count == 0)
        {
            return -1;
        }

        if (Difficulty == TicTacToeDifficulty.Easy)
        {
            return empties[_random.Next(empties.Count)];
        }

        if (Difficulty == TicTacToeDifficulty.Normal && _random.Next(100) >= 70)
        {
            return empties[_random.Next(empties.Count)];
        }

        return SearchBestMove();
    }

    private int SearchBestMove()
    {
        int bestScore = int.MinValue;
        int bestMove = -1;

        foreach (int cell in MoveOrder)
        {
            if (_cells[cell] != 0)
            {
                continue;
            }

            _cells[cell] = Computer;
            int score = Minimax(false, 0);
            _cells[cell] = 0;

            if (score > bestScore)
            {
                bestScore = score;
                bestMove = cell;
            }
        }

        return bestMove;
    }

    private int Minimax(bool maximizing, int depth)
    {
        int winner = EvaluateWinner();
        if (winner == Computer)
        {
            return 10 - depth;
        }

        if (winner == Player)
        {
            return depth - 10;
        }

        bool anyEmpty = false;
        for (int i = 0; i < CellCount; i++)
        {
            if (_cells[i] == 0)
            {
                anyEmpty = true;
                break;
            }
        }

        if (!anyEmpty)
        {
            return 0;
        }

        if (maximizing)
        {
            int best = int.MinValue;
            foreach (int cell in MoveOrder)
            {
                if (_cells[cell] != 0)
                {
                    continue;
                }

                _cells[cell] = Computer;
                best = Math.Max(best, Minimax(false, depth + 1));
                _cells[cell] = 0;
            }

            return best;
        }

        int worst = int.MaxValue;
        foreach (int cell in MoveOrder)
        {
            if (_cells[cell] != 0)
            {
                continue;
            }

            _cells[cell] = Player;
            worst = Math.Min(worst, Minimax(true, depth + 1));
            _cells[cell] = 0;
        }

        return worst;
    }

    /// <summary>返回 0 表示没人三连；否则返回连成一线的子。</summary>
    private int EvaluateWinner()
    {
        foreach (int[] line in Lines)
        {
            int first = _cells[line[0]];
            if (first != 0 && first == _cells[line[1]] && first == _cells[line[2]])
            {
                return first;
            }
        }

        return 0;
    }

    private bool TryFinish(out TicTacToeOutcome outcome)
    {
        foreach (int[] line in Lines)
        {
            int first = _cells[line[0]];
            if (first == 0 || first != _cells[line[1]] || first != _cells[line[2]])
            {
                continue;
            }

            WinningLine = line;
            Status = TicTacToeStatus.Over;

            if (first == Player)
            {
                Result = TicTacToeResult.PlayerWin;
                Wins++;
                CurrentStreak++;
                if (CurrentStreak > BestStreak)
                {
                    BestStreak = CurrentStreak;
                    IsNewStreakRecord = true;
                }

                outcome = TicTacToeOutcome.PlayerWin;
            }
            else
            {
                Result = TicTacToeResult.ComputerWin;
                Losses++;
                CurrentStreak = 0;
                outcome = TicTacToeOutcome.ComputerWin;
            }

            return true;
        }

        for (int i = 0; i < CellCount; i++)
        {
            if (_cells[i] == 0)
            {
                outcome = TicTacToeOutcome.Idle;
                return false;
            }
        }

        Result = TicTacToeResult.Draw;
        Draws++;
        Status = TicTacToeStatus.Over;
        outcome = TicTacToeOutcome.Draw;
        return true;
    }
}
