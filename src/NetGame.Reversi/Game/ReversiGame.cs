namespace NetGame.Reversi.Game;

/// <summary>
/// 霓虹黑白棋的规则层：8×8 棋盘、八个方向夹吃、无棋可下自动跳过、任一方无棋可下即终局。
/// 电脑执白，用带 Alpha-Beta 剪枝的深度搜索挑点，评估里兼顾角位、行动力与子力差。
/// 不引用任何浏览器 API，可以脱离 WASM 直接跑断言。
/// </summary>
public sealed class ReversiGame
{
    public const int Size = 8;
    public const int CellCount = Size * Size;

    private static readonly int[] Dx = { 1, 1, 1, 0, 0, -1, -1, -1 };
    private static readonly int[] Dy = { -1, 0, 1, -1, 1, -1, 0, 1 };

    // 角位最值钱、角旁边的星位最危险，边次之。
    private static readonly int[] Weights =
    {
        120, -20, 20, 5, 5, 20, -20, 120,
        -20, -40, -5, -5, -5, -5, -40, -20,
        20, -5, 15, 3, 3, 15, -5, 20,
        5, -5, 3, 3, 3, 3, -5, 5,
        5, -5, 3, 3, 3, 3, -5, 5,
        20, -5, 15, 3, 3, 15, -5, 20,
        -20, -40, -5, -5, -5, -5, -40, -20,
        120, -20, 20, 5, 5, 20, -20, 120
    };

    private readonly Disc[] _cells = new Disc[CellCount];
    private readonly List<int> _applyBuffer = new(12);
    private readonly Random _random;

    public ReversiGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public ReversiStatus Status { get; private set; } = ReversiStatus.Ready;
    public Disc Current { get; private set; } = Disc.Black;
    public int PlayerLastMove { get; private set; } = -1;
    public int AiLastMove { get; private set; } = -1;
    public int LastFlipCount { get; private set; }
    public int MoveCount { get; private set; }
    public int Passes { get; private set; }
    public int BestMargin { get; private set; }
    public bool IsNewRecord { get; private set; }
    public ReversiResult Result { get; private set; } = ReversiResult.None;

    public int BlackCount => Count(Disc.Black);
    public int WhiteCount => Count(Disc.White);
    public int Margin => Math.Abs(BlackCount - WhiteCount);

    public Disc At(int x, int y)
    {
        return InBounds(x, y) ? _cells[y * Size + x] : Disc.Empty;
    }

    public Disc At(int index)
    {
        return index < 0 || index >= CellCount ? Disc.Empty : _cells[index];
    }

    public void SetBestMargin(int value)
    {
        if (value > BestMargin)
        {
            BestMargin = value;
        }
    }

    public void Start()
    {
        Array.Clear(_cells, 0, _cells.Length);
        _cells[3 * Size + 3] = Disc.White;
        _cells[3 * Size + 4] = Disc.Black;
        _cells[4 * Size + 3] = Disc.Black;
        _cells[4 * Size + 4] = Disc.White;

        Status = ReversiStatus.Running;
        Current = Disc.Black;
        PlayerLastMove = -1;
        AiLastMove = -1;
        LastFlipCount = 0;
        MoveCount = 0;
        Passes = 0;
        Result = ReversiResult.None;
        IsNewRecord = false;
    }

    public void Restart()
    {
        Start();
    }

    /// <summary>玩家落子，落完立刻由电脑应对。</summary>
    public PlaceOutcome TryPlace(int index)
    {
        if (Status != ReversiStatus.Running || Current != Disc.Black)
        {
            return PlaceOutcome.Illegal;
        }

        if (!IsLegal(index, Disc.Black))
        {
            return PlaceOutcome.Illegal;
        }

        LastFlipCount = Apply(index, Disc.Black);
        PlayerLastMove = index;
        MoveCount++;
        AdvanceTurn(Disc.Black);
        RunAiTurns();

        return Status == ReversiStatus.Over ? PlaceOutcome.GameOver : PlaceOutcome.Placed;
    }

    /// <summary>把轮到电脑的回合连续走完：玩家无棋可下时电脑会连着下好几手。</summary>
    private void RunAiTurns()
    {
        int guard = 0;
        while (Status == ReversiStatus.Running && Current == Disc.White && guard < 32)
        {
            AiPlay();
            guard++;
        }
    }

    public bool IsLegal(int index, Disc who)
    {
        if (index < 0 || index >= CellCount || who == Disc.Empty)
        {
            return false;
        }

        return _cells[index] == Disc.Empty && CountFlips(index, who) > 0;
    }

    /// <summary>该点落下后能翻掉多少颗子（不真的落子）。</summary>
    public int CountFlips(int index, Disc who)
    {
        if (index < 0 || index >= CellCount || who == Disc.Empty || _cells[index] != Disc.Empty)
        {
            return 0;
        }

        return CollectFlips(index, who, null);
    }

    public IReadOnlyList<int> LegalMoves(Disc who)
    {
        var moves = new List<int>();
        for (int i = 0; i < CellCount; i++)
        {
            if (_cells[i] == Disc.Empty && CountFlips(i, who) > 0)
            {
                moves.Add(i);
            }
        }

        return moves;
    }

