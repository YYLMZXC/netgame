namespace NetGame.Dodge.Game;

public enum DodgeStatus
{
    Ready,
    Playing,
    Over
}

public readonly record struct ObstacleSnapshot(double X, double Y, double Size);

/// <summary>
/// 霓虹躲避方块规则引擎：玩家在底部左右移动，躲避从顶部不断下落、越来越快的方块。
/// 方块生成位置与下落速度全部由纯 C# 计算；碰撞判定用 AABB。存活时间 + 躲过的方块数计分。
/// </summary>
public sealed class DodgeGame
{
    public const double FieldWidth = 360;
    public const double FieldHeight = 640;
    public const double PlayerWidth = 46;
    public const double PlayerHeight = 18;
    public const double PlayerY = FieldHeight - 54;
    public const double ObstacleSize = 42;
    public const double PlayerSpeed = 360; // px/s

    private readonly Random _random;
    private readonly List<Obstacle> _obstacles = new();
    private double _lastTimestamp = -1;
    private double _spawnTimer;

    public DodgeGame()
        : this(Environment.TickCount)
    {
    }

    public DodgeGame(int seed)
    {
        _random = new Random(seed);
    }

    public DodgeStatus Status { get; private set; } = DodgeStatus.Ready;

    public double PlayerX { get; private set; } = FieldWidth / 2;

    public int Score { get; private set; }

    public double TimeSeconds { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public IReadOnlyList<ObstacleSnapshot> Obstacles
    {
        get
        {
            var list = new List<ObstacleSnapshot>(_obstacles.Count);
            foreach (var o in _obstacles)
            {
                list.Add(new ObstacleSnapshot(o.X, o.Y, o.Size));
            }

            return list;
        }
    }

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    public void Start()
    {
        _obstacles.Clear();
        PlayerX = FieldWidth / 2;
        Score = 0;
        TimeSeconds = 0;
        _spawnTimer = 0;
        _lastTimestamp = -1;
        IsNewBest = false;
        Status = DodgeStatus.Playing;
    }

    public void Move(int direction)
    {
        if (Status != DodgeStatus.Playing)
        {
            return;
        }

        _playerDir = direction < 0 ? -1 : direction > 0 ? 1 : 0;
    }

    private int _playerDir;

    public void Update(double timestampMs)
    {
        if (Status != DodgeStatus.Playing)
        {
            _lastTimestamp = timestampMs;
            return;
        }

        double dt;
        if (_lastTimestamp < 0)
        {
            dt = 0;
        }
        else
        {
            dt = timestampMs - _lastTimestamp;
            if (dt < 0) dt = 0;
            if (dt > 100) dt = 100;
        }
        _lastTimestamp = timestampMs;
        double dts = dt / 1000.0;
        TimeSeconds += dts;

        // 玩家移动
        if (_playerDir != 0)
        {
            PlayerX += _playerDir * PlayerSpeed * dts;
            double min = PlayerWidth / 2;
            double max = FieldWidth - PlayerWidth / 2;
            if (PlayerX < min) PlayerX = min;
            if (PlayerX > max) PlayerX = max;
        }

        // 生成方块：间隔随时间缩短
        double interval = Math.Max(0.35, 1.05 - TimeSeconds * 0.015);
        _spawnTimer += dts;
        while (_spawnTimer >= interval)
        {
            _spawnTimer -= interval;
            SpawnObstacle();
        }

        // 下落速度随时间加快
        double speed = 180 + TimeSeconds * 26;
        for (int i = _obstacles.Count - 1; i >= 0; i--)
        {
            var o = _obstacles[i];
            o.Y += speed * dts;
            if (o.Y - o.Size > FieldHeight)
            {
                _obstacles.RemoveAt(i);
                Score++;
                continue;
            }

            if (HitsPlayer(o))
            {
                GameOver();
                return;
            }
        }

        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }
    }

    private void SpawnObstacle()
    {
        double x = _random.NextDouble() * (FieldWidth - ObstacleSize) + ObstacleSize / 2;
        _obstacles.Add(new Obstacle(x, -ObstacleSize, ObstacleSize));
    }

    private bool HitsPlayer(Obstacle o)
    {
        double px = PlayerX - PlayerWidth / 2;
        double py = PlayerY - PlayerHeight / 2;
        return o.X + o.Size / 2 > px
               && o.X - o.Size / 2 < px + PlayerWidth
               && o.Y + o.Size / 2 > py
               && o.Y - o.Size / 2 < py + PlayerHeight;
    }

    private void GameOver()
    {
        Status = DodgeStatus.Over;
        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }
    }

    private sealed class Obstacle
    {
        public double X;
        public double Y;
        public double Size;

        public Obstacle(double x, double y, double size)
        {
            X = x;
            Y = y;
            Size = size;
        }
    }
}
