namespace NetGame.Asteroids.Game;

/// <summary>霓虹小行星状态。</summary>
public enum AsteroidsStatus
{
    Ready,
    Playing,
    Paused,
    Over
}

/// <summary>一颗飞行中的子弹。</summary>
public readonly record struct AsteroidBullet(float X, float Y, float Vx, float Vy, float Life);

/// <summary>一颗小行星，Size 2 为大、1 为中、0 为小。</summary>
public sealed class Asteroid
{
    public float X { get; internal set; }
    public float Y { get; internal set; }
    public float Vx { get; internal set; }
    public float Vy { get; internal set; }
    public float Radius { get; internal set; }
    public int Size { get; internal set; }
    public float Rotation { get; internal set; }
    public float RotationSpeed { get; internal set; }
    public int ShapeSeed { get; internal set; }
}

/// <summary>
/// 霓虹小行星规则引擎：飞船可旋转、推进、开火，空间左右上下环绕；
/// 子弹击中小行星会按大/中/小分裂并计分，清空一波进入下一波；
/// 飞船撞上小行星损失一条命并有短暂无敌，三条命用尽结束。纯 C# 实现。
/// </summary>
public sealed class AsteroidsGame
{
    public const float BoardWidth = 560f;
    public const float BoardHeight = 420f;
    public const float ShipRadius = 12f;
    public const float BulletSpeed = 420f;
    public const float BulletLife = 1.1f;
    public const float FireCooldown = 0.2f;
    public const float ThrustAccel = 240f;
    public const float TurnSpeed = 3.8f;
    public const float MaxSpeed = 330f;
    public const float ShipDrag = 0.45f;
    public const float InvulnerableTime = 2f;
    public const int MaxBullets = 6;
    public const int StartLives = 3;

    private readonly Random _random;
    private readonly List<AsteroidBullet> _bullets = new();
    private readonly List<Asteroid> _asteroids = new();
    private bool _leftDown;
    private bool _rightDown;
    private bool _thrustDown;
    private bool _fireDown;
    private float _cooldown;

    public AsteroidsGame()
        : this(Environment.TickCount)
    {
    }

    public AsteroidsGame(int seed)
    {
        _random = new Random(seed);
    }

    public AsteroidsStatus Status { get; private set; } = AsteroidsStatus.Ready;
    public int Score { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public int Lives { get; private set; } = StartLives;
    public int Level { get; private set; } = 1;
    public float ShipX { get; private set; }
    public float ShipY { get; private set; }
    public float ShipAngle { get; private set; }
    public float ShipVx { get; private set; }
    public float ShipVy { get; private set; }
    public float Invulnerable { get; private set; }
    public IReadOnlyList<AsteroidBullet> Bullets => _bullets;
    public IReadOnlyList<Asteroid> Asteroids => _asteroids;
    public bool IsThrusting => _thrustDown;
    public float ShipSpeed => MathF.Sqrt(ShipVx * ShipVx + ShipVy * ShipVy);

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        Score = 0;
        Lives = StartLives;
        Level = 1;
        ShipX = BoardWidth / 2f;
        ShipY = BoardHeight / 2f;
        ShipAngle = -MathF.PI / 2f;
        ShipVx = 0f;
        ShipVy = 0f;
        Invulnerable = 1.5f;
        _cooldown = 0f;
        _leftDown = _rightDown = _thrustDown = _fireDown = false;
        _bullets.Clear();
        _asteroids.Clear();
        IsNewBest = false;
        SpawnWave(4);
        Status = AsteroidsStatus.Playing;
    }

    public void Pause()
    {
        if (Status == AsteroidsStatus.Playing)
        {
            Status = AsteroidsStatus.Paused;
            _leftDown = _rightDown = _thrustDown = _fireDown = false;
        }
    }

    public void Resume()
    {
        if (Status == AsteroidsStatus.Paused)
        {
            Status = AsteroidsStatus.Playing;
        }
    }

