namespace NetGame.Bubble.Game;

/// <summary>
/// 泡泡龙的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 六边形错位网格（奇数列右移半个泡泡），泡泡沿瞄准角飞行、撞墙反弹，
/// 黏住后同色三连爆破，悬空泡泡掉落，连续若干发没爆破则顶部压下一排。
/// </summary>
public sealed class BubbleGame
{
    public const double ViewWidth = 384;
    public const double ViewHeight = 512;
    public const int Columns = 12;
    public const int Rows = 16;
    public const double Radius = 16;
    public const double RowHeight = 27.7128;
    public const double ShooterX = ViewWidth / 2;
    public const double ShooterY = 470;
    public const double ProjectileSpeed = 640;
    public const int PushThreshold = 8;
    public const int StartRows = 5;
    public const double StepSeconds = 1.0 / 60.0;

    private readonly Random _random;
    private readonly int[] _colors = new int[Columns * Rows];
    private readonly List<Spark> _sparks = new List<Spark>();

    private Projectile? _projectile;
    private double _aim = -Math.PI / 2;
    private int _currentColor;
    private int _nextColor;
    private int _shotsSincePop;

    public BubbleGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        for (int i = 0; i < _colors.Length; i++)
        {
            _colors[i] = -1;
        }

        _currentColor = _random.Next(0, 4);
        _nextColor = _random.Next(0, 4);
        BuildLevel();
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int BestScore { get; private set; }
    public int Level { get; private set; } = 1;
    public int CurrentColor => _currentColor;
    public int NextColor => _nextColor;
    public double AimAngle => _aim;
    public Projectile? Projectile => _projectile;
    public IReadOnlyList<Spark> Sparks => _sparks;
    public int ShotsLeft => Math.Max(0, PushThreshold - _shotsSincePop);
    public int ColorCount => Math.Min(4 + (Level - 1) / 2, 6);

    public void SetBestScore(int value)
    {
        if (value > BestScore)
        {
            BestScore = value;
        }
    }

