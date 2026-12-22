namespace NetGame.Slicer.Game;

/// <summary>
/// 切水果的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 水果从底部抛起后受重力下落，挥砍用线段与圆的相交判定；
/// 漏掉三个水果结束，切到炸弹立即结束；一次挥砍切中多个有连击加分。
/// </summary>
public sealed class SlicerGame
{
    public const double ViewWidth = 480;
    public const double ViewHeight = 360;
    public const double Gravity = 520;
    public const int StartLives = 3;
    public const double StepSeconds = 1.0 / 60.0;

    private const double SlicedTolerance = 6;
    private const double BombChanceAfter = 12;

    private readonly Random _random;
    private readonly List<Fruit> _fruits = new List<Fruit>();
    private readonly List<FruitHalf> _halves = new List<FruitHalf>();
    private readonly List<Spark> _sparks = new List<Spark>();

    private double _spawnTimer = 0.6;
    private double _elapsed;

    public SlicerGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public int Lives { get; private set; } = StartLives;
    public int SlicedCount { get; private set; }
    public bool BombHit { get; private set; }
    public IReadOnlyList<Fruit> Fruits => _fruits;
    public IReadOnlyList<FruitHalf> Halves => _halves;
    public IReadOnlyList<Spark> Sparks => _sparks;

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public void Start()
    {
        _fruits.Clear();
        _halves.Clear();
        _sparks.Clear();
        Score = 0;
        Lives = StartLives;
        SlicedCount = 0;
        BombHit = false;
        _elapsed = 0;
        _spawnTimer = 0.6;
        Status = GameStatus.Running;
    }

    public bool TogglePause()
    {
        switch (Status)
        {
            case GameStatus.Running:
                Status = GameStatus.Paused;
                return true;
            case GameStatus.Paused:
                Status = GameStatus.Running;
                return true;
            default:
                return false;
        }
    }

    public void Update(double dt)
    {
        if (dt <= 0)
        {
            return;
        }

        UpdateEffect(dt);
        if (Status != GameStatus.Running)
        {
            return;
        }

        _elapsed += dt;

        _spawnTimer -= dt;
        if (_spawnTimer <= 0)
        {
            int count = _random.Next(1, 3);
            for (int i = 0; i < count; i++)
            {
                SpawnFruit();
            }

            double interval = Math.Max(0.42, 0.95 - _elapsed * 0.012);
            _spawnTimer = interval * (0.85 + _random.NextDouble() * 0.35);
        }

        for (int i = _fruits.Count - 1; i >= 0; i--)
        {
            Fruit fruit = _fruits[i];
            fruit.VY += Gravity * dt;
            fruit.X += fruit.VX * dt;
            fruit.Y += fruit.VY * dt;
            fruit.Angle += fruit.Spin * dt;

            bool isBomb = fruit.Kind == (int)FruitKind.Bomb;
            if (fruit.X < -50 || fruit.X > ViewWidth + 50)
            {
                _fruits.RemoveAt(i);
                continue;
            }

            if (fruit.Y - fruit.Radius > ViewHeight + 10)
            {
                _fruits.RemoveAt(i);
                if (!isBomb)
                {
                    MissFruit();
                }
            }
        }
    }

    /// <summary>用一条挥砍线段结算：切中水果加分，切中炸弹立即结束。</summary>
    public SliceOutcome Slice(double ax, double ay, double bx, double by)
    {
        var outcome = new SliceOutcome();
        if (Status != GameStatus.Running)
        {
            return outcome;
        }

        for (int i = _fruits.Count - 1; i >= 0; i--)
        {
            Fruit fruit = _fruits[i];
            if (DistanceToSegment(fruit.X, fruit.Y, ax, ay, bx, by) > fruit.Radius + SlicedTolerance)
            {
                continue;
            }

            _fruits.RemoveAt(i);
            outcome.Sliced++;

            if (fruit.Kind == (int)FruitKind.Bomb)
            {
                outcome.HitBomb = true;
                continue;
            }

            SplitFruit(fruit);
            SlicedCount++;
            Score += 10;
            UpdateBestScore();
        }

        if (outcome.HitBomb)
        {
            BombHit = true;
            Status = GameStatus.Over;
            UpdateBestScore();
            SpawnSparks(ax, ay, 4, 14);
            return outcome;
        }

        if (outcome.Sliced > 1)
        {
            Score += (outcome.Sliced - 1) * 10;
            UpdateBestScore();
        }

        return outcome;
    }

