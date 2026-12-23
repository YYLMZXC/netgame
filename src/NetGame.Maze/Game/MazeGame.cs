namespace NetGame.Maze.Game;

/// <summary>
/// 霓虹迷宫的规则层：每关用随机化深度优先搜索长出一座完美迷宫（任意两格有且只有一条通路），
/// 沿路收集全部宝石后走进出口即过关。玩家在两个格子之间做匀速插值，撞墙不动，
/// 计时、宝石、关卡与计分都在这里，不引用任何浏览器 API。
/// </summary>
public sealed class MazeGame
{
    public const double MoveDuration = 0.13;
    public const int GemScore = 25;

    private readonly Random _random;

    private bool[] _wallRight = Array.Empty<bool>();
    private bool[] _wallDown = Array.Empty<bool>();
    private bool[] _gems = Array.Empty<bool>();

    private bool _moving;
    private double _moveElapsed;
    private int _fromX;
    private int _fromY;
    private int _toX;
    private int _toY;

    public MazeGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public MazeStatus Status { get; private set; } = MazeStatus.Ready;
    public int Columns { get; private set; } = 9;
    public int Rows { get; private set; } = 7;
    public int Level { get; private set; } = 1;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public bool IsNewRecord { get; private set; }
    public int GemsLeft { get; private set; }
    public int TotalGems { get; private set; }
    public int ExitX { get; private set; }
    public int ExitY { get; private set; }
    public int PlayerCellX { get; private set; }
    public int PlayerCellY { get; private set; }
    public double PlayerX { get; private set; }
    public double PlayerY { get; private set; }
    public double TimeLeft { get; private set; }
    public int LastLevelBonus { get; private set; }

    /// <summary>宝石没集齐就撞出口的次数，页面用它放「锁住」的音效。</summary>
    public int ExitBlockedCount { get; private set; }

    public int CellCount => Columns * Rows;

    /// <summary>玩家是否正在两个格子之间移动。</summary>
    public bool IsMoving => _moving;

    /// <summary>当前关的时间上限。</summary>
    public double LevelSeconds => SecondsForLevel(Level);

    public static double SecondsForLevel(int level)
    {
        return Math.Min(130, 60 + 8 * level);
    }

    public static int GemsForLevel(int level)
    {
        return Math.Min(3 + (level - 1), 6);
    }

    public static (int Columns, int Rows) SizeForLevel(int level)
    {
        switch (level)
        {
            case 1:
                return (9, 7);
            case 2:
                return (11, 9);
            case 3:
                return (13, 9);
            default:
                return (15, 11);
        }
    }

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    /// <summary>指定格子是否有墙：Up 表示上边、Left 表示左边。</summary>
    public bool WallAt(int x, int y, MazeDirection direction)
    {
        if (x < 0 || x >= Columns || y < 0 || y >= Rows)
        {
            return true;
        }

        int cell = y * Columns + x;
        switch (direction)
        {
            case MazeDirection.Up:
                return y == 0 || _wallDown[cell - Columns];
            case MazeDirection.Down:
                return y == Rows - 1 || _wallDown[cell];
            case MazeDirection.Left:
                return x == 0 || _wallRight[cell - 1];
            default:
                return x == Columns - 1 || _wallRight[cell];
        }
    }

    public bool IsGemAt(int x, int y)
    {
        if (x < 0 || x >= Columns || y < 0 || y >= Rows)
        {
            return false;
        }

        return _gems[y * Columns + x];
    }

    public bool IsExitAt(int x, int y)
    {
        return x == ExitX && y == ExitY;
    }

    public void Start()
    {
        Start(1);
    }

    /// <summary>从指定关卡开一局，主要给调试与测试用。</summary>
    public void Start(int level)
    {
        Level = Math.Clamp(level, 1, 99);
        Score = 0;
        IsNewRecord = false;
        BuildLevel();
        Status = MazeStatus.Running;
    }

    public void Restart()
    {
        Start();
    }

    /// <summary>过关后进入下一关，保留分数。</summary>
    public void NextLevel()
    {
        if (Status != MazeStatus.LevelClear)
        {
            return;
        }

        Level++;
        BuildLevel();
        Status = MazeStatus.Running;
    }

