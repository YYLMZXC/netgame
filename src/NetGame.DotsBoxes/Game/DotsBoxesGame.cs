namespace NetGame.DotsBoxes.Game;

/// <summary>霓虹点格棋状态。</summary>
public enum DotsStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>一次落线记录：EdgeId 为 0..39，Boxes 为本步围成的方格数，Owner 0=玩家、1=电脑。</summary>
public readonly record struct DotsMove(int EdgeId, int Boxes, int Owner);

/// <summary>
/// 霓虹点格棋规则引擎：5×5 点阵（4×4 个方格、40 条边）。
/// 玩家和电脑轮流在两点之间画一条未占用的线，围成一个或多个方格即可得分并继续走；
/// 所有边画完后分高者胜，玩家连胜会记录在 BestWins。电脑 AI 优先围格，其次避免送出可围的边。
/// 纯 C# 实现，不含浏览器 API。
/// </summary>
public sealed class DotsBoxesGame
{
    public const int DotsPerSide = 5;
    public const int BoxesPerSide = 4;
    public const int TotalBoxes = 16;
    public const int HorizontalEdges = 20;
    public const int TotalEdges = 40;

    private readonly Random _random;
    private readonly int[] _edges = new int[TotalEdges];
    private readonly int[] _boxes = new int[TotalBoxes];
    private int _turn;
    private int _claimedEdges;

    public DotsBoxesGame()
        : this(Environment.TickCount)
    {
    }

    public DotsBoxesGame(int seed)
    {
        _random = new Random(seed);
        ResetBoard();
    }

    public DotsStatus Status { get; private set; } = DotsStatus.Ready;
    public int Turn => _turn;
    public int PlayerScore { get; private set; }
    public int ComputerScore { get; private set; }
    public int Wins { get; private set; }
    public int BestWins { get; private set; }
    public bool IsNewBest { get; private set; }
    public int BoxesLeft => TotalBoxes - PlayerScore - ComputerScore;
    public IReadOnlyList<int> Edges => _edges;
    public IReadOnlyList<int> Boxes => _boxes;

    public void SetBest(int best) => BestWins = Math.Max(0, best);

    public void Start()
    {
        ResetBoard();
        Status = DotsStatus.Playing;
        _turn = 0;
        IsNewBest = false;
    }

    /// <summary>玩家点击一条边；无效或不是玩家回合返回 null，否则返回围成的方格数。</summary>
    public int? ClaimEdge(int edgeId)
    {
        if (Status != DotsStatus.Playing || _turn != 0)
        {
            return null;
        }

        if (edgeId < 0 || edgeId >= TotalEdges || _edges[edgeId] != -1)
        {
            return null;
        }

        int boxes = ApplyEdge(edgeId, 0);
        if (boxes == 0)
        {
            _turn = 1;
        }

        if (_claimedEdges >= TotalEdges)
        {
            EndGame();
        }

        return boxes;
    }

    /// <summary>电脑走一步；不是电脑回合或无效时返回 null。</summary>
    public DotsMove? ComputerMove()
    {
        if (Status != DotsStatus.Playing || _turn != 1)
        {
            return null;
        }

        int edge = ChooseComputerEdge();
        if (edge < 0)
        {
            return null;
        }

        int boxes = ApplyEdge(edge, 1);
        if (boxes == 0)
        {
            _turn = 0;
        }

        if (_claimedEdges >= TotalEdges)
        {
            EndGame();
        }

        return new DotsMove(edge, boxes, 1);
    }

    private void ResetBoard()
    {
        Array.Fill(_edges, -1);
        Array.Fill(_boxes, -1);
        PlayerScore = 0;
        ComputerScore = 0;
        _claimedEdges = 0;
        _turn = 0;
    }

    private int ApplyEdge(int edgeId, int owner)
    {
        if (edgeId < 0 || edgeId >= TotalEdges || _edges[edgeId] != -1)
        {
            return 0;
        }

        _edges[edgeId] = owner;
        _claimedEdges++;

        int completed = 0;
        GetAdjacentBoxes(edgeId, out int first, out int second);
        if (first >= 0) completed += TryCompleteBox(first, owner);
        if (second >= 0) completed += TryCompleteBox(second, owner);
        return completed;
    }

    private int TryCompleteBox(int box, int owner)
    {
        if (_boxes[box] != -1 || !IsBoxComplete(box))
        {
            return 0;
        }

        _boxes[box] = owner;
        if (owner == 0) PlayerScore++;
        else ComputerScore++;
        return 1;
    }

