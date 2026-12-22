namespace NetGame.Breakout.Game;

/// <summary>
/// 打砖块的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 逻辑坐标固定为 320x480，球按小步推进避免穿过砖块；砖块布局由代码生成。
/// </summary>
public sealed class BreakoutGame
{
    public const double ViewWidth = 320;
    public const double ViewHeight = 480;
    public const int BrickColumns = 10;
    public const int BrickRows = 6;
    public const double BrickWidth = 28;
    public const double BrickHeight = 16;
    public const double BrickLeft = 11;
    public const double BrickTop = 56;
    public const double BrickGapX = 2;
    public const double BrickGapY = 6;
    public const double PaddleWidth = 64;
    public const double PaddleHeight = 10;
    public const double PaddleY = ViewHeight - 40;
    public const double PaddleSpeed = 360;
    public const double BallRadius = 5;
    public const double BaseBallSpeed = 235;
    public const double MaxBallSpeed = 470;
    public const int MaxLevel = 5;
    public const int StartLives = 3;
    public const double StepSeconds = 1.0 / 60.0;

    private static readonly string[][] Patterns = new string[][]
    {
        new string[]
        {
            "##########",
            "##########",
            "##########",
            "##########",
            "##########",
            "##########"
        },
        new string[]
        {
            "#.#.#.#.#.",
            ".#.#.#.#.#",
            "#.#.#.#.#.",
            ".#.#.#.#.#",
            "#.#.#.#.#.",
            ".#.#.#.#.#"
        },
        new string[]
        {
            "....##....",
            "...####...",
            "..######..",
            ".########.",
            "##########",
            "##########"
        },
        new string[]
        {
            "##..##..##",
            "##..##..##",
            "##..==..##",
            "##..==..##",
            "##########",
            "##########"
        },
        new string[]
        {
            "X#=##==##X",
            "X#=##==##X",
            "X########X",
            "X=##==##=X",
            "X########X",
            "X########X"
        }
    };

    private readonly int[,] _bricks = new int[BrickColumns, BrickRows];
    private readonly List<Particle> _particles = new List<Particle>();

    private double _paddleX = (ViewWidth - PaddleWidth) / 2;
    private double _ballX;
    private double _ballY;
    private double _ballVX;
    private double _ballVY;
    private bool _attached = true;
    private double _time;
    private GameEvent _event = GameEvent.None;

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int HighScore { get; private set; }
    public int Lives { get; private set; } = StartLives;
    public int Level { get; private set; } = 1;
    public int RemainingBricks { get; private set; }

    public double PaddleX => _paddleX;
    public double BallX => _ballX;
    public double BallY => _ballY;
    public bool BallAttached => _attached;
    public IReadOnlyList<Particle> Particles => _particles;

    public int GetBrick(int column, int row)
    {
        if (column < 0 || column >= BrickColumns || row < 0 || row >= BrickRows)
        {
            return 0;
        }

        return _bricks[column, row];
    }

