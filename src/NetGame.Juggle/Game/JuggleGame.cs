namespace NetGame.Juggle.Game;

/// <summary>霓虹颠球：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class JuggleGame
{
    public enum JuStatus { Ready, Playing, Over }

    public const double FieldWidth = 400;
    public const double FieldHeight = 520;
    public const double BallRadius = 16;
    public const double Gravity = 1300;        // px/s^2
    public const double TapImpulse = -640;    // 向上速度
    public const double ScoreLine = 0.55;     // 球低于此高度线的点击才计分
    public const double GroundY = FieldHeight - 24;

    private readonly Random _rng;

    public JuStatus Status { get; private set; } = JuStatus.Ready;
    public double BallX { get; private set; }
    public double BallY { get; private set; }
    public double BallVX { get; private set; }
    public double BallVY { get; private set; }
    public int Score { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }

    public JuggleGame() : this(Environment.TickCount)
    {
    }

    public JuggleGame(int seed)
    {
        _rng = new Random(seed);
    }

    public void Start()
    {
        Status = JuStatus.Playing;
        Score = 0;
        IsNewBest = false;
        BallX = FieldWidth / 2;
        BallY = FieldHeight * 0.3;
        BallVX = (_rng.NextDouble() - 0.5) * 120;
        BallVY = 0;
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Update(double dt)
    {
        if (Status != JuStatus.Playing || dt <= 0)
        {
            return;
        }

        BallVY += Gravity * dt;
        BallX += BallVX * dt;
        BallY += BallVY * dt;

        // 左右墙反弹
        if (BallX < BallRadius)
        {
            BallX = BallRadius;
            BallVX = Math.Abs(BallVX) * 0.9;
        }
        else if (BallX > FieldWidth - BallRadius)
        {
            BallX = FieldWidth - BallRadius;
            BallVX = -Math.Abs(BallVX) * 0.9;
        }

        // 顶到顶也反弹一下，避免飞出
        if (BallY < BallRadius)
        {
            BallY = BallRadius;
            BallVY = Math.Abs(BallVY) * 0.6;
        }

        // 落地 -> 结束
        if (BallY + BallRadius >= GroundY)
        {
            BallY = GroundY - BallRadius;
            GameOver();
        }
    }

    /// <summary>点击颠球；可传场地相对 x 影响水平方向（0..1），不传则不改变水平。</summary>
    public bool Tap(double? relativeX = null)
    {
        if (Status != JuStatus.Playing)
        {
            return false;
        }

        bool scored = BallY >= FieldHeight * ScoreLine;
        if (scored)
        {
            Score++;
            if (Score > Best)
            {
                Best = Score;
                IsNewBest = true;
            }
        }

        BallVY = TapImpulse;
        if (relativeX is double rx)
        {
            double target = Math.Clamp(rx, 0, 1) * FieldWidth;
            BallVX = (target - BallX) * 2.2;
        }
        else
        {
            BallVX *= 0.85;
        }

        return scored;
    }

    private void GameOver()
    {
        Status = JuStatus.Over;
        BallVY = 0;
        BallVX = 0;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }
}