    private void SpawnFruit()
    {
        bool bomb = _elapsed > BombChanceAfter && _random.NextDouble() < 0.12;
        double radius = bomb ? 17 : 17 + _random.NextDouble() * 5;
        double x = 70 + _random.NextDouble() * (ViewWidth - 140);
        double vy = -(400 + _random.NextDouble() * 110);
        double vx = (_random.NextDouble() - 0.5) * 210;
        if (Math.Abs(vx) < 45)
        {
            vx = vx < 0 ? -45 : 45;
        }

        _fruits.Add(new Fruit
        {
            X = x,
            Y = ViewHeight + radius + 10,
            VX = vx,
            VY = vy,
            Radius = radius,
            Angle = _random.NextDouble() * Math.PI * 2,
            Spin = (_random.NextDouble() - 0.5) * 3.2,
            Kind = bomb ? (int)FruitKind.Bomb : _random.Next(0, 4)
        });
    }

    private void SplitFruit(Fruit fruit)
    {
        for (int i = 0; i < 2; i++)
        {
            _halves.Add(new FruitHalf
            {
                X = fruit.X,
                Y = fruit.Y,
                VX = fruit.VX + (i == 0 ? -110 : 110),
                VY = fruit.VY - 40,
                Angle = fruit.Angle + (i == 0 ? -0.35 : 0.35),
                Spin = (i == 0 ? -1 : 1) * 2.4,
                Life = 1.1,
                Kind = fruit.Kind
            });
        }

        SpawnSparks(fruit.X, fruit.Y, 6, 10);
    }

    private void SpawnSparks(double x, double y, int count, int speed)
    {
        for (int i = 0; i < count; i++)
        {
            _sparks.Add(new Spark
            {
                X = x,
                Y = y,
                VX = (_random.NextDouble() - 0.5) * speed * 14,
                VY = (_random.NextDouble() - 0.9) * speed * 10,
                Life = 0.5 + _random.NextDouble() * 0.25,
                Kind = _random.Next(0, 4)
            });
        }

        if (_sparks.Count > 160)
        {
            _sparks.RemoveRange(0, _sparks.Count - 160);
        }
    }

    private void MissFruit()
    {
        Lives = Math.Max(0, Lives - 1);
        if (Lives <= 0)
        {
            Status = GameStatus.Over;
            UpdateBestScore();
        }
    }

    private void UpdateEffect(double dt)
    {
        for (int i = _halves.Count - 1; i >= 0; i--)
        {
            FruitHalf half = _halves[i];
            half.Life -= dt;
            if (half.Life <= 0)
            {
                _halves.RemoveAt(i);
                continue;
            }

            half.VY += Gravity * dt;
            half.X += half.VX * dt;
            half.Y += half.VY * dt;
            half.Angle += half.Spin * dt;
        }

        for (int i = _sparks.Count - 1; i >= 0; i--)
        {
            Spark spark = _sparks[i];
            spark.Life -= dt;
            if (spark.Life <= 0)
            {
                _sparks.RemoveAt(i);
                continue;
            }

            spark.VY += Gravity * 0.6 * dt;
            spark.X += spark.VX * dt;
            spark.Y += spark.VY * dt;
        }
    }

    private void UpdateBestScore()
    {
        if (Score > BestScore)
        {
            BestScore = Score;
        }
    }

    private static double DistanceToSegment(double px, double py, double ax, double ay, double bx, double by)
    {
        double dx = bx - ax;
        double dy = by - ay;
        double lengthSquared = dx * dx + dy * dy;

        if (lengthSquared < 0.0001)
        {
            return Math.Sqrt((px - ax) * (px - ax) + (py - ay) * (py - ay));
        }

        double t = ((px - ax) * dx + (py - ay) * dy) / lengthSquared;
        t = Math.Clamp(t, 0, 1);
        double closestX = ax + t * dx;
        double closestY = ay + t * dy;
        return Math.Sqrt((px - closestX) * (px - closestX) + (py - closestY) * (py - closestY));
    }
}
