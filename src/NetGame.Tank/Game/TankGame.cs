namespace NetGame.Tank.Game;

/// <summary>
/// 坦克大战的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 13×12 的格子地图，砖墙可打穿、钢墙挡弹；守住底部的基地、清光一波敌人即过关。
/// 玩家与敌人都是轴对齐移动，炮弹用逐步推进避免穿墙。
/// </summary>
public sealed class TankGame
{
    public const double ViewWidth = 416;
    public const double ViewHeight = 384;
    public const double CellSize = 32;
    public const int Columns = 13;
    public const int Rows = 12;
    public const int StartLives = 3;
    public const double StepSeconds = 1.0 / 60.0;

    private const double TankHalf = 13;
    private const double PlayerSpeed = 96;
    private const double EnemySpeed = 46;
    private const double ShellSpeed = 320;
    private const double PlayerFireCooldown = 0.35;
    private const double BaseCol = 6;
    private const double BaseRow = 11;
    private const int MaxEnemiesOnField = 3;

    private readonly Random _random;
    private readonly int[] _tiles = new int[Columns * Rows];
    private readonly List<Tank> _enemies = new List<Tank>();
    private readonly List<Shell> _shells = new List<Shell>();
    private readonly List<Particle> _particles = new List<Particle>();
    private readonly (double X, double Y)[] _spawnPoints =
    {
        (CellSize * 0 + CellSize / 2, CellSize / 2),
        (CellSize * 9 + CellSize / 2, CellSize / 2),
        (CellSize * 12 + CellSize / 2, CellSize / 2)
    };

    private int _spawnRemaining;
    private int _spawnIndex;
    private double _spawnTimer;
    private bool _baseAlive = true;
    private int _baseHp = 3;

    public TankGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        BuildMap();
        Player = new Tank
        {
            X = CellSize * 2 + CellSize / 2,
            Y = CellSize * 11 + CellSize / 2,
            IsPlayer = true
        };
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public int Lives { get; private set; } = StartLives;
    public int Level { get; private set; } = 1;
    public bool BaseAlive => _baseAlive;
    public string OverReason { get; private set; } = string.Empty;
    public int EnemiesRemaining => _spawnRemaining + AliveEnemies();
    public Tank Player { get; }
    public IReadOnlyList<Tank> Enemies => _enemies;
    public IReadOnlyList<Shell> Shells => _shells;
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
        _shells.Clear();
        _particles.Clear();
        _enemies.Clear();
        Score = 0;
        Lives = StartLives;
        Level = 1;
        _baseAlive = true;
        _baseHp = 3;
        OverReason = string.Empty;
        BuildMap();
        ResetPlayer();
        Player.Invincible = 1.5;
        StartWave();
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

    public int GetTile(int col, int row)
    {
        if (col < 0 || col >= Columns || row < 0 || row >= Rows)
        {
            return (int)TileKind.Steel;
        }

        return _tiles[row * Columns + col];
    }

    public void Update(PlayerInput input, double dt)
    {
        if (Status != GameStatus.Running || dt <= 0)
        {
            return;
        }

        UpdatePlayer(input, dt);
        UpdateEnemies(dt);
        UpdateShells(dt);
        UpdateParticles(dt);
        UpdateSpawn(dt);

        if (Status == GameStatus.Running && _spawnRemaining == 0 && AliveEnemies() == 0)
        {
            Level++;
            Score += 300;
            UpdateBestScore();
            BuildMap();
            _baseAlive = true;
            _baseHp = 3;
            ResetPlayer();
            Player.Invincible = 1.5;
            _shells.Clear();
            StartWave();
        }
    }

    private void StartWave()
    {
        _spawnRemaining = 5 + Level * 2;
        _spawnTimer = 1.2;
        _spawnIndex = 0;
    }

    private void UpdatePlayer(PlayerInput input, double dt)
    {
        Player.Invincible = Math.Max(0, Player.Invincible - dt);
        Player.FireCooldown = Math.Max(0, Player.FireCooldown - dt);

        Direction? dir = null;
        if (input.Up)
        {
            dir = Direction.Up;
        }
        else if (input.Down)
        {
            dir = Direction.Down;
        }
        else if (input.Left)
        {
            dir = Direction.Left;
        }
        else if (input.Right)
        {
            dir = Direction.Right;
        }

        if (dir.HasValue)
        {
            MoveTank(Player, dir.Value, PlayerSpeed * dt);
        }

        if (!input.Fire || Player.FireCooldown > 0)
        {
            return;
        }

        int active = 0;
        for (int i = 0; i < _shells.Count; i++)
        {
            if (_shells[i].FromPlayer)
            {
                active++;
            }
        }

        if (active > 0)
        {
            return;
        }

        Fire(Player, true);
        Player.FireCooldown = PlayerFireCooldown;
    }

