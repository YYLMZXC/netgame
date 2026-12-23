namespace NetGame.Basketball.Game;

public enum BasketballStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>霓虹投篮规则引擎快照。</summary>
public readonly record struct BallSnapshot(double X, double Y, bool Active, bool Made);

/// <summary>
/// 霓虹投篮规则引擎：按住充能，松手按当前力度以固定角度抛出篮球。
/// 充能力度条在引擎内振荡；抛物线、重力、篮筐判定全部由纯 C# 计算。20 次出手，进球越多分越高。
/// </summary>
public sealed class BasketballGame
{
    public const double FieldWidth = 360;
    public const double FieldHeight = 640;
    public const double BallRadius = 11;
    public const double BallStartX = 70;
    public const double BallStartY = 540;
    public const double GroundY = FieldHeight - 26;

    public const double RimX = 260;
    public const double RimY = 400;
    public const double RimHalfWidth = 24;
    public const double RimToleranceY = 20;

    public const double LaunchAngleDeg = 56;
    public const double Velocity0 = 680; // px/s at full power
    public const double Gravity = 550;

    public const double ChargePeriodMs = 1200;
    public const int MaxShots = 20;

    private static readonly double CosA = Math.Cos(LaunchAngleDeg * Math.PI / 180);
    private static readonly double SinA = Math.Sin(LaunchAngleDeg * Math.PI / 180);

    private double _lastTimestamp = -1;
    private double _chargeStartMs;
    private bool _charging;
    private double _lastPower;

    private double _ballX;
    private double _ballY;
    private double _ballVx;
    private double _ballVy;
    private bool _ballActive;

    public BasketballStatus Status { get; private set; } = BasketballStatus.Ready;

    public int Score { get; private set; }

    public int ShotsRemaining { get; private set; } = MaxShots;

    public bool LastMade { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public double Power => _lastPower;

    public bool IsCharging => _charging;

    public BallSnapshot Ball => new(_ballX, _ballY, _ballActive, false);

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    public void Start()
    {
        Status = BasketballStatus.Playing;
        Score = 0;
        ShotsRemaining = MaxShots;
        LastMade = false;
        IsNewBest = false;
        _charging = false;
        _ballActive = false;
        _lastPower = 0;
        _lastTimestamp = -1;
        ResetBall();
    }

    public void BeginCharge()
    {
        if (Status != BasketballStatus.Playing || _ballActive || ShotsRemaining <= 0)
        {
            return;
        }

        _charging = true;
        _chargeStartMs = -1;
    }

    public void Shoot()
    {
        if (Status != BasketballStatus.Playing || !_charging || _ballActive || ShotsRemaining <= 0)
        {
            _charging = false;
            return;
        }

        _charging = false;
        double power = _lastPower;
        _ballX = BallStartX;
        _ballY = BallStartY;
        _ballVx = power * Velocity0 * CosA;
        _ballVy = -power * Velocity0 * SinA;
        _ballActive = true;
        LastMade = false;
        ShotsRemaining--;
    }

    public void Update(double timestampMs)
    {
        if (Status == BasketballStatus.Ready)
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

        if (_charging)
        {
            if (_chargeStartMs < 0)
            {
                _chargeStartMs = timestampMs;
            }

            double elapsed = timestampMs - _chargeStartMs;
            _lastPower = 0.5 - 0.5 * Math.Cos(2 * Math.PI * elapsed / ChargePeriodMs);
        }

        if (_ballActive)
        {
            _ballVy += Gravity * dts;
            _ballX += _ballVx * dts;
            _ballY += _ballVy * dts;

            // 进球判定：球下落时穿过篮筐窗口
            if (_ballVy > 0
                && _ballX >= RimX - RimHalfWidth
                && _ballX <= RimX + RimHalfWidth
                && _ballY >= RimY - RimToleranceY
                && _ballY <= RimY + RimToleranceY)
            {
                Score++;
                LastMade = true;
                _ballActive = false;
                UpdateBest();
                CheckOver();
                return;
            }

            // 落地或飞出边界 → 未进
            if (_ballY > GroundY || _ballX > FieldWidth + 30 || _ballX < -30)
            {
                _ballActive = false;
                LastMade = false;
                CheckOver();
            }
        }
    }

    private void CheckOver()
    {
        if (ShotsRemaining <= 0 && !_ballActive)
        {
            Status = BasketballStatus.Over;
            UpdateBest();
        }
    }

    private void UpdateBest()
    {
        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }
    }

    private void ResetBall()
    {
        _ballX = BallStartX;
        _ballY = BallStartY;
        _ballVx = 0;
        _ballVy = 0;
        _ballActive = false;
    }
}
