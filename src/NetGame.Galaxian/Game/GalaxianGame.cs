namespace NetGame.Galaxian.Game;

/// <summary>
/// 小蜜蜂的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 敌人按编队左右漂移，随机脱离编队俯冲、边俯冲边射击；玩家左右移动、连续射击，
/// 被击中掉一条命，清空一波后进入下一波（速度更快）。
/// </summary>
public sealed class GalaxianGame
{
    public const double ViewWidth = 384;
    public const double ViewHeight = 512;
    public const int Rows = 4;
    public const int Columns = 8;
    public const double Spacing = 40;
    public const double RowHeight = 32;
    public const double BaseX = 32;
    public const double TopY = 56;
    public const double PlayerY = 470;
    public const int StartLives = 3;
    public const double StepSeconds = 1.0 / 60.0;

    private const double PlayerSpeed = 260;
    private const double PlayerBulletSpeed = 540;
    private const double FireCooldown = 0.2;
    private const double InvincibleTime = 2.0;
    private const int MaxPlayerBullets = 3;
    private const int MaxEnemyBullets = 24;

    private readonly Random _random;
    private readonly List<Enemy> _enemies = new List<Enemy>();
    private readonly List<Bullet> _bullets = new List<Bullet>();
    private readonly List<Particle> _particles = new List<Particle>();

    private double _playerX = ViewWidth / 2;
    private double _fireTimer;
    private double _invincibleTimer;
    private double _driftTime;
    private double _diveTimer = 1.0;

    public GalaxianGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        BuildWave();
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public int Lives { get; private set; } = StartLives;
    public int Level { get; private set; } = 1;
    public double PlayerX => _playerX;
    public bool PlayerInvincible => _invincibleTimer > 0;
    public IReadOnlyList<Enemy> Enemies => _enemies;
    public IReadOnlyList<Bullet> Bullets => _bullets;
    public IReadOnlyList<Particle> Particles => _particles;

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public void Start()
    {
        _bullets.Clear();
        _particles.Clear();
        Score = 0;
        Lives = StartLives;
        Level = 1;
        _playerX = ViewWidth / 2;
        _fireTimer = 0;
        _invincibleTimer = 1.2;
        _driftTime = 0;
        _diveTimer = 1.0;
        BuildWave();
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

    public void Update(PlayerInput input, double dt)
    {
        if (Status != GameStatus.Running || dt <= 0)
        {
            return;
        }

        UpdatePlayer(input, dt);
        UpdateFormation(dt);
        UpdateBullets(dt);
        UpdateParticles(dt);
        ResolveCollisions();

        if (Status == GameStatus.Running && AliveCount() == 0)
        {
            Score += 200;
            Level++;
            BuildWave();
            UpdateBestScore();
        }
    }

    private void UpdatePlayer(PlayerInput input, double dt)
    {
        if (input.Left && !input.Right)
        {
            _playerX -= PlayerSpeed * dt;
        }
        else if (input.Right && !input.Left)
        {
            _playerX += PlayerSpeed * dt;
        }

        _playerX = Math.Clamp(_playerX, 18, ViewWidth - 18);
        _invincibleTimer = Math.Max(0, _invincibleTimer - dt);
        _fireTimer = Math.Max(0, _fireTimer - dt);

        if (!input.Fire || _fireTimer > 0)
        {
            return;
        }

        int playerBullets = 0;
        for (int i = 0; i < _bullets.Count; i++)
        {
            if (_bullets[i].FromPlayer)
            {
                playerBullets++;
            }
        }

        if (playerBullets >= MaxPlayerBullets)
        {
            return;
        }

        _bullets.Add(new Bullet
        {
            X = _playerX,
            Y = PlayerY - 16,
            VX = 0,
            VY = -PlayerBulletSpeed,
            FromPlayer = true
        });
        _fireTimer = FireCooldown;
    }

    private void UpdateFormation(double dt)
    {
        _driftTime += dt;
        double offset = Math.Sin(_driftTime * (0.7 + Level * 0.05)) * 16;

        for (int i = 0; i < _enemies.Count; i++)
        {
            Enemy enemy = _enemies[i];
            if (!enemy.Alive)
            {
                continue;
            }

            if (!enemy.Diving)
            {
                enemy.X = BaseX + enemy.Column * Spacing + offset;
                enemy.Y = TopY + enemy.Row * RowHeight;
                continue;
            }

            enemy.DiveTime += dt;
            double progress = Math.Min(1, enemy.DiveTime * 0.7);
            enemy.X = enemy.StartX + (enemy.TargetX - enemy.StartX) * progress
                + Math.Sin(enemy.DiveTime * 4.5) * enemy.DiveAmp * (1 - progress * 0.6);
            enemy.Y += DiveSpeed * dt;
            enemy.FireCooldown -= dt;

            if (enemy.FireCooldown <= 0 && enemy.Y < ViewHeight - 120)
            {
                FireEnemyBullet(enemy);
                enemy.FireCooldown = 0.65;
            }

            if (enemy.Y > ViewHeight + 24)
            {
                enemy.Diving = false;
                enemy.DiveTime = 0;
                enemy.FireCooldown = 0.4;
            }
        }

        _diveTimer -= dt;
        if (_diveTimer > 0)
        {
            return;
        }

        _diveTimer = Math.Max(0.42, 1.15 - Level * 0.07) * (0.8 + _random.NextDouble() * 0.5);
        StartDive();
    }

    private void StartDive()
    {
        var candidates = new List<Enemy>();
        for (int i = 0; i < _enemies.Count; i++)
        {
            Enemy enemy = _enemies[i];
            if (enemy.Alive && !enemy.Diving)
            {
                candidates.Add(enemy);
            }
        }

        if (candidates.Count == 0)
        {
            return;
        }

        Enemy diver = candidates[_random.Next(candidates.Count)];
        diver.Diving = true;
        diver.DiveTime = 0;
        diver.DiveAmp = 16 + _random.NextDouble() * 34;
        diver.StartX = diver.X;
        diver.TargetX = _playerX;
        diver.FireCooldown = 0.35;
    }

    private void FireEnemyBullet(Enemy enemy)
    {
        int count = 0;
        for (int i = 0; i < _bullets.Count; i++)
        {
            if (!_bullets[i].FromPlayer)
            {
                count++;
            }
        }

        if (count >= MaxEnemyBullets)
        {
            return;
        }

        double dx = _playerX - enemy.X;
        double dy = PlayerY - enemy.Y;
        double length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 0.001)
        {
            length = 1;
        }

        double speed = 200 + Level * 10;
        _bullets.Add(new Bullet
        {
            X = enemy.X,
            Y = enemy.Y + 8,
            VX = dx / length * speed,
            VY = dy / length * speed,
            FromPlayer = false
        });
    }

