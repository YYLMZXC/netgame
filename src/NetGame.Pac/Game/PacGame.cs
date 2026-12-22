namespace NetGame.Pac.Game;

/// <summary>
/// 霓虹吃豆人的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 19×15 的迷宫按格子推进，吃掉豆子得分、吃掉能量豆进入追猎状态；
/// 四只幽灵各自按不同策略追击，被吃掉后回出生点复活；吃光豆子过关。
/// </summary>
public sealed class PacGame
{
    public const int Width = 19;
    public const int Height = 15;
    public const double StepSeconds = 1.0 / 60.0;
    public const int InitialLives = 3;

    private const double FrightenedSeconds = 7.0;
    private const double RespawnSeconds = 3.0;
    private const double CollisionDistance = 0.36;
    private const double ChaseSeconds = 7.0;
    private const double ScatterSeconds = 6.0;

    private static readonly string[] Maze =
    {
        "###################",
        "#........#........#",
        "#o##.###.#.###.##o#",
        "#.................#",
        "#.##.#.#####.#.##.#",
        "#....#...#...#....#",
        "####.###.#.###.####",
        "#......#...#......#",
        "####.#.#####.#.####",
        "#....#...#...#....#",
        "#.##.#.#####.#.##.#",
        "#o.......P.......o#",
        "#.###.###.#.###.###",
        "#.................#",
        "###################"
    };

    private static readonly Direction[] AllDirections =
    {
        Direction.Up, Direction.Left, Direction.Down, Direction.Right
    };

    private static readonly (int X, int Y)[] Corners = { (1, 1), (17, 1), (1, 13), (17, 13) };

    private readonly bool[] _walls = new bool[Width * Height];
    private readonly bool[] _powerMap = new bool[Width * Height];
    private readonly bool[] _pellets = new bool[Width * Height];
    private readonly Ghost[] _ghosts =
    {
        new(GhostKind.Chaser, 1, 1),
        new(GhostKind.Ambusher, 17, 1),
        new(GhostKind.Flanker, 1, 13),
        new(GhostKind.Wanderer, 17, 13)
    };

    private Direction _wanted = Direction.None;
    private int _playerSpawnX = 9;
    private int _playerSpawnY = 11;
    private int _pelletsLeft;
    private int _ghostChain;
    private double _time;
    private double _modeTimer = ChaseSeconds;
    private bool _scatter;

    private readonly string[] _maze;

