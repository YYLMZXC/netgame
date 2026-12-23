namespace NetGame.JumpJump.Game;

/// <summary>霓虹跳一跳：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class JumpJumpGame
{
    public enum JjStatus { Ready, Playing, Over }

    public const double MaxJump = 300;     // 满蓄力跳跃距离（像素）
    public const double ChargeRate = 1.2;  // 每秒蓄力
    public const double MinGap = 110;
    public const double MaxGap = 270;
    public const double FirstX = 80;
    public const double PlatformWidth = 64;

    private readonly Random _rng;

    public JjStatus Status { get; private set; } = JjStatus.Ready;
    public double CurrentX { get; private set; } = FirstX;
    public double NextX { get; private set; }
    public double Charge { get; private set; }
    public bool Charging { get; private set; }
    public int Score { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }

    // 用于渲染：最近的落点（当前 + 下一个 + 前一个），摄像机跟随。
    public double CameraX => Math.Max(0, CurrentX - 140);
    public double LastJumpDistance { get; private set; }
    public bool LastLanded { get; private set; }

    public JumpJumpGame() : this(Environment.TickCount)
    {
    }

    public JumpJumpGame(int seed)
    {
        _rng = new Random(seed);
        NextX = FirstX + NextGap();
    }

    public void Start()
    {
        Status = JjStatus.Playing;
        CurrentX = FirstX;
        NextX = FirstX + NextGap();
        Charge = 0;
        Charging = false;
        Score = 0;
        IsNewBest = false;
        LastJumpDistance = 0;
        LastLanded = true;
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Update(double dt)
    {
        if (Status != JjStatus.Playing || !Charging || dt <= 0)
        {
            return;
        }

        Charge = Math.Min(1.0, Charge + ChargeRate * dt);
    }

    public void BeginCharge()
    {
        if (Status != JjStatus.Playing || Charging)
        {
            return;
        }

        Charging = true;
        Charge = 0;
    }

    /// <summary>松开跳跃：用当前蓄力值结算。</summary>
    public void Release()
    {
        ReleasePower(Charge);
    }

    /// <summary>用指定蓄力值（0..1）跳跃并结算，便于测试。</summary>
    public bool ReleasePower(double power)
    {
        if (Status != JjStatus.Playing)
        {
            return false;
        }

        double p = Math.Clamp(power, 0, 1);
        double distance = p * MaxJump;
        double landing = CurrentX + distance;
        LastJumpDistance = distance;
        Charging = false;
        Charge = 0;

        bool landed = Math.Abs(landing - NextX) <= PlatformWidth / 2;
        LastLanded = landed;

        if (landed)
        {
            CurrentX = NextX;
            Score++;
            NextX = CurrentX + NextGap();
            if (Score > Best)
            {
                Best = Score;
                IsNewBest = true;
            }
            return true;
        }

        // 没跳中：掉落，游戏结束
        Status = JjStatus.Over;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
        return false;
    }

    private double NextGap()
    {
        return MinGap + _rng.NextDouble() * (MaxGap - MinGap);
    }
}
