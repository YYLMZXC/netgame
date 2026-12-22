namespace NetGame.Pong.Game;

/// <summary>
/// 霓虹乒乓的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 玩家在左、电脑在右；球撞挡板后按落点偏角反弹并逐次加速；
/// 先到 7 分获胜，最长回合数作为纪录保存。
/// </summary>
public sealed class PongGame
{
    public const double ViewWidth = 480;
    public const double ViewHeight = 300;
    public const double PaddleWidth = 9;
    public const double PaddleHeight = 62;
    public const double BallRadius = 6;
    public const double PaddleInset = 18;
    public const double MaxPaddleSpeed = 620;

    public const int WinScore = 7;

    private const double BaseBallSpeed = 300;
    private const double MaxBallSpeed = 640;
    private const double SpeedUpPerHit = 14;
    private const double AiSpeed = 252;
    private const double ServeDelay = 0.75;
    private const double MaxBounceAngle = 0.95;

    private readonly Random _random;

    private double _serveTimer;
    private int _direction;
    private bool _useTarget;
    private double _targetY;
    private double _aiBias;

    public PongGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        PlayerY = ViewHeight / 2;
        AiY = ViewHeight / 2;
        BallX = ViewWidth / 2;
        BallY = ViewHeight / 2;
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public double PlayerY { get; private set; }
    public double AiY { get; private set; }
    public double BallX { get; private set; }
    public double BallY { get; private set; }
    public double BallVX { get; private set; }
    public double BallVY { get; private set; }
    public int PlayerScore { get; private set; }
    public int AiScore { get; private set; }
    public int Rally { get; private set; }
    public int BestRally { get; private set; }
    public bool PlayerWon { get; private set; }
    public double ServeTimer => _serveTimer;

    public double BallSpeed
    {
        get
        {
            double speed = Math.Sqrt(BallVX * BallVX + BallVY * BallVY);
            return Math.Round(speed);
        }
    }

    public void SetBestRally(int value)
    {
        if (value > BestRally)
        {
            BestRally = value;
        }
    }

    /// <summary>回到准备状态：双方归位，等待开球。</summary>
    public void Start()
    {
        PlayerScore = 0;
        AiScore = 0;
        Rally = 0;
        PlayerWon = false;
        PlayerY = ViewHeight / 2;
        AiY = ViewHeight / 2;
        _direction = 0;
        _useTarget = false;
        _targetY = ViewHeight / 2;
        _serveTimer = 0;
        BallX = ViewWidth / 2;
        BallY = ViewHeight / 2;
        BallVX = 0;
        BallVY = 0;
        Status = GameStatus.Ready;
    }