    /// <summary>朝某个方向走一格，撞墙或正在移动时返回 false。</summary>
    public bool Move(MazeDirection direction)
    {
        if (Status != MazeStatus.Running || _moving)
        {
            return false;
        }

        if (WallAt(PlayerCellX, PlayerCellY, direction))
        {
            return false;
        }

        _fromX = PlayerCellX;
        _fromY = PlayerCellY;
        _toX = PlayerCellX;
        _toY = PlayerCellY;

        if (direction == MazeDirection.Up)
        {
            _toY--;
        }
        else if (direction == MazeDirection.Down)
        {
            _toY++;
        }
        else if (direction == MazeDirection.Left)
        {
            _toX--;
        }
        else
        {
            _toX++;
        }

        _moving = true;
        _moveElapsed = 0;
        return true;
    }

    public void Update(double dt)
    {
        if (Status != MazeStatus.Running || dt <= 0)
        {
            return;
        }

        if (_moving)
        {
            _moveElapsed += dt;
            double t = Math.Clamp(_moveElapsed / MoveDuration, 0, 1);
            PlayerX = _fromX + (_toX - _fromX) * t;
            PlayerY = _fromY + (_toY - _fromY) * t;

            if (t >= 1)
            {
                Arrive();
            }
        }

        // 过关的瞬间停表，剩余时间与决算用的时间保持一致。
        if (Status != MazeStatus.Running)
        {
            return;
        }

        TimeLeft -= dt;
        if (TimeLeft <= 0)
        {
            TimeLeft = 0;
            Lose();
        }
    }

    /// <summary>测试与调试用：直接铺一座迷宫。</summary>
    public bool LoadMaze(
        int columns,
        int rows,
        IReadOnlyList<bool> rightWalls,
        IReadOnlyList<bool> downWalls,
        int exitX,
        int exitY,
        IReadOnlyList<int> gems,
        double seconds)
    {
        if (columns < 2 || rows < 2 || rightWalls.Count != columns * rows || downWalls.Count != columns * rows)
        {
            return false;
        }

        Columns = columns;
        Rows = rows;
        _wallRight = new bool[columns * rows];
        _wallDown = new bool[columns * rows];
        _gems = new bool[columns * rows];

        for (int i = 0; i < _wallRight.Length; i++)
        {
            _wallRight[i] = rightWalls[i];
            _wallDown[i] = downWalls[i];
        }

        int gemCount = 0;
        foreach (int index in gems)
        {
            if (index >= 0 && index < _gems.Length && !_gems[index])
            {
                _gems[index] = true;
                gemCount++;
            }
        }

        ExitX = exitX;
        ExitY = exitY;
        PlayerCellX = 0;
        PlayerCellY = 0;
        PlayerX = 0;
        PlayerY = 0;
        _moving = false;
        _moveElapsed = 0;
        GemsLeft = gemCount;
        TotalGems = gemCount;
        ExitBlockedCount = 0;
        LastLevelBonus = 0;
        TimeLeft = Math.Clamp(seconds, 0, 999);
        Status = MazeStatus.Running;
        return true;
    }

    /// <summary>测试用：直接改剩余时间。</summary>
    public void SetTimeLeft(double seconds)
    {
        TimeLeft = Math.Clamp(seconds, 0, 999);
    }

    private void Arrive()
    {
        _moving = false;
        PlayerCellX = _toX;
        PlayerCellY = _toY;
        PlayerX = _toX;
        PlayerY = _toY;

        int cell = PlayerCellY * Columns + PlayerCellX;
        if (_gems[cell])
        {
            _gems[cell] = false;
            GemsLeft--;
            Score += GemScore;
        }

        if (IsExitAt(PlayerCellX, PlayerCellY))
        {
            if (GemsLeft == 0)
            {
                ClearLevel();
            }
            else
            {
                ExitBlockedCount++;
            }
        }
    }

    private void ClearLevel()
    {
        int bonus = 80 + (int)Math.Round(TimeLeft * 6);
        LastLevelBonus = bonus;
        Score += bonus;
        Status = MazeStatus.LevelClear;
        UpdateBest();
    }

    private void Lose()
    {
        Status = MazeStatus.Lost;
        _moving = false;
        UpdateBest();
    }

    private void UpdateBest()
    {
        IsNewRecord = Score > 0 && Score > BestScore;
        if (IsNewRecord)
        {
            BestScore = Score;
        }
    }

