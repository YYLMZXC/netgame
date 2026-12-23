namespace NetGame.Racer.Game;

/// <summary>
/// 霓虹赛车躲避的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 三车道无限公路，玩家在底部左右变道，障碍车从上往下冲；
/// 距离越远速度越快、出车间隔越短，撞上即结束，分数只取决于跑过的距离。
/// </summary>
public sealed class RacerGame
{
    public const int LaneCount = 3;
    public const float PlayerY = 0.82f;
    public const float CollisionDepth = 0.075f;
    public const float CrashWidth = 0.62f;
    public const float SpawnY = -0.12f;
    public const float RemoveY = 1.35f;

    private readonly List<Obstacle> _obstacles = new();
    private readonly Random _random;

    private double _elapsed;
    private double _spawnTimer;

    public RacerGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public RaceStatus Status { get; private set; } = RaceStatus.Ready;
    public int Lane { get; private set; } = 1;
    public float PlayerX { get; private set; } = 1.5f;
    public double Distance { get; private set; }
    public double Elapsed => _elapsed;
    public int Score => (int)(Distance * 10);
    public int BestScore { get; private set; }
    public bool IsNewRecord { get; private set; }
    public IReadOnlyList<Obstacle> Obstacles => _obstacles;

    /// <summary>当前车速（画面高度/秒），随行驶时间从 0.55 提到 1.15。</summary>
    public double Speed => SpeedAt(_elapsed);

    /// <summary>指定行驶时间对应的车速，单独拆出来便于测试。</summary>
    public static double SpeedAt(double elapsed)
    {
        return 0.55 + 0.6 * Math.Clamp(elapsed / 70, 0, 1);
    }

    /// <summary>车道虚线滚动相位 0→1，供渲染层画路面。</summary>
    public double Scroll => Distance * 2.2 % 1.0;

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public void Start()
    {
        _obstacles.Clear();
        _elapsed = 0;
        _spawnTimer = 0.7;
        Distance = 0;
        Lane = 1;
        PlayerX = 1.5f;
        IsNewRecord = false;
        Status = RaceStatus.Running;
    }

    public void Restart()
    {
        Start();
    }

    public void MoveLeft()
    {
        if (Status == RaceStatus.Running && Lane > 0)
        {
            Lane--;
        }
    }

    public void MoveRight()
    {
        if (Status == RaceStatus.Running && Lane < LaneCount - 1)
        {
            Lane++;
        }
    }

    /// <summary>测试与调试用：直接在指定车道放一辆车。</summary>
    public bool AddObstacle(int lane, float y)
    {
        if (lane < 0 || lane >= LaneCount)
        {
            return false;
        }

        _obstacles.Add(new Obstacle(lane, y, _random.Next(3)));
        return true;
    }

    public void Update(double dt)
    {
        if (Status != RaceStatus.Running || dt <= 0)
        {
            return;
        }

        _elapsed += dt;
        double speed = Speed;
        Distance += speed * dt;

        float target = Lane + 0.5f;
        float step = 6.5f * (float)dt;
        float gap = target - PlayerX;
        if (Math.Abs(gap) <= step)
        {
            PlayerX = target;
        }
        else
        {
            PlayerX += Math.Sign(gap) * step;
        }

        for (int i = _obstacles.Count - 1; i >= 0; i--)
        {
            Obstacle obstacle = _obstacles[i];
            obstacle.Y += (float)(speed * 1.18 * dt);

            if (obstacle.Y > RemoveY)
            {
                _obstacles.RemoveAt(i);
                continue;
            }

            if (Math.Abs(obstacle.Y - PlayerY) <= CollisionDepth
                && Math.Abs(obstacle.X - PlayerX) < CrashWidth)
            {
                Crash();
                return;
            }
        }

        _spawnTimer -= dt;
        if (_spawnTimer <= 0)
        {
            Spawn();
            _spawnTimer = SpawnInterval;
        }
    }

    /// <summary>当前出车间隔，从 0.95 秒压到 0.5 秒。</summary>
    public double SpawnInterval => SpawnIntervalAt(_elapsed);

    /// <summary>指定行驶时间对应的出车间隔，单独拆出来便于测试。</summary>
    public static double SpawnIntervalAt(double elapsed)
    {
        return 0.95 - 0.45 * Math.Clamp(elapsed / 60, 0, 1);
    }

    private void Crash()
    {
        Status = RaceStatus.Crashed;
        IsNewRecord = Score > 0 && Score > BestScore;
        if (IsNewRecord)
        {
            BestScore = Score;
        }
    }

    private void Spawn()
    {
        Span<bool> blocked = stackalloc bool[LaneCount];
        foreach (Obstacle obstacle in _obstacles)
        {
            if (obstacle.Y < 0.3)
            {
                blocked[obstacle.Lane] = true;
            }
        }

        int lane = PickLane(blocked);
        if (lane < 0)
        {
            return;
        }

        _obstacles.Add(new Obstacle(lane, SpawnY, _random.Next(3)));
        blocked[lane] = true;

        // 后半程偶尔一次刷两辆，但永远留一条空车道。
        bool doubleSpawn = _elapsed > 22 && _random.Next(100) < 38;
        if (!doubleSpawn)
        {
            return;
        }

        int second = PickLane(blocked);
        if (second >= 0)
        {
            _obstacles.Add(new Obstacle(second, SpawnY, _random.Next(3)));
            blocked[second] = true;
        }
    }

    private int PickLane(Span<bool> blocked)
    {
        Span<int> free = stackalloc int[LaneCount];
        int count = 0;

        for (int lane = 0; lane < LaneCount; lane++)
        {
            if (!blocked[lane])
            {
                free[count++] = lane;
            }
        }

        return count == 0 ? -1 : free[_random.Next(count)];
    }
}
