namespace NetGame.Snake.Game;

/// <summary>
/// 贪吃蛇的全部规则实现：不依赖任何浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 渲染层只读取状态，所有状态变更都必须通过本类的方法。
/// </summary>
public sealed class SnakeGame
{
    /// <summary>每吃到一个食物获得的分数。</summary>
    public const int PointsPerFood = 10;

    private const int InitialLength = 3;
    private const int FoodsPerLevel = 5;
    private const int MaxQueuedTurns = 2;

    private const double BaseIntervalMs = 150d;
    private const double MinIntervalMs = 60d;
    private const double SpeedUpPerFoodMs = 4d;

    private readonly Random _random;
    private readonly List<Cell> _body = new();
    private readonly HashSet<Cell> _occupied = new();
    private readonly List<Direction> _queuedTurns = new();

    public SnakeGame(int columns = 24, int rows = 20, int? randomSeed = null)
    {
        Columns = Math.Clamp(columns, 8, 80);
        Rows = Math.Clamp(rows, 8, 60);
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        Reset();
    }

    public int Columns { get; }
    public int Rows { get; }
    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public Direction Heading { get; private set; } = Direction.Right;
    public int Score { get; private set; }
    public int HighScore { get; private set; }
    public Cell Food { get; private set; }

    /// <summary>蛇身，索引 0 为蛇头。</summary>
    public IReadOnlyList<Cell> Body => _body;

    public int Length => _body.Count;

    /// <summary>等级：每吃 5 个食物升一级。</summary>
    public int Level => Score / (PointsPerFood * FoodsPerLevel) + 1;

    /// <summary>当前每次前进所需的时间间隔，随得分递减，即越来越快。</summary>
    public double TickIntervalMs
    {
        get
        {
            double interval = BaseIntervalMs - (Score / PointsPerFood) * SpeedUpPerFoodMs;
            return Math.Max(MinIntervalMs, interval);
        }
    }

    /// <summary>开始新一局。</summary>
    public void Start()
    {
        Reset();
        Status = GameStatus.Running;
    }

    /// <summary>在运行与暂停之间切换；未开局或已结束时返回 false。</summary>
    public bool TogglePause()
    {
        switch (Status)
        {
            case GameStatus.Running:
                Status = GameStatus.Paused;
                _queuedTurns.Clear();
                return true;
            case GameStatus.Paused:
                Status = GameStatus.Running;
                return true;
            default:
                return false;
        }
    }

    /// <summary>转入方向指令。反向或重复指令会被忽略，最多缓存两步以容忍快速连按。</summary>
    public bool QueueDirection(Direction direction)
    {
        if (direction == Direction.None)
        {
            return false;
        }

        if (Status != GameStatus.Running && Status != GameStatus.Ready)
        {
            return false;
        }

        Direction reference = _queuedTurns.Count > 0 ? _queuedTurns[_queuedTurns.Count - 1] : Heading;
        if (direction == reference || IsOpposite(direction, reference))
        {
            return false;
        }

        if (_queuedTurns.Count >= MaxQueuedTurns)
        {
            return false;
        }

        _queuedTurns.Add(direction);
        return true;
    }

    /// <summary>推进一帧逻辑。只有在 Running 状态下才会移动。</summary>
    public StepResult Step()
    {
        if (Status != GameStatus.Running)
        {
            return StepResult.Idle;
        }

        if (_queuedTurns.Count > 0)
        {
            Heading = _queuedTurns[0];
            _queuedTurns.RemoveAt(0);
        }

        Cell head = _body[0];
        Cell next = Heading switch
        {
            Direction.Up => new Cell(head.X, head.Y - 1),
            Direction.Down => new Cell(head.X, head.Y + 1),
            Direction.Left => new Cell(head.X - 1, head.Y),
            Direction.Right => new Cell(head.X + 1, head.Y),
            _ => head
        };

        if (next.X < 0 || next.Y < 0 || next.X >= Columns || next.Y >= Rows)
        {
            Status = GameStatus.Over;
            return StepResult.Died;
        }

        bool eating = next == Food;
        Cell tail = _body[_body.Count - 1];

        // 尾巴在同一帧会让出格子，所以「不吃食物时撞尾巴」是合法走法。
        bool hitsBody = _occupied.Contains(next) && !(!eating && next == tail);
        if (hitsBody)
        {
            Status = GameStatus.Over;
            return StepResult.Died;
        }

        if (!eating)
        {
            _occupied.Remove(tail);
            _body.RemoveAt(_body.Count - 1);
        }

        _body.Insert(0, next);
        _occupied.Add(next);

        if (!eating)
        {
            return StepResult.Moved;
        }

        Score += PointsPerFood;
        if (Score > HighScore)
        {
            HighScore = Score;
        }

        SpawnFood();
        return StepResult.Ate;
    }

    /// <summary>用本地存档里的历史最高分初始化。</summary>
    public void SetHighScore(int value)
    {
        if (value > HighScore)
        {
            HighScore = value;
        }
    }

    private void Reset()
    {
        _body.Clear();
        _occupied.Clear();
        _queuedTurns.Clear();

        Score = 0;
        Heading = Direction.Right;
        Status = GameStatus.Ready;

        // 蛇从棋盘左侧三分之一处出发，蛇头在右，向右移动。
        int startX = Math.Max(InitialLength, Columns / 3);
        int startY = Rows / 2;
        for (int i = 0; i < InitialLength; i++)
        {
            var cell = new Cell(startX - i, startY);
            _body.Add(cell);
            _occupied.Add(cell);
        }

        SpawnFood();
    }

    private void SpawnFood()
    {
        if (_occupied.Count >= Columns * Rows)
        {
            // 棋盘填满，视为通关。
            Status = GameStatus.Over;
            return;
        }

        while (true)
        {
            var candidate = new Cell(_random.Next(Columns), _random.Next(Rows));
            if (_occupied.Contains(candidate))
            {
                continue;
            }

            Food = candidate;
            return;
        }
    }

    private static bool IsOpposite(Direction a, Direction b) => (a, b) switch
    {
        (Direction.Up, Direction.Down) => true,
        (Direction.Down, Direction.Up) => true,
        (Direction.Left, Direction.Right) => true,
        (Direction.Right, Direction.Left) => true,
        _ => false
    };
}