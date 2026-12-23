namespace NetGame.Connect4.Game;

/// <summary>
/// 霓虹四子棋的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 7×6 棋盘，双方轮流把棋子丢进某列，先连成横/竖/斜四子者胜；
/// 电脑用带 Alpha-Beta 剪枝的极小化极大搜索选点，三档难度只影响搜索深度与随机程度。
/// </summary>
public sealed class Connect4Game
{
    public const int Columns = 7;
    public const int Rows = 6;
    public const int WinLength = 4;

    private const int Player = (int)DiscKind.Player;
    private const int Ai = (int)DiscKind.Ai;
    private const int WinScore = 100000;

    // 越靠中间越优先，避免同分时选边角。
    private static readonly int[] ColumnOrder = { 3, 2, 4, 1, 5, 0, 6 };

    private readonly int[] _cells = new int[Columns * Rows];
    private readonly Random _random;
    private readonly List<int> _winning = new();

    public Connect4Game(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    /// <summary>状态为 Waiting 表示还没开局。</summary>
    public Connect4Status Status { get; private set; } = Connect4Status.Ready;
    public int Difficulty { get; private set; } = 1;
    public int Turn { get; private set; } = Player;
    public int Wins { get; private set; }
    public int Losses { get; private set; }
    public int Draws { get; private set; }
    public int Streak { get; private set; }
    public int BestStreak { get; private set; }
    public int LastRow { get; private set; } = -1;
    public int LastCol { get; private set; } = -1;
    public int LastDisc { get; private set; }
    public IReadOnlyList<int> WinningCells => _winning;
    public int CellCount => _cells.Length;

    public int CellAt(int row, int col)
    {
        if (row < 0 || row >= Rows || col < 0 || col >= Columns)
        {
            return 0;
        }

        return _cells[row * Columns + col];
    }

    public int KindAt(int index)
    {
        return index >= 0 && index < _cells.Length ? _cells[index] : 0;
    }

    public void SetBestStreak(int value)
    {
        if (value > BestStreak)
        {
            BestStreak = value;
        }
    }

    /// <summary>开始新一局：0 简单、1 普通、2 困难。玩家永远先手。</summary>
    public void Start(int difficulty)
    {
        Difficulty = Math.Clamp(difficulty, 0, 2);
        Array.Clear(_cells, 0, _cells.Length);
        _winning.Clear();
        LastRow = -1;
        LastCol = -1;
        LastDisc = 0;
        Turn = Player;
        Status = Connect4Status.Running;
    }

    public void Restart()
    {
        Start(Difficulty);
    }

    /// <summary>用指定棋盘开始一局（测试与残局复现用）。</summary>
    public void LoadBoard(int[] cells, int turn)
    {
        if (cells is null || cells.Length != _cells.Length)
        {
            throw new ArgumentException("棋盘尺寸不匹配", nameof(cells));
        }

        for (int i = 0; i < _cells.Length; i++)
        {
            _cells[i] = Math.Clamp(cells[i], 0, 2);
        }

        _winning.Clear();
        LastRow = -1;
        LastCol = -1;
        LastDisc = 0;
        Turn = turn == Ai ? Ai : Player;
        Status = Connect4Status.Running;
    }

    /// <summary>该列最低的空行，没有空位返回 -1。</summary>
    public int NextRow(int col)
    {
        if (col < 0 || col >= Columns)
        {
            return -1;
        }

        for (int row = Rows - 1; row >= 0; row--)
        {
            if (_cells[row * Columns + col] == 0)
            {
                return row;
            }
        }

        return -1;
    }

    /// <summary>玩家落子；不是玩家回合或该列已满时返回 false。</summary>
    public bool Drop(int col)
    {
        if (Status != Connect4Status.Running || Turn != Player)
        {
            return false;
        }

        return Place(col, Player);
    }

    /// <summary>电脑落子；不是电脑回合时返回 false。</summary>
    public bool AiMove()
    {
        if (Status != Connect4Status.Running || Turn != Ai)
        {
            return false;
        }

        int col = ChooseColumn();
        return col >= 0 && Place(col, Ai);
    }

    /// <summary>当前是否还有空列。</summary>
    public bool HasSpace()
    {
        return !IsFull();
    }

    private bool Place(int col, int disc)
    {
        int row = NextRow(col);
        if (row < 0)
        {
            return false;
        }

        _cells[row * Columns + col] = disc;
        LastRow = row;
        LastCol = col;
        LastDisc = disc;
        _winning.Clear();

        if (CollectWin(row, col, disc))
        {
            Finish(disc == Player ? Connect4Status.Won : Connect4Status.Lost);
            return true;
        }

        if (IsFull())
        {
            Finish(Connect4Status.Draw);
            return true;
        }

        Turn = disc == Player ? Ai : Player;
        return true;
    }

    private void Finish(Connect4Status status)
    {
        Status = status;

        if (status == Connect4Status.Won)
        {
            Wins++;
            Streak++;
            if (Streak > BestStreak)
            {
                BestStreak = Streak;
            }
        }
        else if (status == Connect4Status.Lost)
        {
            Losses++;
            Streak = 0;
        }
        else
        {
            Draws++;
            Streak = 0;
        }
    }

    private bool IsFull()
    {
        for (int i = 0; i < _cells.Length; i++)
        {
            if (_cells[i] == 0)
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>收齐刚落下这枚棋子连成的四个格子，用于高亮与胜负判定。</summary>
    private bool CollectWin(int row, int col, int disc)
    {
        int[][] directions =
        {
            new[] { 0, 1 },
            new[] { 1, 0 },
            new[] { 1, 1 },
            new[] { 1, -1 }
        };

        foreach (int[] dir in directions)
        {
            var line = new List<int> { row * Columns + col };
            for (int sign = -1; sign <= 1; sign += 2)
            {
                int r = row + dir[0] * sign;
                int c = col + dir[1] * sign;
                while (r >= 0 && r < Rows && c >= 0 && c < Columns && _cells[r * Columns + c] == disc)
                {
                    line.Add(r * Columns + c);
                    r += dir[0] * sign;
                    c += dir[1] * sign;
                }
            }

            if (line.Count >= WinLength)
            {
                line.Sort();
                _winning.Clear();
                _winning.AddRange(line);
                return true;
            }
        }

        return false;
    }

    private bool HasFour(int row, int col, int disc)
    {
        int[][] directions =
        {
            new[] { 0, 1 },
            new[] { 1, 0 },
            new[] { 1, 1 },
            new[] { 1, -1 }
        };

        foreach (int[] dir in directions)
        {
            int count = 1;
            for (int sign = -1; sign <= 1; sign += 2)
            {
                int r = row + dir[0] * sign;
                int c = col + dir[1] * sign;
                while (r >= 0 && r < Rows && c >= 0 && c < Columns && _cells[r * Columns + c] == disc)
                {
                    count++;
                    r += dir[0] * sign;
                    c += dir[1] * sign;
                }
            }

            if (count >= WinLength)
            {
                return true;
            }
        }

        return false;
    }

    private int ChooseColumn()
    {
        List<int> valid = new();
        foreach (int col in ColumnOrder)
        {
            if (NextRow(col) >= 0)
            {
                valid.Add(col);
            }
        }

        if (valid.Count == 0)
        {
            return -1;
        }

        if (Difficulty == 0 && _random.Next(100) < 45)
        {
            return valid[_random.Next(valid.Count)];
        }

        int depth = Difficulty == 0 ? 2 : Difficulty == 1 ? 4 : 5;
        int bestCol = valid[0];
        int bestScore = int.MinValue;

        foreach (int col in valid)
        {
            int row = NextRow(col);
            int index = row * Columns + col;
            _cells[index] = Ai;

            int score = HasFour(row, col, Ai)
                ? WinScore + depth * 100
                : Search(depth - 1, int.MinValue + 1, int.MaxValue, Player);

            _cells[index] = 0;

            if (score > bestScore)
            {
                bestScore = score;
                bestCol = col;
            }
        }

        return bestCol;
    }

    private int Search(int depth, int alpha, int beta, int disc)
    {
        if (IsFull())
        {
            return 0;
        }

        if (depth <= 0)
        {
            return Evaluate();
        }

        bool maximizing = disc == Ai;
        int best = maximizing ? int.MinValue + 1 : int.MaxValue;

        foreach (int col in ColumnOrder)
        {
            int row = NextRow(col);
            if (row < 0)
            {
                continue;
            }

            int index = row * Columns + col;
            _cells[index] = disc;

            int score;
            if (HasFour(row, col, disc))
            {
                score = disc == Ai ? WinScore + depth * 100 : -WinScore - depth * 100;
            }
            else
            {
                score = Search(depth - 1, alpha, beta, disc == Ai ? Player : Ai);
            }

            _cells[index] = 0;

            if (maximizing)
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

            if (beta <= alpha)
            {
                break;
            }
        }

        return best;
    }

    private int Evaluate()
    {
        int score = 0;

        for (int row = 0; row < Rows; row++)
        {
            for (int col = 0; col <= Columns - WinLength; col++)
            {
                score += ScoreWindow(row, col, 0, 1);
            }
        }

        for (int col = 0; col < Columns; col++)
        {
            for (int row = 0; row <= Rows - WinLength; row++)
            {
                score += ScoreWindow(row, col, 1, 0);
            }
        }

        for (int row = 0; row <= Rows - WinLength; row++)
        {
            for (int col = 0; col <= Columns - WinLength; col++)
            {
                score += ScoreWindow(row, col, 1, 1);
            }
        }

        for (int row = 0; row <= Rows - WinLength; row++)
        {
            for (int col = WinLength - 1; col < Columns; col++)
            {
                score += ScoreWindow(row, col, 1, -1);
            }
        }

        for (int row = 0; row < Rows; row++)
        {
            int center = _cells[row * Columns + Columns / 2];
            if (center == Ai)
            {
                score += 4;
            }
            else if (center == Player)
            {
                score -= 4;
            }
        }

        return score;
    }

    private int ScoreWindow(int row, int col, int dRow, int dCol)
    {
        int ai = 0;
        int player = 0;

        for (int i = 0; i < WinLength; i++)
        {
            int kind = _cells[(row + dRow * i) * Columns + col + dCol * i];
            if (kind == Ai)
            {
                ai++;
            }
            else if (kind == Player)
            {
                player++;
            }
        }

        if (ai > 0 && player > 0)
        {
            return 0;
        }

        if (ai == 0 && player == 0)
        {
            return 0;
        }

        int weight = ai == 3 || player == 3 ? 60 : ai == 2 || player == 2 ? 10 : 1;
        return ai > 0 ? weight : -weight;
    }
}
