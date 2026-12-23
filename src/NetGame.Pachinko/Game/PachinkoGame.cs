namespace NetGame.Pachinko.Game;

/// <summary>一局弹珠台的状态。</summary>
public enum PachinkoStatus
{
    Ready,
    Aiming,
    Running,
    Over
}

/// <summary>一根钉子。</summary>
public sealed class Peg
{
    public double X { get; set; }
    public double Y { get; set; }
    public double R { get; set; } = 6;
    public bool Big { get; set; }
}

/// <summary>底部的一个得分槽。</summary>
public sealed class Slot
{
    public double X { get; set; }
    public double W { get; set; }
    public int Score { get; set; }
}

/// <summary>
/// 霓虹弹珠台规则引擎：控制发射器左右移动，空格发射；弹珠受重力下落，撞钉子反弹并带随机偏转，
/// 落入底部五个槽位得分。十颗弹珠一局，命中钉子 +1 分，最高分保存在浏览器。
/// 全部逻辑在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class PachinkoGame
{
    public const double Width = 420;
    public const double Height = 560;
    public const double BallRadius = 5.5;
    public const int BallsPerGame = 10;

    private const double Gravity = 950;
    private const double MaxSpeed = 560;
    private const double WallRestitution = 0.82;
    private const double PegRestitution = 0.74;
    private const double LauncherMin = 46;
    private const double LauncherMax = Width - 46;

    private readonly List<Peg> _pegs = new();
    private readonly List<Slot> _slots = new();
    private readonly Random _random;

    private double _launcherX = Width / 2;
    private double _ballX;
    private double _ballY;
    private double _ballVX;
    private double _ballVY;
    private double _ballTime;
    private double _flashTimer;

    public PachinkoGame()
        : this(Environment.TickCount)
    {
    }

    public PachinkoGame(int seed)
    {
        _random = new Random(seed);
        BuildBoard();
    }

    public PachinkoStatus Status { get; private set; } = PachinkoStatus.Ready;

    public int BallsLeft { get; private set; } = BallsPerGame;

    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public int PegHits { get; private set; }

    public bool BallActive { get; private set; }

    public double BallX => _ballX;

    public double BallY => _ballY;

    public double BallVX => _ballVX;

    public double BallVY => _ballVY;

    public double LauncherX => _launcherX;

    public int LastSlot { get; private set; } = -1;

    public int LastSlotScore { get; private set; }

    public double FlashAmount => _flashTimer <= 0 ? 0 : Math.Min(1, _flashTimer / 0.4);

    public IReadOnlyList<Peg> Pegs => _pegs;

    public IReadOnlyList<Slot> Slots => _slots;

    public void SetBestScore(int value)
    {
        BestScore = Math.Max(0, value);
    }

    public void Start()
    {
        BallsLeft = BallsPerGame;
        Score = 0;
        PegHits = 0;
        LastSlot = -1;
        LastSlotScore = 0;
        IsNewBest = false;
        BallActive = false;
        _flashTimer = 0;
        _launcherX = Width / 2;
        BuildBoard();
        Status = PachinkoStatus.Aiming;
    }

    /// <summary>发射器左右移动，0 为最左、1 为最右。</summary>
    public void MoveLauncher(double direction)
    {
        if (Status != PachinkoStatus.Aiming)
        {
            return;
        }

        _launcherX = Math.Clamp(_launcherX + direction * 9.0, LauncherMin, LauncherMax);
    }

    /// <summary>把发射器直接移到某个横坐标。</summary>
    public void AimAt(double x)
    {
        if (Status != PachinkoStatus.Aiming)
        {
            return;
        }

        _launcherX = Math.Clamp(x, LauncherMin, LauncherMax);
    }

    public bool Launch()
    {
        if (Status != PachinkoStatus.Aiming || BallsLeft <= 0)
        {
            return false;
        }

        BallActive = true;
        _ballX = _launcherX;
        _ballY = 62;
        _ballVX = (_random.NextDouble() - 0.5) * 26;
        _ballVY = 40;
        _ballTime = 0;
        LastSlot = -1;
        LastSlotScore = 0;
        Status = PachinkoStatus.Running;
        return true;
    }

    public void Update(double deltaSeconds)
    {
        if (deltaSeconds <= 0)
        {
            return;
        }

        if (_flashTimer > 0)
        {
            _flashTimer = Math.Max(0, _flashTimer - deltaSeconds);
        }

        if (Status != PachinkoStatus.Running)
        {
            return;
        }

        int steps = Math.Max(1, (int)Math.Ceiling(deltaSeconds / (1.0 / 120.0)));
        double step = deltaSeconds / steps;
        for (int i = 0; i < steps && BallActive; i++)
        {
            Step(step);
        }
    }

    private void Step(double dt)
    {
        _ballTime += dt;
        _ballVY += Gravity * dt;

        double speed = Math.Sqrt(_ballVX * _ballVX + _ballVY * _ballVY);
        if (speed > MaxSpeed)
        {
            _ballVX *= MaxSpeed / speed;
            _ballVY *= MaxSpeed / speed;
        }

        _ballX += _ballVX * dt;
        _ballY += _ballVY * dt;

        if (_ballX < BallRadius + 4)
        {
            _ballX = BallRadius + 4;
            _ballVX = Math.Abs(_ballVX) * WallRestitution;
        }
        else if (_ballX > Width - BallRadius - 4)
        {
            _ballX = Width - BallRadius - 4;
            _ballVX = -Math.Abs(_ballVX) * WallRestitution;
        }

        foreach (Peg peg in _pegs)
        {
            double dx = _ballX - peg.X;
            double dy = _ballY - peg.Y;
            double min = peg.R + BallRadius;
            double distanceSquared = dx * dx + dy * dy;
            if (distanceSquared >= min * min || distanceSquared <= 0.0001)
            {
                continue;
            }

            double distance = Math.Sqrt(distanceSquared);
            double nx = dx / distance;
            double ny = dy / distance;
            _ballX = peg.X + nx * min;
            _ballY = peg.Y + ny * min;

            double dot = _ballVX * nx + _ballVY * ny;
            _ballVX = (_ballVX - 2 * dot * nx) * PegRestitution;
            _ballVY = (_ballVY - 2 * dot * ny) * PegRestitution;

            // 随机切向偏转让每颗球都有意外走向
            double jitter = (_random.NextDouble() - 0.5) * (peg.Big ? 120 : 56);
            _ballVX += -ny * jitter;
            _ballVY += nx * jitter;

            PegHits++;
            Score += peg.Big ? 3 : 1;
        }

        if (_ballTime > 7 && _ballVY < 60)
        {
            _ballVY = 200;
        }

        if (_ballY > Height - 44)
        {
            ResolveBall();
        }
    }

    private void ResolveBall()
    {
        int index = 0;
        for (int i = 0; i < _slots.Count; i++)
        {
            Slot slot = _slots[i];
            if (_ballX >= slot.X && _ballX <= slot.X + slot.W)
            {
                index = i;
                break;
            }
        }

        Slot landed = _slots[index];
        LastSlot = index;
        LastSlotScore = landed.Score;
        Score += landed.Score;
        _flashTimer = 0.4;
        BallActive = false;
        BallsLeft--;

        if (BallsLeft <= 0)
        {
            BallsLeft = 0;
            Finish();
            return;
        }

        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }

        Status = PachinkoStatus.Aiming;
    }

    private void Finish()
    {
        Status = PachinkoStatus.Over;
        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }
    }

    private void BuildBoard()
    {
        _pegs.Clear();
        _slots.Clear();

        // 六排交错钉子，中间两排加大钉子
        for (int row = 0; row < 6; row++)
        {
            int count = row % 2 == 0 ? 8 : 7;
            double startX = row % 2 == 0 ? 38 : 74;
            for (int col = 0; col < count; col++)
            {
                _pegs.Add(new Peg
                {
                    X = startX + col * 46,
                    Y = 150 + row * 44,
                    R = row is 2 or 3 ? 7 : 6,
                    Big = row is 2 or 3
                });
            }
        }

        int[] scores = { 100, 25, 5, 25, 100 };
        double segment = Width / 5.0;
        for (int i = 0; i < 5; i++)
        {
            _slots.Add(new Slot
            {
                X = i * segment,
                W = segment,
                Score = scores[i]
            });
        }
    }
}