    public void Start()
    {
        for (int i = 0; i < _colors.Length; i++)
        {
            _colors[i] = -1;
        }

        _sparks.Clear();
        _projectile = null;
        Score = 0;
        Level = 1;
        _shotsSincePop = 0;
        _aim = -Math.PI / 2;
        _currentColor = _random.Next(0, 4);
        _nextColor = _random.Next(0, 4);
        BuildLevel();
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

    /// <summary>用瞄准点（世界坐标）设置发射角度，限制在上半球。</summary>
    public void SetAim(double x, double y)
    {
        double dx = x - ShooterX;
        double dy = y - ShooterY;
        if (Math.Abs(dx) < 0.001 && dy > 0)
        {
            return;
        }

        double angle = Math.Atan2(dy, dx);
        if (angle > -0.12)
        {
            angle = -0.12;
        }
        else if (angle < -Math.PI + 0.12)
        {
            angle = -Math.PI + 0.12;
        }

        _aim = angle;
    }

    /// <summary>键盘微调瞄准角。</summary>
    public void NudgeAim(double delta)
    {
        double angle = Math.Clamp(_aim + delta, -Math.PI + 0.12, -0.12);
        _aim = angle;
    }

    public bool Shoot()
    {
        if (Status != GameStatus.Running || _projectile is not null)
        {
            return false;
        }

        _projectile = new Projectile
        {
            X = ShooterX,
            Y = ShooterY,
            VX = Math.Cos(_aim) * ProjectileSpeed,
            VY = Math.Sin(_aim) * ProjectileSpeed,
            Color = _currentColor
        };

        _currentColor = _nextColor;
        _nextColor = _random.Next(0, ColorCount);
        return true;
    }

    public void Update(double dt)
    {
        if (dt <= 0)
        {
            return;
        }

        UpdateSparks(dt);
        if (Status != GameStatus.Running || _projectile is null)
        {
            return;
        }

        Projectile projectile = _projectile;
        int steps = (int)Math.Ceiling(ProjectileSpeed * dt / 5.0);
        if (steps < 1)
        {
            steps = 1;
        }

        double slice = dt / steps;
        for (int i = 0; i < steps; i++)
        {
            projectile.X += projectile.VX * slice;
            projectile.Y += projectile.VY * slice;

            if (projectile.X - Radius < 0 && projectile.VX < 0)
            {
                projectile.X = Radius;
                projectile.VX = -projectile.VX;
            }
            else if (projectile.X + Radius > ViewWidth && projectile.VX > 0)
            {
                projectile.X = ViewWidth - Radius;
                projectile.VX = -projectile.VX;
            }

            if (projectile.Y - Radius <= 0)
            {
                projectile.Y = Radius;
                StickProjectile();
                return;
            }

            if (TouchesBubble(projectile.X, projectile.Y))
            {
                StickProjectile();
                return;
            }

            if (projectile.Y > ViewHeight + 40)
            {
                _projectile = null;
                return;
            }
        }
    }

    public int GetColor(int row, int column)
    {
        if (!IsValidCell(row, column))
        {
            return -1;
        }

        return _colors[row * Columns + column];
    }

    public static bool IsValidCell(int row, int column)
    {
        return row >= 0 && row < Rows && column >= 0 && column < Columns - (row % 2);
    }

    public static double CellCenterX(int row, int column)
    {
        return Radius + column * Radius * 2 + (row % 2 == 1 ? Radius : 0);
    }

    public static double CellCenterY(int row, int column)
    {
        return Radius + row * RowHeight;
    }

    private void StickProjectile()
    {
        Projectile projectile = _projectile!;
        _projectile = null;

        int row = (int)Math.Round((projectile.Y - Radius) / RowHeight);
        row = Math.Clamp(row, 0, Rows - 1);
        int column = (int)Math.Round((projectile.X - Radius - (row % 2 == 1 ? Radius : 0)) / (Radius * 2));
        column = Math.Clamp(column, 0, Columns - 1);

        if (!IsValidCell(row, column) || _colors[row * Columns + column] >= 0)
        {
            if (!FindNearestEmpty(projectile.X, projectile.Y, out row, out column))
            {
                return;
            }
        }

        _colors[row * Columns + column] = projectile.Color;

        var cluster = CollectSameColor(row, column);
        if (cluster.Count >= 3)
        {
            foreach ((int r, int c) in cluster)
            {
                SpawnSparks(CellCenterX(r, c), CellCenterY(r, c), _colors[r * Columns + c]);
                _colors[r * Columns + c] = -1;
            }

            Score += cluster.Count * 10;
            _shotsSincePop = 0;
            DropFloating();
        }
        else
        {
            _shotsSincePop++;
        }

        if (row >= Rows - 2)
        {
            Status = GameStatus.Over;
            UpdateBestScore();
            return;
        }

        if (IsEmpty())
        {
            Score += 200;
            Level++;
            BuildLevel();
            _shotsSincePop = 0;
            UpdateBestScore();
            return;
        }

        if (_shotsSincePop >= PushThreshold)
        {
            PushRow();
            _shotsSincePop = 0;
        }
    }

    private bool FindNearestEmpty(double x, double y, out int bestRow, out int bestColumn)
    {
        bestRow = -1;
        bestColumn = -1;
        double bestDistance = double.MaxValue;

        for (int row = 0; row < Rows; row++)
        {
            for (int column = 0; column < Columns - (row % 2); column++)
            {
                if (_colors[row * Columns + column] >= 0)
                {
                    continue;
                }

                if (row > 0 && !HasOccupiedNeighbour(row, column) && row > 1)
                {
                    continue;
                }

                double dx = CellCenterX(row, column) - x;
                double dy = CellCenterY(row, column) - y;
                double distance = dx * dx + dy * dy;
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    bestRow = row;
                    bestColumn = column;
                }
            }
        }

        return bestRow >= 0;
    }

    private bool HasOccupiedNeighbour(int row, int column)
    {
        foreach ((int r, int c) in Neighbours(row, column))
        {
            if (IsValidCell(r, c) && _colors[r * Columns + c] >= 0)
            {
                return true;
            }
        }

        return false;
    }

    private List<(int Row, int Column)> CollectSameColor(int startRow, int startColumn)
    {
        int color = _colors[startRow * Columns + startColumn];
        var result = new List<(int Row, int Column)>();
        if (color < 0)
        {
            return result;
        }

        var visited = new bool[Columns * Rows];
        var stack = new Stack<int>();
        stack.Push(startRow * Columns + startColumn);
        visited[startRow * Columns + startColumn] = true;

        while (stack.Count > 0)
        {
            int cell = stack.Pop();
            int row = cell / Columns;
            int column = cell % Columns;
            result.Add((row, column));

            foreach ((int r, int c) in Neighbours(row, column))
            {
                if (!IsValidCell(r, c))
                {
                    continue;
                }

                int index = r * Columns + c;
                if (visited[index] || _colors[index] != color)
                {
                    continue;
                }

                visited[index] = true;
                stack.Push(index);
            }
        }

        return result;
    }

