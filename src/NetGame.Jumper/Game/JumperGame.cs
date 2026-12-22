namespace NetGame.Jumper.Game;

/// <summary>
/// 霓虹跳跃者的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 主角只受重力与踩板弹跳影响，左右方向受控并可从屏幕两侧穿出；
/// 镜头随高度上移，踏板在材质与间距上随爬升逐渐变难，掉出画面即结束。
/// </summary>
public sealed class JumperGame
{
    public const double ViewWidth = 320;
    public const double ViewHeight = 480;
    public const double PlayerSize = 34;
    public const double StepSeconds = 1.0 / 60.0;
    public const double GroundY = 430;

    private const double Gravity = 1500;
    private const double JumpSpeed = 760;
    private const double MoveSpeed = 330;
    private const double MaxFallSpeed = 1500;
    private const double PlatformWidth = 70;
    private const double CameraAnchor = 0.42;

    private readonly Random _random;
    private readonly List<Platform> _platforms = new();

    private double _playerX;
    private double _playerY;
    private double _playerVX;
    private double _playerVY;
    private double _cameraY;
    private double _topY;
    private double _maxClimb;
    private double _time;
    private int _moveInput;

    public JumperGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        _playerX = ViewWidth / 2 - PlayerSize / 2;
        _playerY = GroundY - PlayerSize;
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }

    /// <summary>踩到踏板的次数，用于播放音效。</summary>
    public int Bounces { get; private set; }
    public double PlayerX => _playerX;
    public double PlayerY => _playerY;
    public double PlayerVX => _playerVX;
    public double PlayerVY => _playerVY;
    public double CameraY => _cameraY;
    public IReadOnlyList<Platform> Platforms => _platforms;

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public void Start()
    {
        _platforms.Clear();
        Score = 0;
        Bounces = 0;
        _maxClimb = 0;
        _time = 0;
        _cameraY = 0;
        _moveInput = 0;
        _playerX = ViewWidth / 2 - PlayerSize / 2;
        _playerY = GroundY - PlayerSize;
        _playerVX = 0;
        _playerVY = 0;

        _platforms.Add(new Platform
        {
            X = 0,
            Y = GroundY,
            Width = ViewWidth,
            Kind = PlatformKind.Normal,
            OriginX = 0
        });

        _topY = GroundY;
        SpawnPlatforms();

        // 开局站在地面上方一点，先给一次向上的速度，避免一出场就往下掉
        _playerVY = -JumpSpeed * 0.72;
        Status = GameStatus.Running;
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

    /// <summary>左右输入：-1 左、1 右、0 停。</summary>
    public void SetMoveInput(int direction)
    {
        _moveInput = Math.Clamp(direction, -1, 1);
    }

    public void Update(double dt)
    {
        if (dt <= 0 || Status != GameStatus.Running)
        {
            return;
        }

        _time += dt;

        UpdatePlatforms();
        UpdatePlayer(dt);
        UpdateCamera();
        SpawnPlatforms();

        _platforms.RemoveAll(platform => platform.Broken || platform.Y > _cameraY + ViewHeight + 10);

        if (_playerY - _cameraY > ViewHeight + 10)
        {
            Status = GameStatus.Over;
            UpdateBestScore();
        }
    }

    private void UpdatePlatforms()
    {
        foreach (Platform platform in _platforms)
        {
            if (platform.Kind != PlatformKind.Moving)
            {
                continue;
            }

            double offset = Math.Sin(_time * platform.Speed + platform.Phase) * platform.Range;
            platform.X = Math.Clamp(platform.OriginX + offset, 6, ViewWidth - platform.Width - 6);
        }
    }

    private void UpdatePlayer(double dt)
    {
        _playerVX = _moveInput * MoveSpeed;
        _playerX += _playerVX * dt;

        if (_playerX + PlayerSize < 0)
        {
            _playerX = ViewWidth;
        }
        else if (_playerX > ViewWidth)
        {
            _playerX = -PlayerSize;
        }

        double previousBottom = _playerY + PlayerSize;
        _playerVY = Math.Min(_playerVY + Gravity * dt, MaxFallSpeed);
        _playerY += _playerVY * dt;

        if (_playerVY > 0)
        {
            foreach (Platform platform in _platforms)
            {
                if (platform.Broken || previousBottom > platform.Y + 2)
                {
                    continue;
                }

                if (_playerY + PlayerSize < platform.Y)
                {
                    continue;
                }

                if (_playerX + PlayerSize - 6 < platform.X || _playerX + 6 > platform.X + platform.Width)
                {
                    continue;
                }

                _playerY = platform.Y - PlayerSize;
                _playerVY = -JumpSpeed;
                Bounces++;

                if (platform.Kind == PlatformKind.Fragile)
                {
                    platform.Broken = true;
                }

                break;
            }
        }

        double climb = GroundY - _playerY;
        if (climb > _maxClimb)
        {
            _maxClimb = climb;
            Score = (int)(_maxClimb / 10);
            UpdateBestScore();
        }
    }

    private void UpdateCamera()
    {
        double limit = _cameraY + ViewHeight * CameraAnchor;
        if (_playerY < limit)
        {
            _cameraY = _playerY - ViewHeight * CameraAnchor;
        }
    }

    private void SpawnPlatforms()
    {
        while (_topY > _cameraY - 320)
        {
            double climb = Math.Max(0, GroundY - _topY);
            double gap = Math.Min(114, 64 + climb * 0.011);
            double x = 12 + _random.NextDouble() * (ViewWidth - PlatformWidth - 24);
            double y = _topY - gap;

            double fragileChance = Math.Min(0.26, 0.04 + climb * 0.00013);
            double movingChance = Math.Min(0.3, 0.05 + climb * 0.00011);
            double roll = _random.NextDouble();

            PlatformKind kind = PlatformKind.Normal;
            if (roll < fragileChance)
            {
                kind = PlatformKind.Fragile;
            }
            else if (roll < fragileChance + movingChance)
            {
                kind = PlatformKind.Moving;
            }

            var platform = new Platform
            {
                X = x,
                Y = y,
                Width = PlatformWidth,
                Kind = kind,
                OriginX = x
            };

            if (kind == PlatformKind.Moving)
            {
                platform.Range = 34 + _random.NextDouble() * 46;
                platform.Speed = 0.9 + _random.NextDouble() * 1.0;
                platform.Phase = _random.NextDouble() * Math.PI * 2;
            }

            _platforms.Add(platform);
            _topY = y;
        }
    }

    private void UpdateBestScore()
    {
        if (Score > BestScore)
        {
            BestScore = Score;
        }
    }
}
