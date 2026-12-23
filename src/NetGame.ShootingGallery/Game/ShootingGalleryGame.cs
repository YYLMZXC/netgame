namespace NetGame.ShootingGallery.Game;

/// <summary>霓虹打靶场：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class ShootingGalleryGame
{
    public enum SgStatus { Ready, Playing, Over }

    public const double FieldWidth = 400;
    public const double FieldHeight = 520;
    public const double TimeLimit = 30.0; // 秒

    private readonly Random _rng;
    private readonly List<Target> _targets = new();

    private double _spawnTimer;
    private int _nextId = 1;

    public SgStatus Status { get; private set; } = SgStatus.Ready;
    public double TimeLeft { get; private set; } = TimeLimit;
    public int Score { get; private set; }
    public int Shots { get; private set; }
    public int Hits { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }

    public IReadOnlyList<Target> Targets => _targets;

    public int Accuracy => Shots == 0 ? 0 : (int)Math.Round(100.0 * Hits / Shots);

    public ShootingGalleryGame() : this(Environment.TickCount)
    {
    }

    public ShootingGalleryGame(int seed)
    {
        _rng = new Random(seed);
    }

    public void Start()
    {
        Status = SgStatus.Playing;
        TimeLeft = TimeLimit;
        Score = 0;
        Shots = 0;
        Hits = 0;
        IsNewBest = false;
        _targets.Clear();
        _spawnTimer = 0;
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Update(double dt)
    {
        if (Status != SgStatus.Playing || dt <= 0)
        {
            return;
        }

        TimeLeft -= dt;

        // 难度：随分数提高，靶子更小、存活更短、生成更快
        double difficulty = Math.Min(1.0, Score / 200.0);
        double spawnInterval = 0.85 - 0.4 * difficulty;
        double ttl = 1.7 - 0.7 * difficulty;
        int maxTargets = 4 + (int)(difficulty * 3);

        _spawnTimer += dt;
        while (_spawnTimer >= spawnInterval)
        {
            _spawnTimer -= spawnInterval;
            if (_targets.Count < maxTargets)
            {
                Spawn(ttl, difficulty);
            }
        }

        // 老化
        for (int i = _targets.Count - 1; i >= 0; i--)
        {
            _targets[i].Age += dt;
            if (_targets[i].Age >= _targets[i].Ttl)
            {
                _targets.RemoveAt(i);
            }
        }

        if (TimeLeft <= 0)
        {
            TimeLeft = 0;
            GameOver();
        }
    }

    /// <summary>在场地坐标 (x, y) 开火，返回是否命中。</summary>
    public bool Fire(double x, double y)
    {
        if (Status != SgStatus.Playing)
        {
            return false;
        }

        Shots++;

        // 命中半径最小（最精准）的靶子
        Target? hit = null;
        double bestDist = double.MaxValue;
        foreach (Target t in _targets)
        {
            double dx = x - t.X;
            double dy = y - t.Y;
            double d = Math.Sqrt(dx * dx + dy * dy);
            if (d <= t.Radius && d < bestDist)
            {
                bestDist = d;
                hit = t;
            }
        }

        if (hit is null)
        {
            return false;
        }

        _targets.Remove(hit);
        Hits++;
        // 小靶子分数更高
        int pts = Math.Max(5, (int)Math.Round(30 - hit.Radius));
        Score += pts;
        return true;
    }

    private void Spawn(double ttl, double difficulty)
    {
        double radius = 26 - 12 * difficulty + _rng.NextDouble() * 4;
        double x = radius + _rng.NextDouble() * (FieldWidth - 2 * radius);
        double y = radius + 40 + _rng.NextDouble() * (FieldHeight - 2 * radius - 80);
        _targets.Add(new Target(_nextId++, x, y, radius, ttl));
    }

    private void GameOver()
    {
        Status = SgStatus.Over;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }
}

/// <summary>靶子。</summary>
public sealed class Target
{
    public int Id { get; }
    public double X { get; }
    public double Y { get; }
    public double Radius { get; }
    public double Ttl { get; }
    public double Age { get; set; }

    public Target(int id, double x, double y, double radius, double ttl)
    {
        Id = id;
        X = x;
        Y = y;
        Radius = radius;
        Ttl = ttl;
    }
}