    private void DropFloating()
    {
        var connected = new bool[Columns * Rows];
        var stack = new Stack<int>();

        for (int column = 0; column < Columns; column++)
        {
            if (_colors[column] >= 0)
            {
                connected[column] = true;
                stack.Push(column);
            }
        }

        while (stack.Count > 0)
        {
            int cell = stack.Pop();
            int row = cell / Columns;
            int column = cell % Columns;

            foreach ((int r, int c) in Neighbours(row, column))
            {
                if (!IsValidCell(r, c))
                {
                    continue;
                }

                int index = r * Columns + c;
                if (connected[index] || _colors[index] < 0)
                {
                    continue;
                }

                connected[index] = true;
                stack.Push(index);
            }
        }

        int dropped = 0;
        for (int row = 0; row < Rows; row++)
        {
            for (int column = 0; column < Columns; column++)
            {
                int index = row * Columns + column;
                if (_colors[index] < 0 || connected[index])
                {
                    continue;
                }

                SpawnSparks(CellCenterX(row, column), CellCenterY(row, column), _colors[index]);
                _colors[index] = -1;
                dropped++;
            }
        }

        if (dropped > 0)
        {
            Score += dropped * 20;
        }
    }

    private void PushRow()
    {
        for (int row = Rows - 1; row >= 1; row--)
        {
            for (int column = 0; column < Columns; column++)
            {
                _colors[row * Columns + column] = _colors[(row - 1) * Columns + column];
            }
        }

        for (int column = 0; column < Columns; column++)
        {
            _colors[column] = _random.NextDouble() < 0.92 ? _random.Next(0, ColorCount) : -1;
        }

        for (int column = 0; column < Columns; column++)
        {
            if (_colors[(Rows - 1) * Columns + column] >= 0)
            {
                Status = GameStatus.Over;
                UpdateBestScore();
                return;
            }
        }
    }

    private bool IsEmpty()
    {
        for (int i = 0; i < _colors.Length; i++)
        {
            if (_colors[i] >= 0)
            {
                return false;
            }
        }

        return true;
    }

    private void BuildLevel()
    {
        for (int i = 0; i < _colors.Length; i++)
        {
            _colors[i] = -1;
        }

        for (int row = 0; row < StartRows; row++)
        {
            for (int column = 0; column < Columns - (row % 2); column++)
            {
                bool hole = row > 0 && _random.NextDouble() < 0.12;
                if (!hole)
                {
                    _colors[row * Columns + column] = _random.Next(0, ColorCount);
                }
            }
        }
    }

    private bool TouchesBubble(double x, double y)
    {
        for (int row = 0; row < Rows; row++)
        {
            for (int column = 0; column < Columns - (row % 2); column++)
            {
                if (_colors[row * Columns + column] < 0)
                {
                    continue;
                }

                double dx = CellCenterX(row, column) - x;
                double dy = CellCenterY(row, column) - y;
                if (dx * dx + dy * dy < (Radius * 2 - 2) * (Radius * 2 - 2))
                {
                    return true;
                }
            }
        }

        return false;
    }

    private void SpawnSparks(double x, double y, int color)
    {
        for (int i = 0; i < 4; i++)
        {
            _sparks.Add(new Spark
            {
                X = x,
                Y = y,
                VX = (_random.NextDouble() - 0.5) * 220,
                VY = (_random.NextDouble() - 0.5) * 220,
                Life = 0.4 + _random.NextDouble() * 0.25,
                Color = color
            });
        }

        if (_sparks.Count > 200)
        {
            _sparks.RemoveRange(0, _sparks.Count - 200);
        }
    }

    private void UpdateSparks(double dt)
    {
        for (int i = _sparks.Count - 1; i >= 0; i--)
        {
            Spark spark = _sparks[i];
            spark.Life -= dt;
            if (spark.Life <= 0)
            {
                _sparks.RemoveAt(i);
                continue;
            }

            spark.VY += 380 * dt;
            spark.X += spark.VX * dt;
            spark.Y += spark.VY * dt;
        }
    }

    private void UpdateBestScore()
    {
        if (Score > BestScore)
        {
            BestScore = Score;
        }
    }

    private static IEnumerable<(int Row, int Column)> Neighbours(int row, int column)
    {
        if (row % 2 == 0)
        {
            yield return (row, column - 1);
            yield return (row, column + 1);
            yield return (row - 1, column - 1);
            yield return (row - 1, column);
            yield return (row + 1, column - 1);
            yield return (row + 1, column);
        }
        else
        {
            yield return (row, column - 1);
            yield return (row, column + 1);
            yield return (row - 1, column);
            yield return (row - 1, column + 1);
            yield return (row + 1, column);
            yield return (row + 1, column + 1);
        }
    }
}