    private void UpdateEnemies(double dt)
    {
        for (int i = 0; i < _enemies.Count; i++)
        {
            Tank enemy = _enemies[i];
            if (!enemy.Alive)
            {
                continue;
            }

            enemy.MoveTimer -= dt;
            enemy.FireCooldown -= dt;

            bool moved = MoveTank(enemy, enemy.Dir, EnemySpeed * dt);
            if (!moved || enemy.MoveTimer <= 0)
            {
                enemy.Dir = ChooseEnemyDirection(enemy);
                enemy.MoveTimer = 0.6 + _random.NextDouble() * 1.1;
            }

            if (enemy.FireCooldown > 0 || !ShouldEnemyFire(enemy))
            {
                continue;
            }

            int enemyShells = 0;
            for (int s = 0; s < _shells.Count; s++)
            {
                if (!_shells[s].FromPlayer)
                {
                    enemyShells++;
                }
            }

            if (enemyShells < 6)
            {
                Fire(enemy, false);
            }

            enemy.FireCooldown = 2.2 + _random.NextDouble() * 1.8;
        }
    }

    /// <summary>只有大致对准玩家或基地、或偶尔盲射时才开火，避免开局就乱轰基地。</summary>
    private bool ShouldEnemyFire(Tank enemy)
    {
        double dx = Player.X - enemy.X;
        double dy = Player.Y - enemy.Y;

        bool aimedHorizontally = Math.Abs(dy) < 22
            && ((enemy.Dir == Direction.Left && dx < 0) || (enemy.Dir == Direction.Right && dx > 0));
        bool aimedVertically = Math.Abs(dx) < 22
            && ((enemy.Dir == Direction.Up && dy < 0) || (enemy.Dir == Direction.Down && dy > 0));

        if (aimedHorizontally || aimedVertically)
        {
            return true;
        }

        double baseX = (BaseCol + 0.5) * CellSize;
        return enemy.Dir == Direction.Down && Math.Abs(enemy.X - baseX) < 16 && enemy.Y > 260
            && _random.NextDouble() < 0.15;
    }

    private Direction ChooseEnemyDirection(Tank enemy)
    {
        double roll = _random.NextDouble();
        Direction dir;
        if (roll < 0.45)
        {
            dir = Direction.Down;
        }
        else if (roll < 0.70)
        {
            dir = Direction.Left;
        }
        else if (roll < 0.95)
        {
            dir = Direction.Right;
        }
        else
        {
            dir = Direction.Up;
        }

        if (dir == enemy.Dir && _random.NextDouble() < 0.5)
        {
            dir = dir == Direction.Left ? Direction.Right : Direction.Left;
        }

        return dir;
    }

    private bool MoveTank(Tank tank, Direction dir, double distance)
    {
        tank.Dir = dir;
        double dx = 0;
        double dy = 0;
        switch (dir)
        {
            case Direction.Up:
                dy = -distance;
                break;
            case Direction.Down:
                dy = distance;
                break;
            case Direction.Left:
                dx = -distance;
                break;
            case Direction.Right:
                dx = distance;
                break;
        }

        bool moved = false;
        if (dx != 0 && CanPlace(tank.X + dx, tank.Y, tank))
        {
            tank.X += dx;
            moved = true;
        }

        if (dy != 0 && CanPlace(tank.X, tank.Y + dy, tank))
        {
            tank.Y += dy;
            moved = true;
        }

        return moved;
    }