    private bool IsBoxComplete(int box)
    {
        BoxEdges(box, out int top, out int bottom, out int left, out int right);
        return _edges[top] != -1 && _edges[bottom] != -1 && _edges[left] != -1 && _edges[right] != -1;
    }

    private static void BoxEdges(int box, out int top, out int bottom, out int left, out int right)
    {
        int row = box / BoxesPerSide;
        int col = box % BoxesPerSide;
        top = row * BoxesPerSide + col;
        bottom = (row + 1) * BoxesPerSide + col;
        left = HorizontalEdges + row * DotsPerSide + col;
        right = left + 1;
    }

    private static void GetAdjacentBoxes(int edgeId, out int first, out int second)
    {
        first = -1;
        second = -1;

        if (edgeId < HorizontalEdges)
        {
            // 横边：5 行 × 4 段，每段左右相邻格子由 col 决定。
            int row = edgeId / BoxesPerSide;
            int col = edgeId % BoxesPerSide;
            if (row > 0)
            {
                first = (row - 1) * BoxesPerSide + col;
            }

            if (row < BoxesPerSide)
            {
                int box = row * BoxesPerSide + col;
                if (first < 0) first = box;
                else second = box;
            }
        }
        else
        {
            // 竖边：4 行 × 5 列，每段上下相邻格子由 row 决定。
            int k = edgeId - HorizontalEdges;
            int row = k / DotsPerSide;
            int col = k % DotsPerSide;
            if (col > 0)
            {
                first = row * BoxesPerSide + (col - 1);
            }

            if (col < BoxesPerSide)
            {
                int box = row * BoxesPerSide + col;
                if (first < 0) first = box;
                else second = box;
            }
        }
    }

    private int CountNewBoxes(int edgeA, int ownerA, int edgeB, int ownerB)
    {
        int oldA = _edges[edgeA];
        int oldB = edgeB >= 0 ? _edges[edgeB] : -1;
        _edges[edgeA] = ownerA;
        if (edgeB >= 0) _edges[edgeB] = ownerB;

        int completed = 0;
        for (int box = 0; box < TotalBoxes; box++)
        {
            if (_boxes[box] == -1 && IsBoxComplete(box))
            {
                completed++;
            }
        }

        _edges[edgeA] = oldA;
        if (edgeB >= 0) _edges[edgeB] = oldB;
        return completed;
    }

    private int ChooseComputerEdge()
    {
        var unclaimed = new List<int>(TotalEdges);
        for (int edge = 0; edge < TotalEdges; edge++)
        {
            if (_edges[edge] == -1) unclaimed.Add(edge);
        }

        if (unclaimed.Count == 0)
        {
            return -1;
        }

        // 1) 能立刻围格就围，优先一次围两个。
        int bestGain = 0;
        var gainEdges = new List<int>();
        foreach (int edge in unclaimed)
        {
            int gain = CountNewBoxes(edge, 1, -1, -1);
            if (gain > bestGain)
            {
                bestGain = gain;
                gainEdges.Clear();
                gainEdges.Add(edge);
            }
            else if (gain == bestGain && gain > 0)
            {
                gainEdges.Add(edge);
            }
        }

        if (bestGain > 0)
        {
            return gainEdges[_random.Next(gainEdges.Count)];
        }

        // 2) 不能围格时，尽量不给对手送出可围的边。
        int bestWorst = int.MaxValue;
        var safeEdges = new List<int>();
        foreach (int edge in unclaimed)
        {
            int worstReply = 0;
            foreach (int reply in unclaimed)
            {
                if (reply == edge)
                {
                    continue;
                }

                int gain = CountNewBoxes(edge, 1, reply, 0);
                if (gain > worstReply)
                {
                    worstReply = gain;
                    if (worstReply >= 2) break;
                }
            }

            if (worstReply < bestWorst)
            {
                bestWorst = worstReply;
                safeEdges.Clear();
                safeEdges.Add(edge);
            }
            else if (worstReply == bestWorst)
            {
                safeEdges.Add(edge);
            }
        }

        return safeEdges[_random.Next(safeEdges.Count)];
    }

    private void EndGame()
    {
        Status = DotsStatus.Over;
        if (PlayerScore > ComputerScore)
        {
            Wins++;
            if (Wins > BestWins)
            {
                BestWins = Wins;
                IsNewBest = true;
            }
        }
        else
        {
            Wins = 0;
        }
    }
}
