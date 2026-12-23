namespace NetGame.Gomoku.Game;

/// <summary>
/// 霓虹五子棋的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 玩家执黑先行，电脑执白；任意一方先连成五子即结束。
/// 电脑用「成五 / 活四 / 冲四 / 活三」的棋型打分挑选落点，攻守兼顾。
/// </summary>
public sealed class GomokuGame
{
    public const int Size = 15;
    public const int CellCount = Size * Size;
    public const int Player = 1;
    public const int Ai = 2;
    public const int WinLength = 5;

    private static readonly int[] Dr = { 0, 1, 1, 1 };
    private static readonly int[] Dc = { 1, 0, 1, -1 };

    private readonly int[] _board = new int[CellCount];
    private readonly List<int> _winLine = new();
    private readonly Random _random;

    public GomokuGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public GomokuStatus Status { get; private set; } = GomokuStatus.Ready;
    public int Current { get; private set; } = Player;
    public int MoveCount { get; private set; }
    public int PlayerLastMove { get; private set; } = -1;
    public int AiLastMove { get; private set; } = -1;
    public GomokuResult Result { get; private set; } = GomokuResult.None;
    public int Wins { get; private set; }
    public int Streak { get; private set; }
    public int BestStreak { get; private set; }
    public bool IsNewRecord { get; private set; }
    public IReadOnlyList<int> WinLine => _winLine;

    public int At(int index) => index >= 0 && index < CellCount ? _board[index] : 0;

    public void SetBestStreak(int value)
    {
        if (value > BestStreak)
        {
            BestStreak = value;
        }
    }

    /// <summary>开始新一局：清空棋盘，玩家先行。</summary>
    public void Start()
    {
        ResetBoard();
        Status = GomokuStatus.Running;
    }

    /// <summary>回到准备状态，等待开始。</summary>
    public void Restart()
    {
        ResetBoard();
        Status = GomokuStatus.Ready;
    }

    private void ResetBoard()
    {
        Array.Clear(_board, 0, _board.Length);
        _winLine.Clear();
        Current = Player;
        MoveCount = 0;
        PlayerLastMove = -1;
        AiLastMove = -1;
        Result = GomokuResult.None;
        IsNewRecord = false;
    }

    /// <summary>玩家落子；随后电脑立即在同一帧内应对。</summary>
    public MoveOutcome Place(int index)
    {
        if (Status != GomokuStatus.Running || Current != Player)
        {
            return MoveOutcome.Idle;
        }

        if (index < 0 || index >= CellCount || _board[index] != 0)
        {
            return MoveOutcome.Illegal;
        }

        Occupy(index, Player);
        PlayerLastMove = index;
        if (HasFive(index, Player))
        {
            Finish(GomokuResult.PlayerWin);
            return MoveOutcome.PlayerWin;
        }

        if (MoveCount == CellCount)
        {
            Finish(GomokuResult.Draw);
            return MoveOutcome.Draw;
        }

        Current = Ai;
        int reply = ChooseAiMove();
        if (reply >= 0)
        {
            Occupy(reply, Ai);
            AiLastMove = reply;
            if (HasFive(reply, Ai))
            {
                Finish(GomokuResult.AiWin);
                return MoveOutcome.AiWin;
            }

            if (MoveCount == CellCount)
            {
                Finish(GomokuResult.Draw);
                return MoveOutcome.Draw;
            }
        }

        Current = Player;
        return MoveOutcome.Placed;
    }

    private void Occupy(int index, int side)
    {
        _board[index] = side;
        MoveCount++;
    }

    private void Finish(GomokuResult result)
    {
        Result = result;
        Status = GomokuStatus.Over;

        if (result == GomokuResult.PlayerWin)
        {
            Wins++;
            Streak++;
            if (Streak > BestStreak)
            {
                BestStreak = Streak;
                IsNewRecord = true;
            }
        }
        else
        {
            Streak = 0;
        }
    }

    private bool HasFive(int index, int side)
    {
        for (int d = 0; d < 4; d++)
        {
            int count = 1
                        + CountDirection(index, Dr[d], Dc[d], side)
                        + CountDirection(index, -Dr[d], -Dc[d], side);
            if (count >= WinLength)
            {
                BuildWinLine(index, side, Dr[d], Dc[d]);
                return true;
            }
        }

        return false;
    }

