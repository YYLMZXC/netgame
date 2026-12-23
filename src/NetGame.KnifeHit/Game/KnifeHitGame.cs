namespace NetGame.KnifeHit.Game;

/// <summary>见缝插针的状态。</summary>
public enum KnifeHitStatus
{
    Ready,
    Playing,
    LevelComplete,
    GameOver
}

/// <summary>
/// 霓虹见缝插针规则引擎：中心有一个旋转的圆盘，玩家不断把刀掷向圆盘，
/// 刀会钉在圆盘当前位置。若新刀撞到已经钉住的刀，游戏结束。
/// 每关掷完指定数量即过关，下一关圆盘转速加快。物理推进与碰撞判定全部在纯 C# 里完成。
/// </summary>
public sealed class KnifeHitGame
{
    // 几何与手感常量（逻辑单位，渲染层自行缩放）
    public const double WheelRadius = 70.0;
    public const double KnifeLength = 46.0;
    public const double ThrowSpeed = 820.0;        // 单位 / 秒
    public const double FlyStartDistance = 220.0;  // 刀尖初始距圆心距离
    public const double CollisionThreshold = 0.15; // 弧度，约 8.6°

    public const int BaseKnivesPerLevel = 8;

    private readonly Random _random;
    private readonly List<double> _stuckAngles = new();

    private double _lastMs = -1;
    private double _flyingDistance = -1; // <0 表示无飞行中的刀

    public KnifeHitGame()
        : this(Environment.TickCount)
    {
    }

    public KnifeHitGame(int seed)
    {
        _random = new Random(seed);
    }

    public KnifeHitStatus Status { get; private set; } = KnifeHitStatus.Ready;

    public int Level { get; private set; } = 1;

    /// <summary>本关还需掷出的刀数。</summary>
    public int Remaining { get; private set; }

    /// <summary>本关已钉住的刀数。</summary>
    public int StuckThisLevel { get; private set; }

    /// <summary>累计钉住的刀数（得分）。</summary>
    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>圆盘当前世界角度（弧度）。</summary>
    public double WheelAngle { get; private set; }

    /// <summary>圆盘角速度（弧度 / 秒），带方向。</summary>
    public double WheelSpeed { get; private set; } = 1.0;

    /// <summary>已钉住的刀在圆盘局部坐标系中的角度（弧度，0~2π）。</summary>
    public IReadOnlyList<double> StuckAngles => _stuckAngles;

    /// <summary>飞行中刀尖距圆心的距离，无飞行时为 -1。</summary>
    public double FlyingDistance => _flyingDistance;

    public bool IsFlying => _flyingDistance >= 0;

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    public void Start()
    {
        Level = 1;
        Score = 0;
        IsNewBest = false;
        BeginLevel();
        Status = KnifeHitStatus.Playing;
        _lastMs = -1;
    }

    private int KnivesForLevel(int level) => BaseKnivesPerLevel + Math.Min(level - 1, 5);

    private void BeginLevel()
    {
        _stuckAngles.Clear();
        _flyingDistance = -1;
        Remaining = KnivesForLevel(Level);
        StuckThisLevel = 0;
        WheelAngle = 0;
        // 转速随关卡提升，方向随关卡交替
        double speed = 1.0 + 0.32 * (Level - 1);
        WheelSpeed = Level % 2 == 0 ? -speed : speed;
        // 少量随机初始角度，避免每关完全一样
        WheelAngle = _random.NextDouble() * Math.PI * 2;
    }

    public void NextLevel()
    {
        if (Status != KnifeHitStatus.LevelComplete)
        {
            return;
        }

        Level++;
        BeginLevel();
        Status = KnifeHitStatus.Playing;
        _lastMs = -1;
    }

    /// <summary>掷出一把刀（若当前没有飞行中的刀且还有剩余）。</summary>
    public bool Throw()
    {
        if (Status != KnifeHitStatus.Playing || IsFlying || Remaining <= 0)
        {
            return false;
        }

        _flyingDistance = FlyStartDistance;
        return true;
    }

    /// <summary>每帧推进，timestampMs 来自 requestAnimationFrame。</summary>
    public void Update(double timestampMs)
    {
        if (Status != KnifeHitStatus.Playing)
        {
            _lastMs = timestampMs;
            return;
        }

        if (_lastMs < 0)
        {
            _lastMs = timestampMs;
            return;
        }

        double dt = (timestampMs - _lastMs) / 1000.0;
        _lastMs = timestampMs;
        if (dt <= 0)
        {
            return;
        }

        // 防止切到后台后 dt 过大导致穿透
        if (dt > 0.05)
        {
            dt = 0.05;
        }

        WheelAngle = NormalizeAngle(WheelAngle + WheelSpeed * dt);

        if (IsFlying)
        {
            _flyingDistance -= ThrowSpeed * dt;
            if (_flyingDistance <= WheelRadius)
            {
                StickKnife();
            }
        }
    }

    private void StickKnife()
    {
        // 刀从正下方掷向圆心，接触点世界角度为 -π/2（即 3π/2）
        const double contactWorld = -Math.PI / 2.0;
        double local = NormalizeAngle(contactWorld - WheelAngle);

        _flyingDistance = -1;

        // 碰撞判定：与任意已钉住的刀角度差小于阈值即相撞
        foreach (double stuck in _stuckAngles)
        {
            if (AngularDistance(stuck, local) < CollisionThreshold)
            {
                Status = KnifeHitStatus.GameOver;
                if (Score > BestScore)
                {
                    BestScore = Score;
                    IsNewBest = true;
                }

                return;
            }
        }

        _stuckAngles.Add(local);
        Remaining--;
        StuckThisLevel++;
        Score++;

        if (Remaining == 0)
        {
            Status = KnifeHitStatus.LevelComplete;
            if (Score > BestScore)
            {
                BestScore = Score;
                IsNewBest = true;
            }
        }
    }

    private static double NormalizeAngle(double a)
    {
        a = a % (Math.PI * 2.0);
        if (a < 0)
        {
            a += Math.PI * 2.0;
        }

        return a;
    }

    private static double AngularDistance(double a, double b)
    {
        double d = Math.Abs(a - b);
        if (d > Math.PI)
        {
            d = Math.PI * 2.0 - d;
        }

        return d;
    }
}