    private void UpdateBullets(double dt)
    {
        for (int i = _bullets.Count - 1; i >= 0; i--)
        {
            Bullet bullet = _bullets[i];
            bullet.X += bullet.VX * dt;
            bullet.Y += bullet.VY * dt;

            if (bullet.Y < -12 || bullet.Y > ViewHeight + 12 || bullet.X < -12 || bullet.X > ViewWidth + 12)
            {
                _bullets.RemoveAt(i);
            }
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

            particle.VY += 240 * dt;
            particle.X += particle.VX * dt;
            particle.Y += particle.VY * dt;
        }
    }

    private void ResolveCollisions()
    {
        for (int b = _bullets.Count - 1; b >= 0; b--)
        {
            Bullet bullet = _bullets[b];

            if (!bullet.FromPlayer)
            {
                if (_invincibleTimer <= 0 && Math.Abs(bullet.X - _playerX) < 14 && Math.Abs(bullet.Y - PlayerY) < 10)
                {
                    _bullets.RemoveAt(b);
                    HitPlayer();

                    // 受伤会清空敌弹，列表长度变了，从末尾重新扫描。
                    b = _bullets.Count;
                    continue;
                }

                continue;
            }

            for (int e = 0; e < _enemies.Count; e++)
            {
                Enemy enemy = _enemies[e];
                if (!enemy.Alive)
                {
                    continue;
                }

                if (Math.Abs(bullet.X - enemy.X) >= 15 || Math.Abs(bullet.Y - enemy.Y) >= 12)
                {
                    continue;
                }

                _bullets.RemoveAt(b);
                enemy.Alive = false;
                Score += (Rows - enemy.Row) * 10;
                UpdateBestScore();
                SpawnBurst(enemy.X, enemy.Y, 0);
                break;
            }
        }

        for (int e = 0; e < _enemies.Count; e++)
        {
            Enemy enemy = _enemies[e];
            if (!enemy.Alive || !enemy.Diving)
            {
                continue;
            }

            if (Math.Abs(enemy.X - _playerX) < 18 && Math.Abs(enemy.Y - PlayerY) < 14)
            {
                enemy.Alive = false;
                SpawnBurst(enemy.X, enemy.Y, 0);
                HitPlayer();
            }
        }
    }

    private void HitPlayer()
    {
        if (_invincibleTimer > 0)
        {
            return;
        }

        SpawnBurst(_playerX, PlayerY, 1);
        Lives = Math.Max(0, Lives - 1);
        if (Lives <= 0)
        {
            Status = GameStatus.Over;
            UpdateBestScore();
            return;
        }

        _playerX = ViewWidth / 2;
        _invincibleTimer = InvincibleTime;
        for (int i = _bullets.Count - 1; i >= 0; i--)
        {
            if (!_bullets[i].FromPlayer)
            {
                _bullets.RemoveAt(i);
            }
        }
    }

    private void BuildWave()
    {
        _enemies.Clear();
        for (int row = 0; row < Rows; row++)
        {
            for (int column = 0; column < Columns; column++)
            {
                _enemies.Add(new Enemy
                {
                    Row = row,
                    Column = column,
                    X = BaseX + column * Spacing,
                    Y = TopY + row * RowHeight,
                    FireCooldown = 0.4
                });
            }
        }
    }

    private double DiveSpeed => 150 + Level * 15;

    private int AliveCount()
    {
        int count = 0;
        for (int i = 0; i < _enemies.Count; i++)
        {
            if (_enemies[i].Alive)
            {
                count++;
            }
        }

        return count;
    }

    private void SpawnBurst(double x, double y, int kind)
    {
        for (int i = 0; i < 7; i++)
        {
            _particles.Add(new Particle
            {
                X = x,
                Y = y,
                VX = (_random.NextDouble() - 0.5) * 220,
                VY = (_random.NextDouble() - 0.5) * 220,
                Life = 0.35 + _random.NextDouble() * 0.25,
                Kind = kind
            });
        }

        if (_particles.Count > 180)
        {
            _particles.RemoveRange(0, _particles.Count - 180);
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
