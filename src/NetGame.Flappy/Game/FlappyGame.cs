namespace NetGame.Flappy.Game;

/// <summary>
/// 像素鸟的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 小鸟只受重力与扇翅冲量影响，管道从右侧匀速推进、随机开缝；
/// 穿过一对管道得一分，撞管道或落地即结束；速度随分数缓慢提升。
/// </summary>
public sealed class FlappyGame
{
    public const double ViewWidth = 288;
    public const double ViewHeight = 512;
    public const double GroundHeight = 56;
    public const double BirdX = 78;
    public const double BirdWidth = 24;
    public const double BirdHeight = 18;
    public const double PipeWidth = 54;
    public const double GapHeight = 138;
    public const double StepSeconds = 1.0 / 60.0;

    private const double Gravity = 1120;
    private const double FlapSpeed = 340;
    private const double BasePipeSpeed = 132;
    private const double SpawnInterval = 1.55;
    private const double GapMargin = 60;

    private readonly Random _random;
    private readonly List<Pipe> _pipes = new List<Pipe>();

    private double _birdY = ViewHeight * 0.42;
    private double _birdVY;
    private double _spawnTimer;
    private double _time;

    public FlappyGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public double BirdY => _birdY;
    public double BirdVY => _birdVY;
    public IReadOnlyList<Pipe> Pipes => _pipes;
    public double GroundY => ViewHeight - GroundHeight;

    public double PipeSpeed => BasePipeSpeed + Math.Min(70, Score * 2.5);

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    /// <summary>回到准备状态：小鸟悬停，等待第一次扇翅。</summary>
    public void Start()
    {
        _pipes.Clear();
        Score = 0;
        _birdY = ViewHeight * 0.42;
        _birdVY = 0;
        _spawnTimer = 0.9;
        _time = 0;
        Status = GameStatus.Ready;
    }

    /// <summary>扇翅：准备状态下开始游戏。</summary>
    public void Flap()
    {
        if (Status == GameStatus.Ready)
        {
            Status = GameStatus.Running;
        }

        if (Status != GameStatus.Running)
        {
            return;
        }

        _birdVY = -FlapSpeed;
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

        _time += dt;

        if (Status == GameStatus.Ready)
        {
            _birdY = ViewHeight * 0.42 + Math.Sin(_time * 3) * 6;
            return;
        }

        if (Status != GameStatus.Running)
        {
            return;
        }

        _birdVY = Math.Min(_birdVY + Gravity * dt, 900);
        _birdY += _birdVY * dt;

        if (_birdY - BirdHeight / 2 < 0)
        {
            _birdY = BirdHeight / 2;
            _birdVY = 0;
        }

        _spawnTimer -= dt;
        if (_spawnTimer <= 0)
        {
            SpawnPipe();
            _spawnTimer = SpawnInterval;
        }

        for (int i = _pipes.Count - 1; i >= 0; i--)
        {
            Pipe pipe = _pipes[i];
            pipe.X -= PipeSpeed * dt;

            if (!pipe.Scored && pipe.X + PipeWidth < BirdX - BirdWidth / 2)
            {
                pipe.Scored = true;
                Score++;
                UpdateBestScore();
            }

            if (pipe.X + PipeWidth < -10)
            {
                _pipes.RemoveAt(i);
                continue;
            }

            if (HitsPipe(pipe))
            {
                Die();
                return;
            }
        }

        if (_birdY + BirdHeight / 2 >= GroundY)
        {
            _birdY = GroundY - BirdHeight / 2;
            Die();
        }
    }

    private void SpawnPipe()
    {
        double minY = GapMargin + GapHeight / 2;
        double maxY = GroundY - GapMargin - GapHeight / 2;
        _pipes.Add(new Pipe
        {
            X = ViewWidth + 20,
            GapY = minY + _random.NextDouble() * (maxY - minY)
        });
    }

    private bool HitsPipe(Pipe pipe)
    {
        double birdLeft = BirdX - BirdWidth / 2 + 3;
        double birdRight = BirdX + BirdWidth / 2 - 3;
        double birdTop = _birdY - BirdHeight / 2 + 2;
        double birdBottom = _birdY + BirdHeight / 2 - 2;

        if (birdRight < pipe.X || birdLeft > pipe.X + PipeWidth)
        {
            return false;
        }

        double gapTop = pipe.GapY - GapHeight / 2;
        double gapBottom = pipe.GapY + GapHeight / 2;

        return birdTop < gapTop || birdBottom > gapBottom;
    }

    private void Die()
    {
        Status = GameStatus.Over;
        UpdateBestScore();
    }

    private void UpdateBestScore()
    {
        if (Score > BestScore)
        {
            BestScore = Score;
        }
    }
}