    /// <summary>开球：准备状态或暂停状态下把球发出去。</summary>
    public void Serve()
    {
        if (Status == GameStatus.Ready || Status == GameStatus.Paused)
        {
            Status = GameStatus.Running;
            LaunchBall(_random.Next(2) == 0 ? -1 : 1);
        }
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

    /// <summary>键盘输入：-1 上、1 下、0 停。</summary>
    public void SetPlayerDirection(int direction)
    {
        _direction = Math.Clamp(direction, -1, 1);
        _useTarget = false;
    }

    /// <summary>鼠标 / 手指拖动：挡板朝该纵坐标移动。</summary>
    public void SetPlayerTarget(double y)
    {
        _targetY = Math.Clamp(y, PaddleHalf, ViewHeight - PaddleHalf);
        _useTarget = true;
    }

    private double PaddleHalf => PaddleHeight / 2;

    public void Update(double dt)
    {
        if (dt <= 0 || Status != GameStatus.Running)
        {
            return;
        }

        MovePlayer(dt);
        MoveAi(dt);

        if (_serveTimer > 0)
        {
            _serveTimer = Math.Max(0, _serveTimer - dt);
            return;
        }

        // 球速最高 640，按 5px 一步拆分，避免高速穿过挡板。
        double travel = Math.Max(Math.Abs(BallVX), Math.Abs(BallVY)) * dt;
        int steps = Math.Max(1, (int)Math.Ceiling(travel / 5));
        double stepSeconds = dt / steps;

        for (int i = 0; i < steps; i++)
        {
            AdvanceBall(stepSeconds);
            if (Status != GameStatus.Running || _serveTimer > 0)
            {
                return;
            }
        }
    }

    private void MovePlayer(double dt)
    {
        if (_useTarget)
        {
            double diff = _targetY - PlayerY;
            double maxMove = MaxPaddleSpeed * dt;
            PlayerY += Math.Clamp(diff, -maxMove, maxMove);
        }
        else if (_direction != 0)
        {
            PlayerY += _direction * MaxPaddleSpeed * dt;
        }

        PlayerY = Math.Clamp(PlayerY, PaddleHalf, ViewHeight - PaddleHalf);
    }

    private void MoveAi(double dt)
    {
        double target = BallY + _aiBias;
        double diff = target - AiY;
        double maxMove = AiSpeed * dt;
        AiY += Math.Clamp(diff, -maxMove, maxMove);
        AiY = Math.Clamp(AiY, PaddleHalf, ViewHeight - PaddleHalf);
    }

    private void AdvanceBall(double dt)
    {
        BallX += BallVX * dt;
        BallY += BallVY * dt;

        if (BallY - BallRadius < 0)
        {
            BallY = BallRadius;
            BallVY = Math.Abs(BallVY);
        }
        else if (BallY + BallRadius > ViewHeight)
        {
            BallY = ViewHeight - BallRadius;
            BallVY = -Math.Abs(BallVY);
        }

        if (BallVX < 0 && HitsPaddle(PaddleInset, PlayerY))
        {
            BallX = PaddleInset + PaddleWidth + BallRadius;
            Bounce(1, PlayerY);
        }
        else if (BallVX > 0 && HitsPaddle(ViewWidth - PaddleInset - PaddleWidth, AiY))
        {
            BallX = ViewWidth - PaddleInset - PaddleWidth - BallRadius;
            Bounce(-1, AiY);
        }

        if (BallX + BallRadius < 0)
        {
            AiScore++;
            AfterPoint(-1);
        }
        else if (BallX - BallRadius > ViewWidth)
        {
            PlayerScore++;
            AfterPoint(1);
        }
    }

    private bool HitsPaddle(double left, double centerY)
    {
        if (BallX + BallRadius < left || BallX - BallRadius > left + PaddleWidth)
        {
            return false;
        }

        return BallY + BallRadius >= centerY - PaddleHalf
               && BallY - BallRadius <= centerY + PaddleHalf;
    }

    private void Bounce(int direction, double paddleCenterY)
    {
        Rally++;
        if (Rally > BestRally)
        {
            BestRally = Rally;
        }

        double speed = Math.Min(MaxBallSpeed, Math.Sqrt(BallVX * BallVX + BallVY * BallVY) + SpeedUpPerHit);
        double offset = Math.Clamp((BallY - paddleCenterY) / PaddleHalf, -1, 1);
        double angle = offset * MaxBounceAngle;

        BallVX = direction * speed * Math.Cos(angle);
        BallVY = speed * Math.Sin(angle);
    }

    private void AfterPoint(int serveDirection)
    {
        if (PlayerScore >= WinScore || AiScore >= WinScore)
        {
            PlayerWon = PlayerScore > AiScore;
            Status = GameStatus.Over;
            BallVX = 0;
            BallVY = 0;
            _serveTimer = 0;
            return;
        }

        Rally = 0;
        LaunchBall(serveDirection);
    }

    private void LaunchBall(int direction)
    {
        BallX = ViewWidth / 2;
        BallY = ViewHeight / 2;
        Rally = 0;

        double angle = (_random.NextDouble() - 0.5) * 0.6;
        BallVX = direction * BaseBallSpeed * Math.Cos(angle);
        BallVY = BaseBallSpeed * Math.Sin(angle);

        _aiBias = (_random.NextDouble() - 0.5) * 26;
        _serveTimer = ServeDelay;
    }
}