    public void Start()
    {
        Score = 0;
        Lives = StartLives;
        Level = 1;
        Status = GameStatus.Running;
        _event = GameEvent.None;
        _paddleX = (ViewWidth - PaddleWidth) / 2;
        BuildLevel(1);
        AttachBall();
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

    /// <summary>用本地存档里的历史最高分初始化。</summary>
    public void SetHighScore(int value)
    {
        if (value > HighScore)
        {
            HighScore = value;
        }
    }

    /// <summary>鼠标 / 手指拖动时直接把挡板移到该横坐标。</summary>
    public void SetPaddleCenter(double x)
    {
        if (Status != GameStatus.Running)
        {
            return;
        }

        _paddleX = Math.Clamp(x - PaddleWidth / 2, 0, ViewWidth - PaddleWidth);
        if (_attached)
        {
            _ballX = _paddleX + PaddleWidth / 2;
            _ballY = PaddleY - BallRadius - 1;
        }
    }

    public bool Launch()
    {
        if (Status != GameStatus.Running || !_attached)
        {
            return false;
        }

        double speed = BallSpeed;
        _attached = false;
        _ballVX = speed * 0.36;
        _ballVY = -speed * 0.93;
        SetEvent(GameEvent.Launch);
        return true;
    }

    public GameEvent TakeEvent()
    {
        GameEvent result = _event;
        _event = GameEvent.None;
        return result;
    }

    /// <summary>推进一帧逻辑：固定 1/60 秒调用一次。</summary>
    public void Update(PlayerInput input, double dt)
    {
        if (Status != GameStatus.Running || dt <= 0)
        {
            return;
        }

        _time += dt;
        UpdateParticles(dt);

        if (input.Left && !input.Right)
        {
            _paddleX -= PaddleSpeed * dt;
        }
        else if (input.Right && !input.Left)
        {
            _paddleX += PaddleSpeed * dt;
        }

        _paddleX = Math.Clamp(_paddleX, 0, ViewWidth - PaddleWidth);

        if (_attached)
        {
            _ballX = _paddleX + PaddleWidth / 2;
            _ballY = PaddleY - BallRadius - 1;
            return;
        }

        double speed = Math.Sqrt(_ballVX * _ballVX + _ballVY * _ballVY);
        int steps = (int)Math.Ceiling(speed * dt / 4.0);
        if (steps < 1)
        {
            steps = 1;
        }

        double slice = dt / steps;
        for (int i = 0; i < steps; i++)
        {
            StepBall(slice);
            if (Status != GameStatus.Running || _attached)
            {
                break;
            }
        }
    }

    private void StepBall(double dt)
    {
        _ballX += _ballVX * dt;
        _ballY += _ballVY * dt;

        if (_ballX - BallRadius < 0)
        {
            _ballX = BallRadius;
            _ballVX = Math.Abs(_ballVX);
            SetEvent(GameEvent.Wall);
        }
        else if (_ballX + BallRadius > ViewWidth)
        {
            _ballX = ViewWidth - BallRadius;
            _ballVX = -Math.Abs(_ballVX);
            SetEvent(GameEvent.Wall);
        }

        if (_ballY - BallRadius < 0)
        {
            _ballY = BallRadius;
            _ballVY = Math.Abs(_ballVY);
            SetEvent(GameEvent.Wall);
        }

        if (HandleBrickCollision())
        {
            return;
        }

        HandlePaddleCollision();

        if (_ballY - BallRadius > ViewHeight)
        {
            LoseLife();
        }
    }

    private bool HandleBrickCollision()
    {
        for (int row = 0; row < BrickRows; row++)
        {
            for (int column = 0; column < BrickColumns; column++)
            {
                int brick = _bricks[column, row];
                if (brick == 0)
                {
                    continue;
                }

                double x = BrickLeft + column * (BrickWidth + BrickGapX);
                double y = BrickTop + row * (BrickHeight + BrickGapY);

                if (_ballX + BallRadius <= x
                    || _ballX - BallRadius >= x + BrickWidth
                    || _ballY + BallRadius <= y
                    || _ballY - BallRadius >= y + BrickHeight)
                {
                    continue;
                }

                double overlapLeft = _ballX + BallRadius - x;
                double overlapRight = x + BrickWidth - (_ballX - BallRadius);
                double overlapTop = _ballY + BallRadius - y;
                double overlapBottom = y + BrickHeight - (_ballY - BallRadius);

                double minimum = Math.Min(Math.Min(overlapLeft, overlapRight), Math.Min(overlapTop, overlapBottom));
                if (minimum == overlapLeft)
                {
                    _ballX = x - BallRadius;
                    _ballVX = -Math.Abs(_ballVX);
                }
                else if (minimum == overlapRight)
                {
                    _ballX = x + BrickWidth + BallRadius;
                    _ballVX = Math.Abs(_ballVX);
                }
                else if (minimum == overlapTop)
                {
                    _ballY = y - BallRadius;
                    _ballVY = -Math.Abs(_ballVY);
                }
                else
                {
                    _ballY = y + BrickHeight + BallRadius;
                    _ballVY = Math.Abs(_ballVY);
                }

                HitBrick(column, row, x, y);
                return true;
            }
        }

        return false;
    }

    private void HitBrick(int column, int row, double x, double y)
    {
        int brick = _bricks[column, row];
        if (brick == 3)
        {
            SetEvent(GameEvent.Wall);
            return;
        }

        if (brick == 2)
        {
            _bricks[column, row] = 1;
            Score += 5;
            UpdateHighScore();
            SpawnBurst(x + BrickWidth / 2, y + BrickHeight / 2, column % 2);
            SetEvent(GameEvent.Brick);
            return;
        }

        _bricks[column, row] = 0;
        RemainingBricks--;
        Score += (BrickRows - row) * 10;
        UpdateHighScore();
        SpawnBurst(x + BrickWidth / 2, y + BrickHeight / 2, column % 2);
        SetEvent(GameEvent.Brick);

        if (RemainingBricks == 0)
        {
            NextLevel();
        }
    }

    private void HandlePaddleCollision()
    {
        if (_ballVY <= 0)
        {
            return;
        }

        double bottom = _ballY + BallRadius;
        if (bottom < PaddleY || bottom > PaddleY + PaddleHeight + 4)
        {
            return;
        }

        if (_ballX + BallRadius < _paddleX || _ballX - BallRadius > _paddleX + PaddleWidth)
        {
            return;
        }

        double offset = Math.Clamp((_ballX - (_paddleX + PaddleWidth / 2)) / (PaddleWidth / 2), -1, 1);
        double speed = Math.Min(Math.Sqrt(_ballVX * _ballVX + _ballVY * _ballVY) + 8, MaxBallSpeed);
        double angle = offset * 0.95;

        _ballVX = Math.Sin(angle) * speed;
        _ballVY = -Math.Cos(angle) * speed;
        _ballY = PaddleY - BallRadius - 0.5;
        SetEvent(GameEvent.Paddle);
    }

    private void LoseLife()
    {
        Lives = Math.Max(0, Lives - 1);
        if (Lives <= 0)
        {
            Status = GameStatus.Over;
            UpdateHighScore();
            SetEvent(GameEvent.Over);
            return;
        }

        AttachBall();
        SetEvent(GameEvent.Lose);
    }

    private void NextLevel()
    {
        Score += 300 * Level;
        UpdateHighScore();

        if (Level >= MaxLevel)
        {
            Status = GameStatus.Cleared;
            SetEvent(GameEvent.Clear);
            return;
        }

        Level++;
        BuildLevel(Level);
        AttachBall();
        SetEvent(GameEvent.Clear);
    }

    private void AttachBall()
    {
        _attached = true;
        _ballVX = 0;
        _ballVY = 0;
        _ballX = _paddleX + PaddleWidth / 2;
        _ballY = PaddleY - BallRadius - 1;
    }

    private double BallSpeed => Math.Min(BaseBallSpeed + (Level - 1) * 30, MaxBallSpeed);

    private void BuildLevel(int level)
    {
        Array.Clear(_bricks, 0, _bricks.Length);
        _particles.Clear();
        RemainingBricks = 0;

        string[] pattern = Patterns[level - 1];
        for (int row = 0; row < BrickRows; row++)
        {
            string line = pattern[row];
            for (int column = 0; column < BrickColumns; column++)
            {
                char symbol = column < line.Length ? line[column] : '.';
                int value = 0;
                if (symbol == '#')
                {
                    value = 1;
                    RemainingBricks++;
                }
                else if (symbol == '=')
                {
                    value = 2;
                    RemainingBricks++;
                }
                else if (symbol == 'X')
                {
                    value = 3;
                }

                _bricks[column, row] = value;
            }
        }
    }

    private void SpawnBurst(double x, double y, int kind)
    {
        for (int i = 0; i < 5; i++)
        {
            _particles.Add(new Particle
            {
                X = x,
                Y = y,
                VX = (i - 2) * 55,
                VY = -90 - (i % 3) * 35,
                Life = 0.45,
                Kind = kind
            });
        }

        if (_particles.Count > 90)
        {
            _particles.RemoveRange(0, _particles.Count - 90);
        }
    }

    private void UpdateParticles(double dt)
    {
        for (int i = _particles.Count - 1; i >= 0; i--)
        {
            Particle particle = _particles[i];
            particle.Life -= dt;
            if (particle.Life <= 0)
            {
                _particles.RemoveAt(i);
                continue;
            }

            particle.VY += 500 * dt;
            particle.X += particle.VX * dt;
            particle.Y += particle.VY * dt;
        }
    }

    private void SetEvent(GameEvent value) => _event = value;

    private void UpdateHighScore()
    {
        if (Score > HighScore)
        {
            HighScore = Score;
        }
    }
}