    private void BuildLevel()
    {
        (int columns, int rows) = SizeForLevel(Level);
        Columns = columns;
        Rows = rows;

        int size = Columns * Rows;
        _wallRight = new bool[size];
        _wallDown = new bool[size];
        _gems = new bool[size];
        for (int i = 0; i < size; i++)
        {
            _wallRight[i] = true;
            _wallDown[i] = true;
        }

        CarveMaze();

        ExitX = Columns - 1;
        ExitY = Rows - 1;
        PlayerCellX = 0;
        PlayerCellY = 0;
        PlayerX = 0;
        PlayerY = 0;
        _moving = false;
        _moveElapsed = 0;
        ExitBlockedCount = 0;
        LastLevelBonus = 0;

        int[] distance = DistancesFrom(0);
        int want = GemsForLevel(Level);
        var order = new List<int>(size);
        for (int i = 1; i < size - 1; i++)
        {
            order.Add(i);
        }

        // 死路优先，再按离起点从远到近排，宝石就会藏在最绕的角落。
        order.Sort((a, b) =>
        {
            int deadA = OpenNeighbors(a) == 1 ? 1 : 0;
            int deadB = OpenNeighbors(b) == 1 ? 1 : 0;
            if (deadA != deadB)
            {
                return deadB - deadA;
            }

            return distance[b] - distance[a];
        });

        int placed = 0;
        foreach (int index in order)
        {
            if (placed >= want)
            {
                break;
            }

            _gems[index] = true;
            placed++;
        }

        TotalGems = placed;
        GemsLeft = placed;
        TimeLeft = SecondsForLevel(Level);
    }

    private void CarveMaze()
    {
        int size = Columns * Rows;
        var visited = new bool[size];
        var stack = new Stack<int>();
        visited[0] = true;
        stack.Push(0);

        Span<int> options = stackalloc int[4];

        while (stack.Count > 0)
        {
            int cell = stack.Peek();
            int x = cell % Columns;
            int y = cell / Columns;
            int count = 0;

            if (x > 0 && !visited[cell - 1])
            {
                options[count++] = 0;
            }

            if (x < Columns - 1 && !visited[cell + 1])
            {
                options[count++] = 1;
            }

            if (y > 0 && !visited[cell - Columns])
            {
                options[count++] = 2;
            }

            if (y < Rows - 1 && !visited[cell + Columns])
            {
                options[count++] = 3;
            }

            if (count == 0)
            {
                stack.Pop();
                continue;
            }

            int pick = options[_random.Next(count)];
            int next;
            if (pick == 0)
            {
                next = cell - 1;
                _wallRight[next] = false;
            }
            else if (pick == 1)
            {
                next = cell + 1;
                _wallRight[cell] = false;
            }
            else if (pick == 2)
            {
                next = cell - Columns;
                _wallDown[next] = false;
            }
            else
            {
                next = cell + Columns;
                _wallDown[cell] = false;
            }

            visited[next] = true;
            stack.Push(next);
        }
    }

    private int OpenNeighbors(int cell)
    {
        int x = cell % Columns;
        int y = cell / Columns;
        int count = 0;
        if (!WallAt(x, y, MazeDirection.Up))
        {
            count++;
        }

        if (!WallAt(x, y, MazeDirection.Down))
        {
            count++;
        }

        if (!WallAt(x, y, MazeDirection.Left))
        {
            count++;
        }

        if (!WallAt(x, y, MazeDirection.Right))
        {
            count++;
        }

        return count;
    }

    /// <summary>从起点做一次广度优先，得到每格的步数（不可达为 -1）。</summary>
    private int[] DistancesFrom(int start)
    {
        int size = Columns * Rows;
        var distance = new int[size];
        for (int i = 0; i < size; i++)
        {
            distance[i] = -1;
        }

        var queue = new Queue<int>();
        distance[start] = 0;
        queue.Enqueue(start);

        while (queue.Count > 0)
        {
            int cell = queue.Dequeue();
            int x = cell % Columns;
            int y = cell / Columns;
            int next = distance[cell] + 1;

            if (!WallAt(x, y, MazeDirection.Up) && distance[cell - Columns] < 0)
            {
                distance[cell - Columns] = next;
                queue.Enqueue(cell - Columns);
            }

            if (!WallAt(x, y, MazeDirection.Down) && distance[cell + Columns] < 0)
            {
                distance[cell + Columns] = next;
                queue.Enqueue(cell + Columns);
            }

            if (!WallAt(x, y, MazeDirection.Left) && distance[cell - 1] < 0)
            {
                distance[cell - 1] = next;
                queue.Enqueue(cell - 1);
            }

            if (!WallAt(x, y, MazeDirection.Right) && distance[cell + 1] < 0)
            {
                distance[cell + 1] = next;
                queue.Enqueue(cell + 1);
            }
        }

        return distance;
    }
}
