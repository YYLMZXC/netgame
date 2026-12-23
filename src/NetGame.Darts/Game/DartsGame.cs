namespace NetGame.Darts.Game;

/// <summary>一局飞镖的状态。</summary>
public enum DartsStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>一镖的落点与判定结果。</summary>
public sealed class DartRecord
{
    public DartRecord(double x, double y, int sector, int multiplier, int score, string label)
    {
        X = x;
        Y = y;
        Sector = sector;
        Multiplier = multiplier;
        Score = score;
        Label = label;
    }

    /// <summary>相对靶心的横向落点，向右为正。</summary>
    public double X { get; }

    /// <summary>相对靶心的纵向落点，向上为正。</summary>
    public double Y { get; }

    /// <summary>命中的分区数字，红心与脱靶为 0。</summary>
    public int Sector { get; }

    /// <summary>倍率：1 单倍、2 双倍、3 三倍；红心为一倍、脱靶为零。</summary>
    public int Multiplier { get; }

    public int Score { get; }

    public string Label { get; }
}

/// <summary>
/// 霓虹飞镖规则引擎：靶面分区、双倍/三倍环、红心与脱靶判定，力量的摆动与落点抖动，
/// 每轮三镖、共八轮，总分与最佳成绩都放在这里。不引用任何浏览器 API，可脱离 WASM 做断言。
/// </summary>
public sealed class DartsGame
{
    public const int DartsPerRound = 3;
    public const int TotalRounds = 8;

    /// <summary>靶面外圈半径（虚拟单位）。</summary>
    public const double BoardRadius = 170;

    public const double BullRadius = 12.5;
    public const double OuterBullRadius = 32;
    public const double TrebleInner = 94;
    public const double TrebleOuter = 112;
    public const double DoubleInner = 152;
    public const double DoubleOuter = 170;

    /// <summary>力量最稳的位置，越偏离这里抖动越大。</summary>
    public const double SweetPower = 0.55;

    /// <summary>从正上方开始顺时针排列的二十个分区。</summary>
    private static readonly int[] Sectors =
    {
        20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5
    };

    private readonly Random _random;
    private readonly List<DartRecord> _roundDarts = new();
    private readonly List<DartRecord> _lastRound = new();

    private double _powerDirection = 1;

    public DartsGame()
        : this(Environment.TickCount)
    {
    }

    public DartsGame(int seed)
    {
        _random = new Random(seed);
    }

    public DartsStatus Status { get; private set; } = DartsStatus.Ready;

    public int Round { get; private set; } = 1;

    public int Total { get; private set; }

    public int Best { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>当前轮已投出的镖。</summary>
    public IReadOnlyList<DartRecord> RoundDarts => _roundDarts;

    /// <summary>上一轮三镖，用于结算面板回看。</summary>
    public IReadOnlyList<DartRecord> LastRound => _lastRound;

    public int LastRoundScore { get; private set; }

    public double AimX { get; private set; }

    public double AimY { get; private set; }

    /// <summary>0~1 之间来回摆动的力量，接近 0.55 时最准。</summary>
    public double Power { get; private set; } = 0.2;

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        Status = DartsStatus.Playing;
        Round = 1;
        Total = 0;
        IsNewBest = false;
        _roundDarts.Clear();
        _lastRound.Clear();
        LastRoundScore = 0;
        Power = 0.2;
        _powerDirection = 1;
        AimX = 0;
        AimY = 0;
    }

    /// <summary>瞄准点会被夹在靶面外一圈，避免瞄到画布外。</summary>
    public void SetAim(double x, double y)
    {
        const double limit = BoardRadius + 40;
        AimX = Math.Clamp(x, -limit, limit);
        AimY = Math.Clamp(y, -limit, limit);
    }

    /// <summary>力量来回摆动，碰两端反向。</summary>
    public void Update(double dt)
    {
        if (Status != DartsStatus.Playing || dt <= 0)
        {
            return;
        }

        Power += _powerDirection * 1.15 * dt;
        if (Power >= 1)
        {
            Power = 2 - Power;
            _powerDirection = -1;
        }
        else if (Power <= 0)
        {
            Power = -Power;
            _powerDirection = 1;
        }

        Power = Math.Clamp(Power, 0, 1);
    }

    /// <summary>投出一镖，返回落点记录；不在对局中则返回 null。</summary>
    public DartRecord? Throw()
    {
        if (Status != DartsStatus.Playing)
        {
            return null;
        }

        // 力量越接近甜点越准；最差时抖动接近一个分区宽
        double spread = 9 + 88 * Math.Abs(Power - SweetPower);
        double angle = _random.NextDouble() * Math.PI * 2;
        double magnitude = Math.Sqrt(_random.NextDouble()) * spread;

        double x = AimX + Math.Cos(angle) * magnitude;
        double y = AimY + Math.Sin(angle) * magnitude;

        DartRecord record = Judge(x, y);
        _roundDarts.Add(record);
        Total += record.Score;

        if (_roundDarts.Count >= DartsPerRound)
        {
            _lastRound.Clear();
            _lastRound.AddRange(_roundDarts);
            LastRoundScore = 0;
            foreach (DartRecord dart in _lastRound)
            {
                LastRoundScore += dart.Score;
            }

            if (Round >= TotalRounds)
            {
                Status = DartsStatus.Over;
                if (Total > Best)
                {
                    Best = Total;
                    IsNewBest = true;
                }
            }
            else
            {
                Round++;
                _roundDarts.Clear();
            }
        }

        return record;
    }

    /// <summary>按落点判定得分：红心 50 / 外红心 25，三倍环 ×3、双倍环 ×2，靶外 0 分。</summary>
    public static DartRecord Judge(double x, double y)
    {
        double radius = Math.Sqrt(x * x + y * y);
        if (radius > DoubleOuter)
        {
            return new DartRecord(x, y, 0, 0, 0, "脱靶");
        }

        if (radius <= BullRadius)
        {
            return new DartRecord(x, y, 0, 1, 50, "红心 50");
        }

        if (radius <= OuterBullRadius)
        {
            return new DartRecord(x, y, 0, 1, 25, "外红心 25");
        }

        double degrees = Math.Atan2(x, y) * 180 / Math.PI;
        if (degrees < 0)
        {
            degrees += 360;
        }

        int index = (int)((degrees + 9) / 18) % 20;
        int sector = Sectors[index];

        int multiplier = 1;
        if (radius >= TrebleInner && radius <= TrebleOuter)
        {
            multiplier = 3;
        }
        else if (radius >= DoubleInner && radius <= DoubleOuter)
        {
            multiplier = 2;
        }

        int score = sector * multiplier;
        string label = multiplier switch
        {
            3 => $"三倍 {sector}",
            2 => $"双倍 {sector}",
            _ => $"分区 {sector}"
        };

        return new DartRecord(x, y, sector, multiplier, score, label);
    }
}