    private bool CanPlace(double x, double y, Tank? ignore)
    {
        if (x - TankHalf < 0 || x + TankHalf > ViewWidth || y - TankHalf < 0 || y + TankHalf > ViewHeight)
        {
            return false;
        }

        int c0 = (int)Math.Floor((x - TankHalf) / CellSize);
        int c1 = (int)Math.Floor((x + TankHalf - 0.01) / CellSize);
        int r0 = (int)Math.Floor((y - TankHalf) / CellSize);
        int r1 = (int)Math.Floor((y + TankHalf - 0.01) / CellSize);

        for (int row = r0; row <= r1; row++)
        {
            for (int col = c0; col <= c1; col++)
            {
                if (GetTile(col, row) != (int)TileKind.Empty)
                {
                    return false;
                }
            }
        }

        if (ignore != Player && Overlaps(x, y, Player))
        {
            return false;
        }

        for (int i = 0; i < _enemies.Count; i++)
        {
            Tank enemy = _enemies[i];
            if (!enemy.Alive || ReferenceEquals(enemy, ignore))
            {
                continue;
            }

            if (Overlaps(x, y, enemy))
            {
                return false;
            }
        }

        return true;
    }

    private static bool Overlaps(double x, double y, Tank tank)
    {
        return Math.Abs(tank.X - x) < TankHalf * 2 - 2 && Math.Abs(tank.Y - y) < TankHalf * 2 - 2;
    }

    private void Fire(Tank tank, bool fromPlayer)
    {
        double dx = 0;
        double dy = 0;
        switch (tank.Dir)
        {
            case Direction.Up:
                dy = -1;
                break;
            case Direction.Down:
                dy = 1;
                break;
            case Direction.Left:
                dx = -1;
                break;
            case Direction.Right:
                dx = 1;
                break;
        }

        _shells.Add(new Shell
        {
            X = tank.X + dx * 18,
            Y = tank.Y + dy * 18,
            VX = dx * ShellSpeed,
            VY = dy * ShellSpeed,
            FromPlayer = fromPlayer
        });
    }

    private void UpdateShells(double dt)
    {
        for (int i = _shells.Count - 1; i >= 0; i--)
        {
            Shell shell = _shells[i];
            double travel = ShellSpeed * dt;
            int steps = (int)Math.Ceiling(travel / 6.0);
            double slice = dt / steps;
            bool removed = false;

            for (int step = 0; step < steps && !removed; step++)
            {
                shell.X += shell.VX * slice;
                shell.Y += shell.VY * slice;
                removed = ResolveShell(shell);
            }

            if (removed)
            {
                _shells.RemoveAt(i);
            }
        }
    }

    private bool ResolveShell(Shell shell)
    {
        if (shell.X < 0 || shell.X > ViewWidth || shell.Y < 0 || shell.Y > ViewHeight)
        {
            SpawnBurst(shell.X, shell.Y, 0);
            return true;
        }

        int col = (int)(shell.X / CellSize);
        int row = (int)(shell.Y / CellSize);
        int tile = GetTile(col, row);

        if (tile == (int)TileKind.Brick)
        {
            _tiles[row * Columns + col] = (int)TileKind.Empty;
            SpawnBurst(shell.X, shell.Y, 0);
            return true;
        }

        if (tile == (int)TileKind.Steel)
        {
            SpawnBurst(shell.X, shell.Y, 0);
            return true;
        }

        if (tile == (int)TileKind.Base)
        {
            if (!shell.FromPlayer)
            {
                // 基地能挨三发，前两发只掉防护。
                _baseHp--;
                SpawnBurst(shell.X, shell.Y, 1);
                if (_baseHp <= 0)
                {
                    DestroyBase();
                }
            }
            else
            {
                SpawnBurst(shell.X, shell.Y, 0);
            }

            return true;
        }

        if (shell.FromPlayer)
        {
            for (int i = 0; i < _enemies.Count; i++)
            {
                Tank enemy = _enemies[i];
                if (!enemy.Alive)
                {
                    continue;
                }

                if (Math.Abs(enemy.X - shell.X) < 16 && Math.Abs(enemy.Y - shell.Y) < 16)
                {
                    enemy.Alive = false;
                    Score += 100;
                    UpdateBestScore();
                    SpawnBurst(enemy.X, enemy.Y, 1);
                    return true;
                }
            }

            return false;
        }

        if (Player.Invincible > 0)
        {
            return Math.Abs(Player.X - shell.X) < 16 && Math.Abs(Player.Y - shell.Y) < 16;
        }

        if (Math.Abs(Player.X - shell.X) < 16 && Math.Abs(Player.Y - shell.Y) < 16)
        {
            HitPlayer();
            return true;
        }

        return false;
    }