    public PacGame(string[]? maze = null)
    {
        _maze = maze is { Length: > 0 } ? maze : Maze;
        LoadMaze();
        ResetPositions();
        Status = GameStatus.Ready;
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public int Lives { get; private set; } = InitialLives;
    public int Level { get; private set; } = 1;
    public int PelletsLeft => _pelletsLeft;
    public Actor Player { get; } = new();
    public IReadOnlyList<Ghost> Ghosts => _ghosts;

    public double PlayerSpeed => Math.Min(7.2, 5.6 + (Level - 1) * 0.2);
    public double GhostSpeed => Math.Min(7.0, 3.9 + (Level - 1) * 0.26);

    /// <summary>幽灵当前是否处于散步（各自回窝）阶段。</summary>
    public bool IsScatter => _scatter;

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public bool IsWall(int x, int y)
    {
        if (x < 0 || y < 0 || x >= Width || y >= Height)
        {
            return true;
        }

        return _walls[y * Width + x];
    }

    public bool HasPellet(int x, int y)
    {
        if (x < 0 || y < 0 || x >= Width || y >= Height)
        {
            return false;
        }

        return _pellets[y * Width + x];
    }

    public bool IsPowerPellet(int x, int y)
    {
        if (x < 0 || y < 0 || x >= Width || y >= Height)
        {
            return false;
        }

        return _powerMap[y * Width + x];
    }

    /// <summary>开局：清空分数与生命，回到第一关。</summary>
    public void Start()
    {
        Score = 0;
        Lives = InitialLives;
        Level = 1;
        LoadMaze();
        ResetPositions();
        Status = GameStatus.Running;
    }

    /// <summary>过关后进入下一关：重铺豆子，幽灵更快。</summary>
    public void NextLevel()
    {
        if (Status != GameStatus.LevelClear)
        {
            return;
        }

        Level++;
        LoadMaze();
        ResetPositions();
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

    /// <summary>设置想要前进的方向：到格子中心时生效，反向则立即掉头。</summary>
    public void SetDirection(Direction direction)
    {
        if (direction == Direction.None || Status != GameStatus.Running)
        {
            return;
        }

        _wanted = direction;

        if (Player.Direction == Direction.None)
        {
            if (CanWalk(Player.TileX, Player.TileY, direction))
            {
                Player.Direction = direction;
            }

            return;
        }

        if (direction == Opposite(Player.Direction) && Player.Progress > 0.05)
        {
            Player.TileX += Actor.OffsetX(Player.Direction);
            Player.TileY += Actor.OffsetY(Player.Direction);
            Player.Progress = 1 - Player.Progress;
            Player.Direction = direction;
        }
    }

    public void Update(double dt)
    {
        if (dt <= 0 || Status != GameStatus.Running)
        {
            return;
        }

        _time += dt;
        _modeTimer -= dt;
        if (_modeTimer <= 0)
        {
            _scatter = !_scatter;
            _modeTimer = _scatter ? ScatterSeconds : ChaseSeconds;
        }

        UpdatePlayer(dt);
        if (Status != GameStatus.Running)
        {
            return;
        }

        UpdateGhosts(dt);
        CheckCollisions();
    }

    private void UpdatePlayer(double dt)
    {
        if (Player.Direction == Direction.None)
        {
            if (_wanted != Direction.None && CanWalk(Player.TileX, Player.TileY, _wanted))
            {
                Player.Direction = _wanted;
            }
            else
            {
                return;
            }
        }

        Player.Progress += PlayerSpeed * dt;

        int guard = 0;
        while (Player.Progress >= 1 && guard++ < 8)
        {
            Player.TileX += Actor.OffsetX(Player.Direction);
            Player.TileY += Actor.OffsetY(Player.Direction);
            Player.Progress -= 1;

            EatAt(Player.TileX, Player.TileY);
            if (Status != GameStatus.Running)
            {
                Player.Progress = 0;
                return;
            }

            if (_wanted != Direction.None && CanWalk(Player.TileX, Player.TileY, _wanted))
            {
                Player.Direction = _wanted;
            }

            if (!CanWalk(Player.TileX, Player.TileY, Player.Direction))
            {
                Player.Direction = Direction.None;
                Player.Progress = 0;
                return;
            }
        }
    }

    private void UpdateGhosts(double dt)
    {
        foreach (Ghost ghost in _ghosts)
        {
            if (ghost.RespawnTimer > 0)
            {
                ghost.RespawnTimer -= dt;
                if (ghost.RespawnTimer <= 0)
                {
                    ghost.RespawnTimer = 0;
                    ghost.Frightened = false;
                    ghost.FrightenedTimer = 0;
                    ghost.Body.TileX = ghost.SpawnX;
                    ghost.Body.TileY = ghost.SpawnY;
                    ghost.Body.Progress = 0;
                    ghost.Body.Direction = Direction.None;
                    ChooseGhostDirection(ghost);
                }

                continue;
            }

            if (ghost.Frightened)
            {
                ghost.FrightenedTimer -= dt;
                if (ghost.FrightenedTimer <= 0)
                {
                    ghost.Frightened = false;
                    ghost.FrightenedTimer = 0;
                }
            }

            if (ghost.Body.Direction == Direction.None)
            {
                ChooseGhostDirection(ghost);
                if (ghost.Body.Direction == Direction.None)
                {
                    continue;
                }
            }

            double speed = ghost.Frightened ? GhostSpeed * 0.55 : GhostSpeed;
            ghost.Body.Progress += speed * dt;

            int guard = 0;
            while (ghost.Body.Progress >= 1 && guard++ < 8)
            {
                ghost.Body.TileX += Actor.OffsetX(ghost.Body.Direction);
                ghost.Body.TileY += Actor.OffsetY(ghost.Body.Direction);
                ghost.Body.Progress -= 1;

                ChooseGhostDirection(ghost);
                if (ghost.Body.Direction == Direction.None)
                {
                    ghost.Body.Progress = 0;
                    break;
                }
            }
        }
    }

    private void ChooseGhostDirection(Ghost ghost)
    {
        int tileX = ghost.Body.TileX;
        int tileY = ghost.Body.TileY;
        Direction reverse = Opposite(ghost.Body.Direction);

        var options = new List<Direction>(4);
        foreach (Direction direction in AllDirections)
        {
            if (!CanWalk(tileX, tileY, direction))
            {
                continue;
            }

            if (direction == reverse)
            {
                continue;
            }

            options.Add(direction);
        }

        if (options.Count == 0)
        {
            if (ghost.Body.Direction != Direction.None && CanWalk(tileX, tileY, reverse))
            {
                options.Add(reverse);
            }
            else
            {
                ghost.Body.Direction = Direction.None;
                return;
            }
        }

        if (ghost.Frightened)
        {
            Direction away = options[0];
            double farthest = -1;
            foreach (Direction direction in options)
            {
                double nx = tileX + Actor.OffsetX(direction);
                double ny = tileY + Actor.OffsetY(direction);
                double distance = Dist2(nx, ny, Player.X, Player.Y);
                if (distance > farthest)
                {
                    farthest = distance;
                    away = direction;
                }
            }

            ghost.Body.Direction = away;
            return;
        }

        (double targetX, double targetY) = GhostTarget(ghost);

        Direction chosen = options[0];
        double best = double.MaxValue;
        foreach (Direction direction in options)
        {
            double nx = tileX + Actor.OffsetX(direction);
            double ny = tileY + Actor.OffsetY(direction);
            double distance = Dist2(nx, ny, targetX, targetY);
            if (distance < best)
            {
                best = distance;
                chosen = direction;
            }
        }

        ghost.Body.Direction = chosen;
    }

    private (double X, double Y) GhostTarget(Ghost ghost)
    {
        double playerX = Player.TileX;
        double playerY = Player.TileY;

        if (_scatter)
        {
            return (ghost.SpawnX, ghost.SpawnY);
        }

        switch (ghost.Kind)
        {
            case GhostKind.Ambusher:
                return (playerX + Actor.OffsetX(Player.Direction) * 4,
                        playerY + Actor.OffsetY(Player.Direction) * 4);

            case GhostKind.Flanker:
                {
                    double pivotX = playerX + Actor.OffsetX(Player.Direction) * 2;
                    double pivotY = playerY + Actor.OffsetY(Player.Direction) * 2;
                    Ghost chaser = _ghosts[0];
                    return (pivotX + (pivotX - chaser.Body.TileX), pivotY + (pivotY - chaser.Body.TileY));
                }

            case GhostKind.Wanderer:
                {
                    int phase = (int)(_time / 5) % Corners.Length;
                    return (Corners[phase].X, Corners[phase].Y);
                }

            default:
                return (playerX, playerY);
        }
    }

    private void EatAt(int x, int y)
    {
        int index = y * Width + x;
        if (!_pellets[index])
        {
            return;
        }

        _pellets[index] = false;
        _pelletsLeft--;
        bool power = _powerMap[index];
        AddScore(power ? 50 : 10);

        if (power)
        {
            _ghostChain = 0;
            foreach (Ghost ghost in _ghosts)
            {
                if (ghost.Hidden)
                {
                    continue;
                }

                ghost.Frightened = true;
                ghost.FrightenedTimer = FrightenedSeconds;
            }
        }

        if (_pelletsLeft <= 0)
        {
            Status = GameStatus.LevelClear;
        }
    }

    private void CheckCollisions()
    {
        foreach (Ghost ghost in _ghosts)
        {
            if (ghost.Hidden)
            {
                continue;
            }

            double dx = ghost.X - Player.X;
            double dy = ghost.Y - Player.Y;
            if (dx * dx + dy * dy > CollisionDistance)
            {
                continue;
            }

            if (ghost.Frightened)
            {
                EatGhost(ghost);
                continue;
            }

            LoseLife();
            return;
        }
    }

    private void EatGhost(Ghost ghost)
    {
        int points = 200 << Math.Min(_ghostChain, 3);
        _ghostChain++;
        AddScore(points);

        ghost.Frightened = false;
        ghost.FrightenedTimer = 0;
        ghost.RespawnTimer = RespawnSeconds;
        ghost.Body.Progress = 0;
        ghost.Body.Direction = Direction.None;
    }

    private void LoseLife()
    {
        Lives--;
        if (Lives <= 0)
        {
            Lives = 0;
            Status = GameStatus.Over;
            return;
        }

        ResetPositions();
    }

    private void AddScore(int points)
    {
        Score += points;
        if (Score > BestScore)
        {
            BestScore = Score;
        }
    }

    private void LoadMaze()
    {
        int pellets = 0;

        for (int y = 0; y < Height; y++)
        {
            string row = _maze[y];
            for (int x = 0; x < Width; x++)
            {
                char tile = x < row.Length ? row[x] : '#';
                int index = y * Width + x;

                _walls[index] = tile == '#';

                bool pellet = tile == '.' || tile == 'o';
                _pellets[index] = pellet;
                _powerMap[index] = tile == 'o';

                if (pellet)
                {
                    pellets++;
                }

                if (tile == 'P')
                {
                    _playerSpawnX = x;
                    _playerSpawnY = y;
                }
            }
        }

        _pelletsLeft = pellets;
    }

    private void ResetPositions()
    {
        Player.TileX = _playerSpawnX;
        Player.TileY = _playerSpawnY;
        Player.Progress = 0;
        Player.Direction = Direction.None;
        _wanted = Direction.None;
        _ghostChain = 0;
        _scatter = false;
        _modeTimer = ChaseSeconds;

        foreach (Ghost ghost in _ghosts)
        {
            ghost.Body.TileX = ghost.SpawnX;
            ghost.Body.TileY = ghost.SpawnY;
            ghost.Body.Progress = 0;
            ghost.Body.Direction = Direction.None;
            ghost.Frightened = false;
            ghost.FrightenedTimer = 0;
            ghost.RespawnTimer = 0;
            ChooseGhostDirection(ghost);
        }
    }

    private bool CanWalk(int x, int y, Direction direction)
    {
        if (direction == Direction.None)
        {
            return false;
        }

        return !IsWall(x + Actor.OffsetX(direction), y + Actor.OffsetY(direction));
    }

    private static Direction Opposite(Direction direction) => direction switch
    {
        Direction.Up => Direction.Down,
        Direction.Down => Direction.Up,
        Direction.Left => Direction.Right,
        Direction.Right => Direction.Left,
        _ => Direction.None
    };

    private static double Dist2(double ax, double ay, double bx, double by)
    {
        double dx = ax - bx;
        double dy = ay - by;
        return dx * dx + dy * dy;
    }
}