    public void SetLeft(bool down) => _leftDown = down;
    public void SetRight(bool down) => _rightDown = down;
    public void SetThrust(bool down) => _thrustDown = down;
    public void SetFire(bool down) => _fireDown = down;

    public void ResetInputs()
    {
        _leftDown = false;
        _rightDown = false;
        _thrustDown = false;
        _fireDown = false;
    }

    /// <summary>立即尝试开火一次（用于点击开火按钮），返回是否成功发射。</summary>
    public bool ShootNow()
    {
        return Status == AsteroidsStatus.Playing && TryFire();
    }

    public void Update(float dt)
    {
        if (Status != AsteroidsStatus.Playing || dt <= 0f)
        {
            return;
        }

        dt = Math.Min(dt, 0.05f);
        Invulnerable = MathF.Max(0f, Invulnerable - dt);
        _cooldown = MathF.Max(0f, _cooldown - dt);

        if (_leftDown) ShipAngle -= TurnSpeed * dt;
        if (_rightDown) ShipAngle += TurnSpeed * dt;

        if (_thrustDown)
        {
            ShipVx += MathF.Cos(ShipAngle) * ThrustAccel * dt;
            ShipVy += MathF.Sin(ShipAngle) * ThrustAccel * dt;
        }

        float damp = MathF.Exp(-ShipDrag * dt);
        ShipVx *= damp;
        ShipVy *= damp;
        float speedSq = ShipVx * ShipVx + ShipVy * ShipVy;
        if (speedSq > MaxSpeed * MaxSpeed)
        {
            float factor = MaxSpeed / MathF.Sqrt(speedSq);
            ShipVx *= factor;
            ShipVy *= factor;
        }

        ShipX = Wrap(ShipX + ShipVx * dt, BoardWidth);
        ShipY = Wrap(ShipY + ShipVy * dt, BoardHeight);

        if (_fireDown)
        {
            TryFire();
        }

        for (int i = _bullets.Count - 1; i >= 0; i--)
        {
            AsteroidBullet bullet = _bullets[i];
            float life = bullet.Life - dt;
            if (life <= 0f)
            {
                _bullets.RemoveAt(i);
                continue;
            }

            _bullets[i] = bullet with
            {
                X = Wrap(bullet.X + bullet.Vx * dt, BoardWidth),
                Y = Wrap(bullet.Y + bullet.Vy * dt, BoardHeight),
                Life = life
            };
        }

        foreach (Asteroid asteroid in _asteroids)
        {
            asteroid.X = Wrap(asteroid.X + asteroid.Vx * dt, BoardWidth);
            asteroid.Y = Wrap(asteroid.Y + asteroid.Vy * dt, BoardHeight);
            asteroid.Rotation += asteroid.RotationSpeed * dt;
        }

        for (int i = _bullets.Count - 1; i >= 0; i--)
        {
            AsteroidBullet bullet = _bullets[i];
            for (int j = _asteroids.Count - 1; j >= 0; j--)
            {
                Asteroid asteroid = _asteroids[j];
                float dx = bullet.X - asteroid.X;
                float dy = bullet.Y - asteroid.Y;
                float hitRadius = asteroid.Radius + 3f;
                if (dx * dx + dy * dy <= hitRadius * hitRadius)
                {
                    _bullets.RemoveAt(i);
                    HitAsteroid(j);
                    break;
                }
            }
        }

        if (Invulnerable <= 0f)
        {
            for (int i = _asteroids.Count - 1; i >= 0; i--)
            {
                Asteroid asteroid = _asteroids[i];
                float dx = ShipX - asteroid.X;
                float dy = ShipY - asteroid.Y;
                float hitRadius = ShipRadius + asteroid.Radius;
                if (dx * dx + dy * dy <= hitRadius * hitRadius)
                {
                    OnShipHit();
                    break;
                }
            }
        }

        if (Status == AsteroidsStatus.Playing && _asteroids.Count == 0)
        {
            NextWave();
        }
    }

