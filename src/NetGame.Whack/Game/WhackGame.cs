namespace NetGame.Whack.Game;

/// <summary>
/// 霓虹打地鼠的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 3×3 个洞，地鼠、金地鼠与炸弹随机冒出并限时缩回；
/// 敲中地鼠得分并累积连击，敲到炸弹扣分且断连击，敲空只断连击。
/// </summary>
public sealed class WhackGame
{
    public const int HoleCount = 9;
    public const int GridSize = 3;
    public const double RoundSeconds = 45;
    public const int ComboCap = 10;

    private const double FirstSpawnInterval = 0.78;
    private const double MinSpawnInterval = 0.36;
    private const double MoleLife = 1.35;
    private const double GoldLife = 1.0;
    private const double BombLife = 1.45;

    private readonly Hole[] _holes = new Hole[HoleCount];
    private readonly Random _random;

    private double _spawnTimer;

    public WhackGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        for (int i = 0; i < _holes.Length; i++)
        {
            _holes[i] = new Hole();
        }
    }

    public WhackStatus Status { get; private set; } = WhackStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public int Combo { get; private set; }
    public int MaxCombo { get; private set; }
    public int Hits { get; private set; }
    public int Misses { get; private set; }
    public int Bombs { get; private set; }
    public double TimeLeft { get; private set; }
    public double Elapsed { get; private set; }
    public bool IsNewRecord { get; private set; }
    public IReadOnlyList<Hole> Holes => _holes;

    /// <summary>最近一次敲击的洞与得分，供界面做飘分提示。</summary>
    public int LastIndex { get; private set; } = -1;
    public int LastPoints { get; private set; }
    public WhackResult LastResult { get; private set; }
    public int WhackCount { get; private set; }

    /// <summary>当前出洞间隔，随回合推进从 0.78 秒压到 0.36 秒。</summary>
    public double SpawnInterval
    {
        get
        {
            double t = Math.Clamp(Elapsed / RoundSeconds, 0, 1);
            return FirstSpawnInterval + (MinSpawnInterval - FirstSpawnInterval) * t;
        }
    }

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public void Start()
    {
        foreach (Hole hole in _holes)
        {
            hole.Reset();
        }

        Score = 0;
        Combo = 0;
        MaxCombo = 0;
        Hits = 0;
        Misses = 0;
        Bombs = 0;
        Elapsed = 0;
        TimeLeft = RoundSeconds;
        IsNewRecord = false;
        LastIndex = -1;
        LastPoints = 0;
        LastResult = WhackResult.None;
        WhackCount = 0;
        _spawnTimer = 0.2;
        Status = WhackStatus.Running;
    }

    public void Restart()
    {
        Start();
    }

    /// <summary>测试与调试用：直接在某个洞里放一个目标。</summary>
    public void PlaceHole(int index, HoleKind kind, double lifetime)
    {
        if (index < 0 || index >= _holes.Length)
        {
            return;
        }

        Hole hole = _holes[index];
        hole.Kind = kind;
        hole.Lifetime = lifetime <= 0 ? 0.5 : lifetime;
        hole.Timer = hole.Lifetime;
        hole.Cooldown = 0;
        hole.Rise = 0;
    }

    /// <summary>敲击某个洞；空敲只断连击，炸弹扣分。</summary>
    public WhackResult Whack(int index)
    {
        if (Status != WhackStatus.Running || index < 0 || index >= _holes.Length)
        {
            return WhackResult.None;
        }

        Hole hole = _holes[index];
        hole.Flash = 1;
        LastIndex = index;
        WhackCount++;

        if (hole.Kind == HoleKind.Empty)
        {
            Combo = 0;
            Misses++;
            LastPoints = 0;
            LastResult = WhackResult.Miss;
            return WhackResult.Miss;
        }

        HoleKind kind = hole.Kind;
        hole.Kind = HoleKind.Empty;
        hole.Timer = 0;
        hole.Rise = 0;
        hole.Cooldown = 0.18;

        if (kind == HoleKind.Bomb)
        {
            int before = Score;
            Score = Math.Max(0, Score - 25);
            Combo = 0;
            Bombs++;
            LastPoints = Score - before;
            LastResult = WhackResult.Bomb;
            return WhackResult.Bomb;
        }

        int points = kind == HoleKind.Gold ? 30 + 5 * Combo : 10 + 2 * Combo;
        Score += points;
        Hits++;
        Combo = Math.Min(ComboCap, Combo + 1);
        if (Combo > MaxCombo)
        {
            MaxCombo = Combo;
        }

        LastPoints = points;
        LastResult = kind == HoleKind.Gold ? WhackResult.Gold : WhackResult.Hit;
        return kind == HoleKind.Gold ? WhackResult.Gold : WhackResult.Hit;
    }

    public void Update(double dt)
    {
        if (Status != WhackStatus.Running || dt <= 0)
        {
            return;
        }

        Elapsed += dt;
        TimeLeft -= dt;

        for (int i = 0; i < _holes.Length; i++)
        {
            Hole hole = _holes[i];

            if (hole.Flash > 0)
            {
                hole.Flash = Math.Max(0, hole.Flash - dt * 3.4);
            }

            if (hole.Cooldown > 0)
            {
                hole.Cooldown = Math.Max(0, hole.Cooldown - dt);
            }

            if (hole.Kind == HoleKind.Empty)
            {
                continue;
            }

            hole.Rise = Math.Min(1, hole.Rise + dt * 9);
            hole.Timer -= dt;

            if (hole.Timer <= 0)
            {
                hole.Kind = HoleKind.Empty;
                hole.Timer = 0;
                hole.Rise = 0;
                hole.Cooldown = 0.22;
            }
        }

        if (TimeLeft <= 0)
        {
            TimeLeft = 0;
            Finish();
            return;
        }

        _spawnTimer -= dt;
        if (_spawnTimer <= 0)
        {
            Spawn();
            _spawnTimer = SpawnInterval;
        }
    }

    private void Finish()
    {
        foreach (Hole hole in _holes)
        {
            hole.Kind = HoleKind.Empty;
            hole.Timer = 0;
            hole.Rise = 0;
        }

        IsNewRecord = Score > 0 && Score > BestScore;
        if (IsNewRecord)
        {
            BestScore = Score;
        }

        Status = WhackStatus.Over;
    }

    private void Spawn()
    {
        Span<int> candidates = stackalloc int[HoleCount];
        int count = 0;

        for (int i = 0; i < _holes.Length; i++)
        {
            if (_holes[i].Kind == HoleKind.Empty && _holes[i].Cooldown <= 0)
            {
                candidates[count++] = i;
            }
        }

        if (count == 0)
        {
            return;
        }

        int index = candidates[_random.Next(count)];
        Hole hole = _holes[index];
        int roll = _random.Next(100);

        if (roll < 18)
        {
            hole.Kind = HoleKind.Bomb;
            hole.Lifetime = BombLife;
        }
        else if (roll < 32)
        {
            hole.Kind = HoleKind.Gold;
            hole.Lifetime = GoldLife;
        }
        else
        {
            hole.Kind = HoleKind.Mole;
            hole.Lifetime = MoleLife - (MoleLife - 0.9) * Math.Clamp(Elapsed / RoundSeconds, 0, 1);
        }

        hole.Timer = hole.Lifetime;
        hole.Rise = 0;
    }
}