    private int CountDirection(int index, int dr, int dc, int side)
    {
        int row = index / Size + dr;
        int col = index % Size + dc;
        int count = 0;

        while (row >= 0 && row < Size && col >= 0 && col < Size && _board[row * Size + col] == side)
        {
            count++;
            row += dr;
            col += dc;
        }

        return count;
    }

    private void BuildWinLine(int index, int side, int dr, int dc)
    {
        _winLine.Clear();
        int row = index / Size;
        int col = index % Size;

        while (row - dr >= 0 && row - dr < Size && col - dc >= 0 && col - dc < Size
               && _board[(row - dr) * Size + (col - dc)] == side)
        {
            row -= dr;
            col -= dc;
        }

        while (row >= 0 && row < Size && col >= 0 && col < Size && _board[row * Size + col] == side)
        {
            _winLine.Add(row * Size + col);
            row += dr;
            col += dc;
        }
    }

    /// <summary>电脑选点：只考虑已有棋子两格内的空位，按棋型打分。</summary>
    private int ChooseAiMove()
    {
        int best = -1;
        int bestScore = int.MinValue;

        for (int index = 0; index < CellCount; index++)
        {
            if (_board[index] != 0 || !HasNeighbor(index, 2))
            {
                continue;
            }

            int attack = ScoreMove(index, Ai);
            int defense = ScoreMove(index, Player);
            int score = attack + (int)(defense * 1.18)
                        + CenterBonus(index)
                        + _random.Next(0, 9);

            if (score > bestScore)
            {
                bestScore = score;
                best = index;
            }
        }

        if (best < 0)
        {
            int center = (Size / 2) * Size + Size / 2;
            if (_board[center] == 0)
            {
                return center;
            }

            for (int index = 0; index < CellCount; index++)
            {
                if (_board[index] == 0)
                {
                    return index;
                }
            }
        }

        return best;
    }

    private bool HasNeighbor(int index, int radius)
    {
        int row = index / Size;
        int col = index % Size;

        for (int dr = -radius; dr <= radius; dr++)
        {
            for (int dc = -radius; dc <= radius; dc++)
            {
                if (dr == 0 && dc == 0)
                {
                    continue;
                }

                int r = row + dr;
                int c = col + dc;
                if (r >= 0 && r < Size && c >= 0 && c < Size && _board[r * Size + c] != 0)
                {
                    return true;
                }
            }
        }

        return false;
    }

    private int CenterBonus(int index)
    {
        int row = index / Size;
        int col = index % Size;
        int distance = Math.Abs(row - Size / 2) + Math.Abs(col - Size / 2);
        return Math.Max(0, 14 - distance);
    }

    /// <summary>假设在空位落下一子，按四个方向统计连子长度与开放端。</summary>
    private int ScoreMove(int index, int side)
    {
        int total = 0;
        for (int d = 0; d < 4; d++)
        {
            int dr = Dr[d];
            int dc = Dc[d];
            int forward = CountDirection(index, dr, dc, side);
            int backward = CountDirection(index, -dr, -dc, side);
            int count = 1 + forward + backward;

            int open = 0;
            if (IsEmpty(index, dr * (forward + 1), dc * (forward + 1)))
            {
                open++;
            }

            if (IsEmpty(index, -dr * (backward + 1), -dc * (backward + 1)))
            {
                open++;
            }

            total += PatternScore(count, open);
        }

        return total;
    }

    private bool IsEmpty(int index, int dr, int dc)
    {
        int row = index / Size + dr;
        int col = index % Size + dc;
        if (row < 0 || row >= Size || col < 0 || col >= Size)
        {
            return false;
        }

        return _board[row * Size + col] == 0;
    }

    private static int PatternScore(int count, int open)
    {
        if (count >= WinLength)
        {
            return 2_000_000;
        }

        return count switch
        {
            4 => open == 2 ? 160_000 : open == 1 ? 22_000 : 0,
            3 => open == 2 ? 8_000 : open == 1 ? 900 : 0,
            2 => open == 2 ? 320 : open == 1 ? 70 : 0,
            1 => open == 2 ? 18 : open == 1 ? 6 : 0,
            _ => 0
        };
    }
}