    private bool TryFire()
    {
        if (_cooldown > 0f || _bullets.Count >= MaxBullets)
        {
            return false;
        }

        float dirX = MathF.Cos(ShipAngle);
        float dirY = MathF.Sin(ShipAngle);
        float x = Wrap(ShipX + dirX * ShipRadius, BoardWidth);
        float y = Wrap(ShipY + dirY * ShipRadius, BoardHeight);
        _bullets.Add(new AsteroidBullet(
            x,
            y,
            ShipVx + dirX * BulletSpeed,
            ShipVy + dirY * BulletSpeed,
            BulletLife));
        _cooldown = FireCooldown;
        return true;
    }

    private void HitAsteroid(int index)
    {
        Asteroid asteroid = _asteroids[index];
        _asteroids.RemoveAt(index);

        int points = asteroid.Size switch
        {
            2 => 20,
            1 => 50,
            _ => 100
        };
        Score += points;

        if (asteroid.Size <= 0)
        {
            return;
        }

        int childSize = asteroid.Size - 1;
        float childRadius = childSize == 1 ? 20f : 12f;
        float baseAngle = _random.NextSingle() * MathF.PI * 2f;

        for (int k = 0; k < 2; k++)
        {
            float angle = baseAngle + k * MathF.PI + (_random.NextSingle() - 0.5f) * 0.9f;
            float speed = 55f + _random.NextSingle() * 60f;
            _asteroids.Add(new Asteroid
            {
                X = asteroid.X,
                Y = asteroid.Y,
                Vx = asteroid.Vx * 0.5f + MathF.Cos(angle) * speed,
                Vy = asteroid.Vy * 0.5f + MathF.Sin(angle) * speed,
                Radius = childRadius,
                Size = childSize,
                Rotation = _random.NextSingle() * MathF.PI * 2f,
                RotationSpeed = (_random.NextSingle() - 0.5f) * 3.2f,
                ShapeSeed = _random.Next()
            });
        }
    }

    private void OnShipHit()
    {
        Lives--;
        if (Lives <= 0)
        {
            Lives = 0;
            Status = AsteroidsStatus.Over;
            ResetInputs();
            if (Score > Best)
            {
                Best = Score;
                IsNewBest = true;
            }

            return;
        }

        ShipX = BoardWidth / 2f;
        ShipY = BoardHeight / 2f;
        ShipVx = 0f;
        ShipVy = 0f;
        ShipAngle = -MathF.PI / 2f;
        Invulnerable = InvulnerableTime;
        _cooldown = 0.5f;
    }

    private void NextWave()
    {
        Level++;
        Score += 100 * (Level - 1);
        SpawnWave(Math.Min(8, 3 + Level));
    }

    private void SpawnWave(int count)
    {
        for (int i = 0; i < count; i++)
        {
            float x = 0f;
            float y = 0f;
            for (int attempt = 0; attempt < 24; attempt++)
            {
                x = _random.NextSingle() * BoardWidth;
                y = _random.NextSingle() * BoardHeight;
                float dx = x - ShipX;
                float dy = y - ShipY;
                if (dx * dx + dy * dy > 110f * 110f)
                {
                    break;
                }
            }

            float angle = _random.NextSingle() * MathF.PI * 2f;
            float speed = 35f + Level * 6f + _random.NextSingle() * 30f;
            _asteroids.Add(new Asteroid
            {
                X = x,
                Y = y,
                Vx = MathF.Cos(angle) * speed,
                Vy = MathF.Sin(angle) * speed,
                Radius = 32f,
                Size = 2,
                Rotation = _random.NextSingle() * MathF.PI * 2f,
                RotationSpeed = (_random.NextSingle() - 0.5f) * 2f,
                ShapeSeed = _random.Next()
            });
        }
    }

    private static float Wrap(float value, float max)
    {
        value %= max;
        if (value < 0f) value += max;
        return value;
    }
}
