namespace NetGame.Checkers.Game;

/// <summary>
/// 霓虹跳棋（Checkers）的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 8×8 棋盘只在深色格上走子，玩家执黑在下方先行向上走，电脑执白在上方向下走；
/// 只要有任何可吃子的走法就必须吃，连吃要在同一回合走完，走到对方底线升王。
/// 电脑用 Minimax + Alpha-Beta 搜索挑选走法，兼顾子力、升王与吃子。
/// </summary>
public sealed class CheckersGame
{
    public const int Size = 8;
    public const int CellCount = Size * Size;

    public const int PlayerSide = 1;
    public const int AiSide = 2;

    public const int PlayerMan = 1;
    public const int AiMan = 2;
    public const int PlayerKing = 3;
    public const int AiKing = 4;

    /// <summary>连续多少个回合没有吃子或升王就判和。</summary>
    public const int DrawLimit = 40;

    private static readonly (int Dr, int Dc)[] AllSteps = { (-1, -1), (-1, 1), (1, -1), (1, 1) };
    private static readonly (int Dr, int Dc)[] UpSteps = { (-1, -1), (-1, 1) };
    private static readonly (int Dr, int Dc)[] DownSteps = { (1, -1), (1, 1) };

    private readonly int[] _board = new int[CellCount];
    private readonly List<int> _targets = new();
    private readonly Random _random;
    private readonly int _searchDepth;

    private int _chainFrom = -1;
    private int _quietPlies;
    private bool _roundActivity;

