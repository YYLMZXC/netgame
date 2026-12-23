namespace NetGame.PopStar.Game;

/// <summary>消灭星星的状态。</summary>
public enum PopStarStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>
/// 霓虹消灭星星规则引擎：10×10 彩色方块，点击 2 个及以上同色相邻（四连通）方块即可消除，
/// 上方方块下落、空列向左收拢。得分 = n×(n−1)，清空盘面额外奖励。
/// 连通、消除、下落与收拢全部在纯 C# 里完成。
/// </summary>
public sealed class PopStarGame
{
    public const int Rows = 10;
    public const int Cols = 10;
    public const int ColorCount = 5;
    public const int ClearBonus = 1000;

    private readonly Random _random;
    private readonly int[][] _grid;

    public PopStarGame()
        : this(Environment.TickCount)
    {
    }

    public PopStarGame(int seed)
    {
        _random = new Random(seed);
        _grid = new int[Rows][];
        for (int r = 0; r < Rows; r++)
        {
            _grid[r] = new int[Cols];
        }
    }

    public PopStarStatus Status { get; private set; } = PopStarStatus.Ready;

    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>最近一次消除的块数（0 表示未消除）。</summary>
    public int LastClearCount { get; private set; }

    /// <summary>最近一次消除获得的分数。</summary>
    public int LastClearScore { get; private set; }

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    /// <summary>按 行×列 展平的网格，-1 表示空。</summary>
    public int[] Flatten()
    {
        var flat = new int[Rows * Cols];
        for (int r = 0; r < Rows; r++)
        {
            for (int c = 0; c < Cols; c++)
            {
                flat[r * Cols + c] = _grid[r][c];
            }
        }

        return flat;
    }

    public int GetCell(int row, int col)
    {
        if (row < 0 || row >= Rows || col < 0 || col >= Cols)
        {
            return -1;
        }

        return _grid[row][col];
    }

    public void Start()
    {
        for (int r = 0; r < Rows; r++)
        {
            for (int c = 0; c < Cols; c++)
            {
                _grid[r][c] = _random.Next(ColorCount);
            }
        }

        Score = 0;
        LastClearCount = 0;
        LastClearScore = 0;
        IsNewBest = false;
        Status = PopStarStatus.Playing;
    }

    /// <summary>点击第 index 格（index = row*Cols + col），返回是否消除了方块。</summary>
    public bool Click(int index)
    {
        if (Status != PopStarStatus.Playing)
        {
            return false;
        }

        int row = index / Cols;
        int col = index % Cols;
        return ClickCell(row, col);
    }

    public bool ClickCell(int row, int col)
    {
        if (Status != PopStarStatus.Playing)
        {
            return false;
        }

        int color = GetCell(row, col);
        if (color < 0)
        {
            LastClearCount = 0;
            LastClearScore = 0;
            return false;
        }

        List<(int R, int C)> cluster = GetCluster(row, col, color);
        if (cluster.Count < 2)
        {
            LastClearCount = 0;
            LastClearScore = 0;
            return false;
        }

        // 消除
        foreach (var cell in cluster)
        {
            _grid[cell.R][cell.C] = -1;
        }

        int gain = cluster.Count * (cluster.Count - 1);
        Score += gain;
        LastClearCount = cluster.Count;
        LastClearScore = gain;

        ApplyGravity();
        CompactColumns();

        if (!HasMoves())
        {
            if (RemainingBlocks() == 0)
            {
                Score += ClearBonus;
            }

            if (Score > BestScore)
            {
                BestScore = Score;
                IsNewBest = true;
            }

            Status = PopStarStatus.Over;
        }

        return true;
    }

    public int RemainingBlocks()
    {
        int count = 0;
        for (int r = 0; r < Rows; r++)
        {
            for (int c = 0; c < Cols; c++)
            {
                if (_grid[r][c] >= 0)
                {
                    count++;
                }
            }
        }

        return count;
    }

    /// <summary>预览某个格子所在的连通块大小（不修改盘面）。</summary>
    public int PreviewCluster(int index)
    {
        int row = index / Cols;
        int col = index % Cols;
        int color = GetCell(row, col);
        return color < 0 ? 0 : GetCluster(row, col, color).Count;
    }

    private List<(int R, int C)> GetCluster(int row, int col, int color)
    {
        var cluster = new List<(int, int)>();
        var visited = new bool[Rows][];
        for (int r = 0; r < Rows; r++)
        {
            visited[r] = new bool[Cols];
        }

        var queue = new Queue<(int R, int C)>();
        queue.Enqueue((row, col));
        visited[row][col] = true;

        while (queue.Count > 0)
        {
            var (r, c) = queue.Dequeue();
            cluster.Add((r, c));

            TryAdd(queue, visited, r - 1, c, color);
            TryAdd(queue, visited, r + 1, c, color);
            TryAdd(queue, visited, r, c - 1, color);
            TryAdd(queue, visited, r, c + 1, color);
        }

        return cluster;
    }

    private void TryAdd(Queue<(int R, int C)> queue, bool[][] visited, int r, int c, int color)
    {
        if (r < 0 || r >= Rows || c < 0 || c >= Cols)
        {
            return;
        }

        if (visited[r][c] || _grid[r][c] != color)
        {
            return;
        }

        visited[r][c] = true;
        queue.Enqueue((r, c));
    }

    private bool HasMoves()
    {
        for (int r = 0; r < Rows; r++)
        {
            for (int c = 0; c < Cols; c++)
            {
                int color = _grid[r][c];
                if (color < 0)
                {
                    continue;
                }

                if (GetCell(r + 1, c) == color || GetCell(r, c + 1) == color)
                {
                    return true;
                }
            }
        }

        return false;
    }

    /// <summary>每列内的方块向下落。</summary>
    private void ApplyGravity()
    {
        for (int c = 0; c < Cols; c++)
        {
            var column = new List<int>(Rows);
            for (int r = Rows - 1; r >= 0; r--)
            {
                if (_grid[r][c] >= 0)
                {
                    column.Add(_grid[r][c]);
                }
            }

            for (int r = Rows - 1; r >= 0; r--)
            {
                int fromBottom = Rows - 1 - r;
                _grid[r][c] = fromBottom < column.Count ? column[fromBottom] : -1;
            }
        }
    }

    /// <summary>空列向左收拢。</summary>
    private void CompactColumns()
    {
        var nonEmptyCols = new List<int>();
        for (int c = 0; c < Cols; c++)
        {
            bool hasBlock = false;
            for (int r = 0; r < Rows; r++)
            {
                if (_grid[r][c] >= 0)
                {
                    hasBlock = true;
                    break;
                }
            }

            if (hasBlock)
            {
                nonEmptyCols.Add(c);
            }
        }

        var newGrid = new int[Rows][];
        for (int r = 0; r < Rows; r++)
        {
            newGrid[r] = new int[Cols];
            for (int c = 0; c < Cols; c++)
            {
                newGrid[r][c] = -1;
            }
        }

        for (int newCol = 0; newCol < nonEmptyCols.Count; newCol++)
        {
            int oldCol = nonEmptyCols[newCol];
            for (int r = 0; r < Rows; r++)
            {
                newGrid[r][newCol] = _grid[r][oldCol];
            }
        }

        for (int r = 0; r < Rows; r++)
        {
            _grid[r] = newGrid[r];
        }
    }
}