    private void HitPlayer()
    {
        SpawnBurst(Player.X, Player.Y, 1);
        Lives = Math.Max(0, Lives - 1);
        if (Lives <= 0)
        {
            Status = GameStatus.Over;
            OverReason = "生命耗尽";
            UpdateBestScore();
            return;
        }

        ResetPlayer();
        Player.Invincible = 2.5;
    }

    private void DestroyBase()
    {
        if (!_baseAlive)
        {
            return;
        }

        _baseAlive = false;
        _tiles[(int)(BaseRow * Columns + BaseCol)] = (int)TileKind.Empty;
        SpawnBurst((BaseCol + 0.5) * CellSize, (BaseRow + 0.5) * CellSize, 1);
        Status = GameStatus.Over;
        OverReason = "基地被摧毁";
        UpdateBestScore();
    }

    private void UpdateSpawn(double dt)
    {
        if (_spawnRemaining <= 0 || AliveEnemies() >= MaxEnemiesOnField)
        {
            return;
        }

        _spawnTimer -= dt;
        if (_spawnTimer > 0)
        {
            return;
        }

        (double x, double y) = _spawnPoints[_spawnIndex % _spawnPoints.Length];
        if (!CanPlace(x, y, null))
        {
            _spawnTimer = 0.5;
            return;
        }

        _enemies.Add(new Tank
        {
            X = x,
            Y = y,
            Dir = Direction.Down,
            IsPlayer = false,
            FireCooldown = 0.8 + _random.NextDouble() * 0.8,
            MoveTimer = 0.5
        });

        _spawnRemaining--;
        _spawnIndex++;
        _spawnTimer = 2.0;
    }

    private int AliveEnemies()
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

    private void ResetPlayer()
    {
        Player.X = CellSize * 2 + CellSize / 2;
        Player.Y = CellSize * 11 + CellSize / 2;
        Player.Dir = Direction.Up;
        Player.Alive = true;
        Player.FireCooldown = 0;
    }

    private void BuildMap()
    {
        Array.Fill(_tiles, (int)TileKind.Empty);

        // 基地周围的砖墙
        SetBrick(5, 8);
        SetBrick(6, 8);
        SetBrick(7, 8);
        SetBrick(5, 9);
        SetBrick(6, 9);
        SetBrick(7, 9);
        SetBrick(5, 10);
        SetBrick(6, 10);
        SetBrick(7, 10);
        SetBrick(4, 11);
        SetBrick(5, 11);
        SetBrick(7, 11);
        SetBrick(8, 11);
        _tiles[(int)(BaseRow * Columns + BaseCol)] = (int)TileKind.Base;

        // 砖墙条
        for (int col = 2; col <= 4; col++)
        {
            SetBrick(col, 4);
            SetBrick(12 - col, 4);
        }

        for (int col = 2; col <= 3; col++)
        {
            SetBrick(col, 7);
            SetBrick(12 - col, 7);
        }

        // 竖向砖柱
        SetBrick(2, 2);
        SetBrick(10, 2);
        SetBrick(6, 2);
        SetBrick(2, 9);
        SetBrick(10, 9);

        // 钢墙
        SetSteel(4, 6);
        SetSteel(8, 6);
        SetSteel(6, 8);
    }

    private void SetBrick(int col, int row)
    {
        if (col >= 0 && col < Columns && row >= 0 && row < Rows)
        {
            _tiles[row * Columns + col] = (int)TileKind.Brick;
        }
    }

    private void SetSteel(int col, int row)
    {
        if (col >= 0 && col < Columns && row >= 0 && row < Rows)
        {
            _tiles[row * Columns + col] = (int)TileKind.Steel;
        }
    }

    private void SpawnBurst(double x, double y, int kind)
    {
        for (int i = 0; i < 6; i++)
        {
            _particles.Add(new Particle
            {
                X = x,
                Y = y,
                VX = (_random.NextDouble() - 0.5) * 200,
                VY = (_random.NextDouble() - 0.5) * 200,
                Life = 0.25 + _random.NextDouble() * 0.3,
                Kind = kind
            });
        }

        if (_particles.Count > 160)
        {
            _particles.RemoveRange(0, _particles.Count - 160);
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

            particle.VY += 300 * dt;
            particle.X += particle.VX * dt;
            particle.Y += particle.VY * dt;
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