    public bool HasMove(Disc who)
    {
        for (int i = 0; i < CellCount; i++)
        {
            if (_cells[i] == Disc.Empty && CountFlips(i, who) > 0)
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>测试与调试用：直接摆一副局面。</summary>
    public bool LoadBoard(IReadOnlyList<Disc> cells, Disc current)
    {
        if (cells is null || cells.Count != CellCount)
        {
            return false;
        }

        for (int i = 0; i < CellCount; i++)
        {
            _cells[i] = cells[i];
        }

        Status = ReversiStatus.Running;
        Current = current;
        PlayerLastMove = -1;
        AiLastMove = -1;
        LastFlipCount = 0;
        MoveCount = 0;
        Passes = 0;
        Result = ReversiResult.None;
        IsNewRecord = false;
        return true;
    }

    private static Disc Opp(Disc who)
    {
        return who == Disc.Black ? Disc.White : Disc.Black;
    }

    private static bool InBounds(int x, int y)
    {
        return x >= 0 && x < Size && y >= 0 && y < Size;
    }

    private int Count(Disc who)
    {
        int count = 0;
        foreach (Disc cell in _cells)
        {
            if (cell == who)
            {
                count++;
            }
        }

        return count;
    }

    private int CollectFlips(int index, Disc who, List<int>? flips)
    {
        int x = index % Size;
        int y = index / Size;
        Disc other = Opp(who);
        int total = 0;

        for (int d = 0; d < 8; d++)
        {
            int cx = x + Dx[d];
            int cy = y + Dy[d];
            int run = 0;

            while (InBounds(cx, cy) && _cells[cy * Size + cx] == other)
            {
                run++;
                cx += Dx[d];
                cy += Dy[d];
            }

            if (run == 0 || !InBounds(cx, cy) || _cells[cy * Size + cx] != who)
            {
                continue;
            }

            int fx = x + Dx[d];
            int fy = y + Dy[d];
            for (int i = 0; i < run; i++)
            {
                flips?.Add(fy * Size + fx);
                fx += Dx[d];
                fy += Dy[d];
            }

            total += run;
        }

        return total;
    }

    private int Apply(int index, Disc who)
    {
        return ApplyWith(index, who, _applyBuffer);
    }

    private int ApplyWith(int index, Disc who, List<int> flips)
    {
        int count = CollectFlips(index, who, flips);
        _cells[index] = who;
        foreach (int flip in flips)
        {
            _cells[flip] = who;
        }

        return count;
    }

    private void Undo(int index, Disc who, List<int> flips)
    {
        _cells[index] = Disc.Empty;
        foreach (int flip in flips)
        {
            _cells[flip] = Opp(who);
        }
    }

    private void AdvanceTurn(Disc justMoved)
    {
        Disc next = Opp(justMoved);
        if (HasMove(next))
        {
            Current = next;
            return;
        }

        if (HasMove(justMoved))
        {
            Current = justMoved;
            Passes++;
            return;
        }

        Finish();
    }

    private void AiPlay()
    {
        var moves = LegalMoves(Disc.White);
        int best = -1;
        int bestScore = int.MinValue;
        var flips = new List<int>(12);

        foreach (int move in moves)
        {
            ApplyWith(move, Disc.White, flips);
            int score = Search(Disc.Black, 2, int.MinValue / 2, int.MaxValue / 2);
            Undo(move, Disc.White, flips);

            if (score > bestScore || (score == bestScore && _random.Next(2) == 0))
            {
                bestScore = score;
                best = move;
            }
        }

        if (best < 0)
        {
            return;
        }

        LastFlipCount = Apply(best, Disc.White);
        AiLastMove = best;
        MoveCount++;
        AdvanceTurn(Disc.White);
    }

    private int Search(Disc who, int depth, int alpha, int beta)
    {
        var moves = LegalMoves(who);
        if (moves.Count == 0)
        {
            if (!HasMove(Opp(who)))
            {
                return FinalScore();
            }

            return Search(Opp(who), depth, alpha, beta);
        }

        if (depth <= 0)
        {
            return Evaluate();
        }

        int best = who == Disc.White ? int.MinValue / 2 : int.MaxValue / 2;
        var flips = new List<int>(12);

        foreach (int move in moves)
        {
            ApplyWith(move, who, flips);
            int score = Search(Opp(who), depth - 1, alpha, beta);
            Undo(move, who, flips);

            if (who == Disc.White)
            {
                if (score > best)
                {
                    best = score;
                }

                if (best > alpha)
                {
                    alpha = best;
                }
            }
            else
            {
                if (score < best)
                {
                    best = score;
                }

                if (best < beta)
                {
                    beta = best;
                }
            }

            if (alpha >= beta)
            {
                break;
            }
        }

        return best;
    }

    private int Evaluate()
    {
        int score = 0;
        for (int i = 0; i < CellCount; i++)
        {
            Disc cell = _cells[i];
            if (cell == Disc.Empty)
            {
                continue;
            }

            score += cell == Disc.White ? Weights[i] : -Weights[i];
        }

        score += (CountMoves(Disc.White) - CountMoves(Disc.Black)) * 6;
        return score;
    }

    private int FinalScore()
    {
        int diff = WhiteCount - BlackCount;
        if (diff > 0)
        {
            return 100000 + diff * 100;
        }

        if (diff < 0)
        {
            return -100000 + diff * 100;
        }

        return 0;
    }

    private int CountMoves(Disc who)
    {
        int count = 0;
        for (int i = 0; i < CellCount; i++)
        {
            if (_cells[i] == Disc.Empty && CountFlips(i, who) > 0)
            {
                count++;
            }
        }

        return count;
    }

    private void Finish()
    {
        Status = ReversiStatus.Over;
        Current = Disc.Empty;

        int diff = BlackCount - WhiteCount;
        if (diff > 0)
        {
            Result = ReversiResult.PlayerWin;
        }
        else if (diff < 0)
        {
            Result = ReversiResult.AiWin;
        }
        else
        {
            Result = ReversiResult.Draw;
        }

        IsNewRecord = diff > 0 && diff > BestMargin;
        if (IsNewRecord)
        {
            BestMargin = diff;
        }
    }
}