    public CheckersGame(int? randomSeed = null, int searchDepth = 5)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        _searchDepth = Math.Clamp(searchDepth, 1, 9);
        ResetBoard();
    }

    public CheckersStatus Status { get; private set; } = CheckersStatus.Ready;
    public CheckersResult Result { get; private set; } = CheckersResult.None;
    public int Current { get; private set; } = PlayerSide;
    public int Selected { get; private set; } = -1;
    public int LastFrom { get; private set; } = -1;
    public int LastTo { get; private set; } = -1;
    public int Rounds { get; private set; }
    public int Wins { get; private set; }
    public int Streak { get; private set; }
    public int BestStreak { get; private set; }
    public bool IsNewRecord { get; private set; }
    public int PlayerPieces => CountPieces(PlayerSide);
    public int AiPieces => CountPieces(AiSide);
    public bool IsChaining => _chainFrom >= 0;

    /// <summary>深色格才可落子（行号 + 列号为奇数）。</summary>
    public static bool IsPlayable(int index)
    {
        if (index < 0 || index >= CellCount)
        {
            return false;
        }

        return ((index / Size) + (index % Size)) % 2 == 1;
    }

    public static bool IsKing(int piece) => piece is PlayerKing or AiKing;

    public static int SideOf(int piece) => piece switch
    {
        PlayerMan or PlayerKing => PlayerSide,
        AiMan or AiKing => AiSide,
        _ => 0
    };

    public int At(int index) => index >= 0 && index < CellCount ? _board[index] : 0;

    public IReadOnlyList<int> LegalTargets() => _targets;

    public void SetBestStreak(int value)
    {
        if (value > BestStreak)
        {
            BestStreak = value;
        }
    }

    /// <summary>开始新一局：玩家执黑先走。</summary>
    public void Start()
    {
        ResetBoard();
        Status = CheckersStatus.Running;
    }

    /// <summary>回到准备状态，等待开始。</summary>
    public void Restart()
    {
        ResetBoard();
        Status = CheckersStatus.Ready;
    }

    private void ResetBoard()
    {
        Array.Clear(_board, 0, _board.Length);

        for (int row = 0; row < Size; row++)
        {
            for (int col = 0; col < Size; col++)
            {
                int index = row * Size + col;
                if (!IsPlayable(index))
                {
                    continue;
                }

                if (row < 3)
                {
                    _board[index] = AiMan;
                }
                else if (row > Size - 4)
                {
                    _board[index] = PlayerMan;
                }
            }
        }

        Current = PlayerSide;
        Selected = -1;
        LastFrom = -1;
        LastTo = -1;
        Rounds = 0;
        Result = CheckersResult.None;
        IsNewRecord = false;
        _chainFrom = -1;
        _targets.Clear();
        _quietPlies = 0;
        _roundActivity = false;
    }

    /// <summary>玩家点一个格子：先选子，再点落点；连吃时继续点下一个落点。</summary>
    public TapOutcome Tap(int index)
    {
        if (Status != CheckersStatus.Running || Current != PlayerSide)
        {
            return TapOutcome.Idle;
        }

        if (!IsPlayable(index))
        {
            return TapOutcome.Illegal;
        }

        if (_chainFrom >= 0)
        {
            if (index == _chainFrom)
            {
                return TapOutcome.Idle;
            }

            if (!_targets.Contains(index))
            {
                return TapOutcome.Illegal;
            }

            return ApplyPlayerStep(index);
        }

        if (SideOf(_board[index]) == PlayerSide)
        {
            RefreshTargets(index);
            if (_targets.Count == 0)
            {
                Selected = -1;
                _targets.Clear();
                return TapOutcome.Illegal;
            }

            Selected = index;
            return TapOutcome.Selected;
        }

        if (Selected >= 0 && _targets.Contains(index))
        {
            return ApplyPlayerStep(index);
        }

        return TapOutcome.Illegal;
    }

    /// <summary>选出某个棋子的可走落点：全盘有子可吃时只能吃，且只能走那枚子。</summary>
    private void RefreshTargets(int from)
    {
        _targets.Clear();
        AddCaptureTargets(from, _targets);
        if (_targets.Count > 0)
        {
            return;
        }

        if (HasCapture(PlayerSide))
        {
            return;
        }

        AddSimpleTargets(from, _targets);
    }

    private void AddCaptureTargets(int from, List<int> list)
    {
        int piece = _board[from];
        int row = from / Size;
        int col = from % Size;

        foreach ((int dr, int dc) in Steps(piece))
        {
            int midRow = row + dr;
            int midCol = col + dc;
            int landRow = row + 2 * dr;
            int landCol = col + 2 * dc;

            if (landRow < 0 || landRow >= Size || landCol < 0 || landCol >= Size)
            {
                continue;
            }

            int mid = midRow * Size + midCol;
            int land = landRow * Size + landCol;
            if (SideOf(_board[mid]) == Opponent(PlayerSide) && _board[land] == 0)
            {
                list.Add(land);
            }
        }
    }

    private void AddSimpleTargets(int from, List<int> list)
    {
        int piece = _board[from];
        int row = from / Size;
        int col = from % Size;

        foreach ((int dr, int dc) in Steps(piece))
        {
            int r = row + dr;
            int c = col + dc;
            if (r < 0 || r >= Size || c < 0 || c >= Size)
            {
                continue;
            }

            int to = r * Size + c;
            if (_board[to] == 0)
            {
                list.Add(to);
            }
        }
    }

    private bool HasCapture(int side)
    {
        var probe = new List<int>();
        for (int index = 0; index < CellCount; index++)
        {
            if (SideOf(_board[index]) != side)
            {
                continue;
            }

            probe.Clear();
            AddCaptureTargets(index, probe);
            if (probe.Count > 0)
            {
                return true;
            }
        }

        return false;
    }

    private TapOutcome ApplyPlayerStep(int to)
    {
        int from = _chainFrom >= 0 ? _chainFrom : Selected;
        int row = from / Size;
        bool capture = Math.Abs(to / Size - row) == 2;

        if (capture)
        {
            _board[(from + to) / 2] = 0;
        }

        int piece = _board[from];
        _board[from] = 0;

        bool promoted = piece == PlayerMan && to / Size == 0;
        _board[to] = promoted ? PlayerKing : piece;

        LastFrom = from;
        LastTo = to;

        if (capture || promoted)
        {
            _roundActivity = true;
        }

        if (capture && !promoted)
        {
            Selected = to;
            _chainFrom = to;
            _targets.Clear();
            AddCaptureTargets(to, _targets);
            if (_targets.Count > 0)
            {
                return TapOutcome.Moved;
            }
        }

        return EndPlayerTurn();
    }

    private TapOutcome EndPlayerTurn()
    {
        Selected = -1;
        _chainFrom = -1;
        _targets.Clear();
        Rounds++;

        if (GenerateTurns(_board, AiSide).Count == 0)
        {
            Finish(CheckersResult.PlayerWin);
            return TapOutcome.PlayerWin;
        }

        Current = AiSide;
        Turn? reply = ChooseAiTurn();
        if (reply is null)
        {
            Finish(CheckersResult.PlayerWin);
            return TapOutcome.PlayerWin;
        }

        LastFrom = reply.From;
        LastTo = reply.To;
        bool promoted = ApplyTurn(_board, reply);
        if (promoted || reply.Captured > 0)
        {
            _roundActivity = true;
        }

        if (GenerateTurns(_board, PlayerSide).Count == 0)
        {
            Finish(CheckersResult.AiWin);
            return TapOutcome.AiWin;
        }

        _quietPlies = _roundActivity ? 0 : _quietPlies + 1;
        _roundActivity = false;

        if (_quietPlies >= DrawLimit)
        {
            Finish(CheckersResult.Draw);
            return TapOutcome.Draw;
        }

        Current = PlayerSide;
        return TapOutcome.Moved;
    }

    private void Finish(CheckersResult result)
    {
        Result = result;
        Status = CheckersStatus.Over;
        Selected = -1;
        _chainFrom = -1;
        _targets.Clear();

        if (result == CheckersResult.PlayerWin)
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

    private int CountPieces(int side)
    {
        int count = 0;
        for (int index = 0; index < CellCount; index++)
        {
            if (SideOf(_board[index]) == side)
            {
                count++;
            }
        }

        return count;
    }

    private static int Opponent(int side) => side == PlayerSide ? AiSide : PlayerSide;

    private static (int Dr, int Dc)[] Steps(int piece) => IsKing(piece)
        ? AllSteps
        : SideOf(piece) == PlayerSide ? UpSteps : DownSteps;

    /// <summary>电脑选一个完整回合（含连吃）：对其余所有走法做 Alpha-Beta 搜索。</summary>
    private Turn? ChooseAiTurn()
    {
        List<Turn> turns = GenerateTurns(_board, AiSide);
        if (turns.Count == 0)
        {
            return null;
        }

        Turn? best = null;
        int bestScore = int.MinValue;

        foreach (Turn turn in turns)
        {
            int[] copy = (int[])_board.Clone();
            ApplyTurn(copy, turn);
            int score = Search(copy, PlayerSide, _searchDepth - 1, int.MinValue + 1, int.MaxValue - 1)
                        + _random.Next(0, 4);

            if (score > bestScore)
            {
                bestScore = score;
                best = turn;
            }
        }

        return best;
    }

    private int Search(int[] board, int side, int depth, int alpha, int beta)
    {
        List<Turn> turns = GenerateTurns(board, side);
        if (turns.Count == 0)
        {
            return side == AiSide ? -(90_000 + depth) : 90_000 + depth;
        }

        if (depth <= 0)
        {
            return Evaluate(board);
        }

        if (side == AiSide)
        {
            int best = int.MinValue + 1;
            foreach (Turn turn in turns)
            {
                int[] copy = (int[])board.Clone();
                ApplyTurn(copy, turn);
                int score = Search(copy, PlayerSide, depth - 1, alpha, beta);
                if (score > best)
                {
                    best = score;
                }

                if (best > alpha)
                {
                    alpha = best;
                }

                if (alpha >= beta)
                {
                    break;
                }
            }

            return best;
        }

        int worst = int.MaxValue - 1;
        foreach (Turn turn in turns)
        {
            int[] copy = (int[])board.Clone();
            ApplyTurn(copy, turn);
            int score = Search(copy, AiSide, depth - 1, alpha, beta);
            if (score < worst)
            {
                worst = score;
            }

            if (worst < beta)
            {
                beta = worst;
            }

            if (alpha >= beta)
            {
                break;
            }
        }

        return worst;
    }

    /// <summary>以电脑视角打分：子力 + 推进 + 边线安全。</summary>
    private static int Evaluate(int[] board)
    {
        int score = 0;

        for (int index = 0; index < CellCount; index++)
        {
            int piece = board[index];
            if (piece == 0)
            {
                continue;
            }

            int row = index / Size;
            int col = index % Size;
            bool edge = col == 0 || col == Size - 1;

            switch (piece)
            {
                case AiMan:
                    score += 100 + row * 7 + (edge ? 6 : 0);
                    break;
                case AiKing:
                    score += 168 + (edge ? 4 : 0);
                    break;
                case PlayerMan:
                    score -= 100 + (Size - 1 - row) * 7 + (edge ? 6 : 0);
                    break;
                case PlayerKing:
                    score -= 168 + (edge ? 4 : 0);
                    break;
            }
        }

        return score;
    }

    /// <summary>生成某一方的全部合法回合；有吃子时只返回吃子回合。</summary>
    private static List<Turn> GenerateTurns(int[] board, int side)
    {
        var captures = new List<Turn>();

        for (int index = 0; index < CellCount; index++)
        {
            if (SideOf(board[index]) != side)
            {
                continue;
            }

            CollectCaptures(board, side, index, index, new List<int>(), captures);
        }

        if (captures.Count > 0)
        {
            return captures;
        }

        var moves = new List<Turn>();
        for (int index = 0; index < CellCount; index++)
        {
            if (SideOf(board[index]) != side)
            {
                continue;
            }

            int row = index / Size;
            int col = index % Size;

            foreach ((int dr, int dc) in Steps(board[index]))
            {
                int r = row + dr;
                int c = col + dc;
                if (r < 0 || r >= Size || c < 0 || c >= Size)
                {
                    continue;
                }

                int to = r * Size + c;
                if (board[to] == 0)
                {
                    moves.Add(new Turn(index, new[] { to }, 0));
                }
            }
        }

        return moves;
    }

    private static void CollectCaptures(
        int[] board,
        int side,
        int origin,
        int from,
        List<int> path,
        List<Turn> result)
    {
        int piece = board[from];
        int row = from / Size;
        int col = from % Size;

        foreach ((int dr, int dc) in Steps(piece))
        {
            int midRow = row + dr;
            int midCol = col + dc;
            int landRow = row + 2 * dr;
            int landCol = col + 2 * dc;

            if (landRow < 0 || landRow >= Size || landCol < 0 || landCol >= Size)
            {
                continue;
            }

            int mid = midRow * Size + midCol;
            int land = landRow * Size + landCol;
            if (SideOf(board[mid]) != Opponent(side) || board[land] != 0)
            {
                continue;
            }

            int[] copy = (int[])board.Clone();
            int moved = piece;
            bool promoted = false;

            if (piece == PlayerMan && landRow == 0)
            {
                moved = PlayerKing;
                promoted = true;
            }
            else if (piece == AiMan && landRow == Size - 1)
            {
                moved = AiKing;
                promoted = true;
            }

            copy[from] = 0;
            copy[mid] = 0;
            copy[land] = moved;

            path.Add(land);

            if (promoted)
            {
                result.Add(new Turn(origin, path.ToArray(), path.Count));
            }
            else
            {
                int before = result.Count;
                CollectCaptures(copy, side, origin, land, path, result);
                if (result.Count == before)
                {
                    result.Add(new Turn(origin, path.ToArray(), path.Count));
                }
            }

            path.RemoveAt(path.Count - 1);
        }
    }

    /// <summary>把一整个回合（可能连吃数子）落到棋盘上，返回是否升王。</summary>
    private static bool ApplyTurn(int[] board, Turn turn)
    {
        int from = turn.From;
        int piece = board[from];
        board[from] = 0;

        foreach (int land in turn.Path)
        {
            if (Math.Abs(land / Size - from / Size) == 2)
            {
                board[(from + land) / 2] = 0;
            }

            from = land;
        }

        bool promoted = false;
        if (piece == PlayerMan && from / Size == 0)
        {
            piece = PlayerKing;
            promoted = true;
        }
        else if (piece == AiMan && from / Size == Size - 1)
        {
            piece = AiKing;
            promoted = true;
        }

        board[from] = piece;
        return promoted;
    }

    private sealed class Turn
    {
        public Turn(int from, int[] path, int captured)
        {
            From = from;
            Path = path;
            Captured = captured;
        }

        public int From { get; }

        /// <summary>依次落点，连吃时会有多个。</summary>
        public int[] Path { get; }

        public int Captured { get; }

        public int To => Path[Path.Length - 1];
    }
}
