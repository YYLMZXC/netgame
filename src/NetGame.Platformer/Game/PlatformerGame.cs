namespace NetGame.Platformer.Game;

/// <summary>
/// 霓虹平台跳跃规则引擎：横向卷轴、重力与跳跃、地形碰撞、金币、巡逻小怪（可踩头消灭）、
/// 三条命与终点旗，三关递进。全部逻辑在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class PlatformerGame
{
    public const double ViewWidth = 480;
    public const double ViewHeight = 270;
    public const double StepSeconds = 1.0 / 60.0;
    public const double PlayerWidth = 18;
    public const double PlayerHeight = 24;
    public const int LevelCount = 3;
    public const int MaxLives = 3;

    private const double GroundTop = 234;
    private const double Gravity = 1450;
    private const double MoveSpeed = 175;
    private const double JumpSpeed = 480;
    private const double MaxFallSpeed = 760;
    private const double CoyoteSeconds = 0.09;
    private const double JumpBufferSeconds = 0.11;
    private const double InvulnerableSeconds = 1.25;
    private const double StartX = 42;
    private const double GoalWidth = 16;

    private readonly LevelDefinition[] _levels = new LevelDefinition[LevelCount];

    private LevelDefinition _level = null!;
    private double _x;
    private double _y;
    private double _vx;
    private double _vy;
    private double _cameraX;
    private double _jumpBuffer;
    private double _coyote;
    private double _invulnerable;
    private double _time;
    private int _moveInput;

    public PlatformerGame()
    {
        BuildLevels();
    }

    public PlatformerStatus Status { get; private set; } = PlatformerStatus.Ready;

    public PlatformerResult Result { get; private set; } = PlatformerResult.None;

    public int LevelIndex { get; private set; }

    public int Lives { get; private set; } = MaxLives;

    public int Coins { get; private set; }

    public int Score { get; private set; }

    public int Stomps { get; private set; }

    public int BestSeconds { get; private set; }

    public bool IsNewBest { get; private set; }

    public int TimeSeconds => (int)_time;

    public int Facing { get; private set; } = 1;

    public int MoveInput => _moveInput;

    public bool Grounded { get; private set; }

    public double PlayerX => _x;

    public double PlayerY => _y;

    public double PlayerVX => _vx;

    public double PlayerVY => _vy;

    public double CameraX => _cameraX;

    public double LevelWidth => _level.Width;

    public double GoalX => _level.GoalX;

    public string LevelName => _level.Name;

    public bool IsInvulnerable => _invulnerable > 0;

    public IReadOnlyList<Platform> Platforms => _level.Platforms;

    public IReadOnlyList<Coin> LevelCoins => _level.Coins;

    public IReadOnlyList<Walker> Enemies => _level.Enemies;

    public void SetBestTime(int seconds)
    {
        BestSeconds = Math.Max(0, seconds);
    }

    public void Start()
    {
        BuildLevels();
        Result = PlatformerResult.None;
        LevelIndex = 0;
        Lives = MaxLives;
        Coins = 0;
        Score = 0;
        Stomps = 0;
        _time = 0;
        _moveInput = 0;
        IsNewBest = false;

        _level = _levels[0];
        ResetPlayer(false);
        Status = PlatformerStatus.Running;
    }

    public bool TogglePause()
    {
        switch (Status)
        {
            case PlatformerStatus.Running:
                Status = PlatformerStatus.Paused;
                return true;
            case PlatformerStatus.Paused:
                Status = PlatformerStatus.Running;
                return true;
            default:
                return false;
        }
    }

    public void SetMoveInput(int direction)
    {
        _moveInput = Math.Clamp(direction, -1, 1);
    }

    public void Jump()
    {
        if (Status == PlatformerStatus.Running)
        {
            _jumpBuffer = JumpBufferSeconds;
        }
    }

    /// <summary>松开跳跃键时截断上升速度，形成可控的短跳。</summary>
    public void ReleaseJump()
    {
        if (Status == PlatformerStatus.Running && _vy < -160)
        {
            _vy *= 0.5;
        }
    }

    public void Update(double deltaSeconds)
    {
        if (Status != PlatformerStatus.Running || deltaSeconds <= 0)
        {
            return;
        }

        _time += deltaSeconds;
        _invulnerable = Math.Max(0, _invulnerable - deltaSeconds);
        _jumpBuffer = Math.Max(0, _jumpBuffer - deltaSeconds);
        _coyote = Grounded ? CoyoteSeconds : Math.Max(0, _coyote - deltaSeconds);

        _vx = _moveInput * MoveSpeed;
        if (_moveInput != 0)
        {
            Facing = _moveInput;
        }

        if (_jumpBuffer > 0 && (Grounded || _coyote > 0))
        {
            _vy = -JumpSpeed;
            Grounded = false;
            _coyote = 0;
            _jumpBuffer = 0;
        }

        _vy = Math.Min(MaxFallSpeed, _vy + Gravity * deltaSeconds);

        MoveHorizontal(deltaSeconds);
        MoveVertical(deltaSeconds);
        MoveEnemies(deltaSeconds);
        CollectCoins();
        HitEnemies();

        if (Status != PlatformerStatus.Running)
        {
            return;
        }

        CheckGoal();
        CheckFall();
        UpdateCamera();
    }

    private void MoveHorizontal(double deltaSeconds)
    {
        if (_vx == 0)
        {
            return;
        }

        double next = _x + _vx * deltaSeconds;
        foreach (Platform solid in _level.Platforms)
        {
            if (!Overlaps(next, _y, solid))
            {
                continue;
            }

            next = _vx > 0
                ? Math.Min(next, solid.X - PlayerWidth)
                : Math.Max(next, solid.X + solid.W);
        }

        _x = Math.Clamp(next, 0, Math.Max(0, _level.Width - PlayerWidth));
    }

    private void MoveVertical(double deltaSeconds)
    {
        bool wasGrounded = Grounded;
        Grounded = false;

        double next = _y + _vy * deltaSeconds;
        foreach (Platform solid in _level.Platforms)
        {
            if (!Overlaps(_x, next, solid))
            {
                continue;
            }

            if (_vy > 0)
            {
                next = Math.Min(next, solid.Y - PlayerHeight);
                Grounded = true;
            }
            else if (_vy < 0)
            {
                next = Math.Max(next, solid.Y + solid.H);
            }

            _vy = 0;
        }

        _y = next;

        if (Grounded && !wasGrounded)
        {
            _coyote = CoyoteSeconds;
        }
    }

    private void MoveEnemies(double deltaSeconds)
    {
        foreach (Walker enemy in _level.Enemies)
        {
            if (!enemy.Alive)
            {
                continue;
            }

            enemy.X += enemy.Speed * enemy.Direction * deltaSeconds;
            if (enemy.X <= enemy.MinX)
            {
                enemy.X = enemy.MinX;
                enemy.Direction = 1;
            }
            else if (enemy.X + enemy.W >= enemy.MaxX)
            {
                enemy.X = enemy.MaxX - enemy.W;
                enemy.Direction = -1;
            }
        }
    }

    private void CollectCoins()
    {
        foreach (Coin coin in _level.Coins)
        {
            if (coin.Taken)
            {
                continue;
            }

            if (coin.X < _x - 6 || coin.X > _x + PlayerWidth + 6
                || coin.Y < _y - 6 || coin.Y > _y + PlayerHeight + 6)
            {
                continue;
            }

            coin.Taken = true;
            Coins++;
            Score += 10;
        }
    }

    private void HitEnemies()
    {
        if (_invulnerable > 0)
        {
            return;
        }

        foreach (Walker enemy in _level.Enemies)
        {
            if (!enemy.Alive)
            {
                continue;
            }

            if (!OverlapsRect(_x, _y, PlayerWidth, PlayerHeight, enemy.X, enemy.Y, enemy.W, enemy.H))
            {
                continue;
            }

            bool stomped = _vy > 40 && _y + PlayerHeight - enemy.Y < 16;
            if (stomped)
            {
                enemy.Alive = false;
                Stomps++;
                Score += 50;
                _vy = -JumpSpeed * 0.62;
                Grounded = false;
                continue;
            }

            LoseLife();
            return;
        }
    }

    private void CheckGoal()
    {
        bool reached = OverlapsRect(
            _x, _y, PlayerWidth, PlayerHeight,
            _level.GoalX, GroundTop - 56, GoalWidth, 56);

        if (!reached)
        {
            return;
        }

        if (LevelIndex >= LevelCount - 1)
        {
            Finish(PlatformerResult.Win);
            return;
        }

        _level = _levels[LevelIndex + 1];
        LevelIndex++;
        ResetPlayer(true);
        UpdateCamera();
    }

    private void CheckFall()
    {
        if (_y <= ViewHeight + 30)
        {
            return;
        }

        LoseLife();
    }

    private void LoseLife()
    {
        Lives--;
        if (Lives <= 0)
        {
            Lives = 0;
            Finish(PlatformerResult.Dead);
            return;
        }

        ResetPlayer(true);
        UpdateCamera();
    }

    private void Finish(PlatformerResult result)
    {
        Status = PlatformerStatus.Over;
        Result = result;
        _moveInput = 0;

        if (result != PlatformerResult.Win)
        {
            return;
        }

        int seconds = Math.Max(1, (int)Math.Ceiling(_time));
        IsNewBest = BestSeconds <= 0 || seconds < BestSeconds;
        if (IsNewBest)
        {
            BestSeconds = seconds;
        }
    }

    private void ResetPlayer(bool invulnerable)
    {
        _x = StartX;
        _y = GroundTop - PlayerHeight;
        _vx = 0;
        _vy = 0;
        Grounded = true;
        Facing = 1;
        _moveInput = 0;
        _jumpBuffer = 0;
        _coyote = CoyoteSeconds;
        _invulnerable = invulnerable ? InvulnerableSeconds : 0;
    }

    private void UpdateCamera()
    {
        double max = Math.Max(0, _level.Width - ViewWidth);
        _cameraX = Math.Clamp(_x + PlayerWidth / 2 - ViewWidth * 0.42, 0, max);
    }

    private bool Overlaps(double x, double y, Platform solid) =>
        x < solid.X + solid.W && x + PlayerWidth > solid.X
        && y < solid.Y + solid.H && y + PlayerHeight > solid.Y;

    private static bool OverlapsRect(
        double ax, double ay, double aw, double ah,
        double bx, double by, double bw, double bh) =>
        ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

    private void BuildLevels()
    {
        _levels[0] = BuildLevelOne();
        _levels[1] = BuildLevelTwo();
        _levels[2] = BuildLevelThree();
        _level = _levels[0];
        ResetPlayer(false);
        UpdateCamera();
    }

    private static LevelDefinition BuildLevelOne()
    {
        var level = new LevelDefinition { Name = "霓虹街区", Width = 2000, GoalX = 1880 };

        level.Platforms.Add(Solid(0, 234, 620, 36));
        level.Platforms.Add(Solid(700, 234, 520, 36));
        level.Platforms.Add(Solid(1300, 234, 700, 36));
        level.Platforms.Add(Solid(240, 178, 110, 14));
        level.Platforms.Add(Solid(420, 142, 100, 14));
        level.Platforms.Add(Solid(740, 180, 120, 14));
        level.Platforms.Add(Solid(920, 148, 110, 14));
        level.Platforms.Add(Solid(1360, 182, 120, 14));
        level.Platforms.Add(Solid(1540, 148, 100, 14));
        level.Platforms.Add(Solid(1720, 180, 110, 14));

        level.Coins.Add(Pick(120, 206));
        level.Coins.Add(Pick(175, 206));
        level.Coins.Add(Pick(285, 158));
        level.Coins.Add(Pick(465, 122));
        level.Coins.Add(Pick(660, 196));
        level.Coins.Add(Pick(795, 160));
        level.Coins.Add(Pick(970, 128));
        level.Coins.Add(Pick(1210, 206));
        level.Coins.Add(Pick(1415, 162));
        level.Coins.Add(Pick(1588, 128));
        level.Coins.Add(Pick(1770, 160));
        level.Coins.Add(Pick(1850, 206));

        level.Enemies.Add(Foe(170, 100, 320, 42));
        level.Enemies.Add(Foe(820, 720, 1150, 52));
        level.Enemies.Add(Foe(1450, 1320, 1660, 58));

        return level;
    }

    private static LevelDefinition BuildLevelTwo()
    {
        var level = new LevelDefinition { Name = "霓虹天桥", Width = 2300, GoalX = 2180 };

        level.Platforms.Add(Solid(0, 234, 430, 36));
        level.Platforms.Add(Solid(510, 234, 300, 36));
        level.Platforms.Add(Solid(900, 234, 360, 36));
        level.Platforms.Add(Solid(1350, 234, 320, 36));
        level.Platforms.Add(Solid(1750, 234, 550, 36));
        level.Platforms.Add(Solid(180, 178, 100, 14));
        level.Platforms.Add(Solid(360, 144, 90, 14));
        level.Platforms.Add(Solid(560, 180, 90, 14));
        level.Platforms.Add(Solid(700, 146, 90, 14));
        level.Platforms.Add(Solid(960, 178, 110, 14));
        level.Platforms.Add(Solid(1140, 142, 100, 14));
        level.Platforms.Add(Solid(1400, 180, 100, 14));
        level.Platforms.Add(Solid(1560, 146, 90, 14));
        level.Platforms.Add(Solid(1800, 178, 100, 14));
        level.Platforms.Add(Solid(1980, 144, 90, 14));
        level.Platforms.Add(Solid(2140, 178, 110, 14));

        level.Coins.Add(Pick(130, 206));
        level.Coins.Add(Pick(225, 158));
        level.Coins.Add(Pick(400, 124));
        level.Coins.Add(Pick(600, 158));
        level.Coins.Add(Pick(740, 126));
        level.Coins.Add(Pick(700, 206));
        level.Coins.Add(Pick(1010, 158));
        level.Coins.Add(Pick(1185, 122));
        level.Coins.Add(Pick(1000, 206));
        level.Coins.Add(Pick(1445, 160));
        level.Coins.Add(Pick(1600, 126));
        level.Coins.Add(Pick(1850, 158));
        level.Coins.Add(Pick(2020, 124));
        level.Coins.Add(Pick(2190, 158));

        level.Enemies.Add(Foe(300, 120, 420, 44));
        level.Enemies.Add(Foe(950, 910, 1240, 50));
        level.Enemies.Add(Foe(1500, 1360, 1650, 56));
        level.Enemies.Add(Foe(2000, 1760, 2250, 60));

        return level;
    }

    private static LevelDefinition BuildLevelThree()
    {
        var level = new LevelDefinition { Name = "霓虹熔炉", Width = 2600, GoalX = 2480 };

        level.Platforms.Add(Solid(0, 234, 360, 36));
        level.Platforms.Add(Solid(450, 234, 270, 36));
        level.Platforms.Add(Solid(810, 234, 270, 36));
        level.Platforms.Add(Solid(1170, 234, 300, 36));
        level.Platforms.Add(Solid(1560, 234, 280, 36));
        level.Platforms.Add(Solid(1930, 234, 670, 36));
        level.Platforms.Add(Solid(150, 178, 90, 14));
        level.Platforms.Add(Solid(330, 146, 90, 14));
        level.Platforms.Add(Solid(520, 180, 100, 14));
        level.Platforms.Add(Solid(690, 146, 90, 14));
        level.Platforms.Add(Solid(860, 178, 90, 14));
        level.Platforms.Add(Solid(1030, 146, 90, 14));
        level.Platforms.Add(Solid(1220, 178, 100, 14));
        level.Platforms.Add(Solid(1390, 146, 90, 14));
        level.Platforms.Add(Solid(1610, 180, 90, 14));
        level.Platforms.Add(Solid(1780, 146, 90, 14));
        level.Platforms.Add(Solid(2000, 178, 100, 14));
        level.Platforms.Add(Solid(2180, 146, 90, 14));
        level.Platforms.Add(Solid(2340, 178, 110, 14));

        level.Coins.Add(Pick(70, 206));
        level.Coins.Add(Pick(195, 158));
        level.Coins.Add(Pick(375, 126));
        level.Coins.Add(Pick(490, 206));
        level.Coins.Add(Pick(570, 160));
        level.Coins.Add(Pick(735, 126));
        level.Coins.Add(Pick(850, 206));
        level.Coins.Add(Pick(905, 158));
        level.Coins.Add(Pick(1075, 126));
        level.Coins.Add(Pick(1200, 206));
        level.Coins.Add(Pick(1270, 158));
        level.Coins.Add(Pick(1435, 126));
        level.Coins.Add(Pick(1590, 206));
        level.Coins.Add(Pick(1655, 160));
        level.Coins.Add(Pick(1825, 126));
        level.Coins.Add(Pick(1965, 206));
        level.Coins.Add(Pick(2050, 158));
        level.Coins.Add(Pick(2225, 126));
        level.Coins.Add(Pick(2395, 158));

        level.Enemies.Add(Foe(180, 80, 340, 48));
        level.Enemies.Add(Foe(500, 460, 700, 52));
        level.Enemies.Add(Foe(880, 830, 1060, 56));
        level.Enemies.Add(Foe(1240, 1180, 1450, 60));
        level.Enemies.Add(Foe(1650, 1570, 1820, 64));

        return level;
    }

    private static Platform Solid(double x, double y, double w, double h) =>
        new() { X = x, Y = y, W = w, H = h };

    private static Coin Pick(double x, double y) => new() { X = x, Y = y };

    private static Walker Foe(double x, double minX, double maxX, double speed) => new()
    {
        X = x,
        Y = GroundTop - 18,
        MinX = minX,
        MaxX = maxX,
        Speed = speed,
        Direction = 1
    };
}
