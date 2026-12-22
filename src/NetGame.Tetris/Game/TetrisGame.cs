namespace NetGame.Tetris.Game;

/// <summary>
/// 俄罗斯方块的全部规则实现：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 方块统一放在 4x4 的盒子里，旋转即盒子内矩阵旋转，配合简单踢墙避免卡死。
/// </summary>
public sealed class TetrisGame
{
    public const int Columns = 10;
    public const int Rows = 20;

    private const int LinesPerLevel = 10;
    private static readonly int[] LineScores = new int[] { 0, 100, 300, 500, 800 };
    private static readonly Dictionary<TetrominoType, bool[,]> BaseShapes = CreateBaseShapes();

    private readonly Random _random;
    private readonly int[,] _board = new int[Columns, Rows];
    private readonly Queue<TetrominoType> _bag = new Queue<TetrominoType>();

    private TetrominoType _current = TetrominoType.T;
    private TetrominoType _next = TetrominoType.I;
    private bool[,] _shape = new bool[4, 4];
    private int _rotation;
    private int _pieceX;
    private int _pieceY;

    public TetrisGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        ResetBoard();
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Score { get; private set; }
    public int HighScore { get; private set; }
    public int Lines { get; private set; }
    public int LastClearedLines { get; private set; }

    /// <summary>当前方块类型。</summary>
    public TetrominoType Current => _current;

    /// <summary>下一个方块类型（预览）。</summary>
    public TetrominoType Next => _next;

    /// <summary>当前方块在 4x4 盒子内的横向偏移（列）。</summary>
    public int PieceX => _pieceX;

    /// <summary>当前方块在 4x4 盒子内的纵向偏移（行）。</summary>
    public int PieceY => _pieceY;

    /// <summary>方块颜色编号（1..7），渲染层据此取色。</summary>
    public int PieceColor => (int)_current + 1;

    /// <summary>等级：每消除 10 行升一级。</summary>
    public int Level => Lines / LinesPerLevel + 1;

    /// <summary>自动下落间隔，随等级递减。</summary>
    public double TickIntervalMs => Math.Max(70d, 800d - (Level - 1) * 70d);

    /// <summary>落点预览的行偏移。</summary>
    public int GhostY
    {
        get
        {
            int row = _pieceY;
            while (!Collides(_shape, _pieceX, row + 1))
            {
                row++;
            }

            return row;
        }
    }

    /// <summary>判断当前方块盒子里某格是否有方块。</summary>
    public bool HasBlock(int row, int column) => _shape[row, column];

    /// <summary>判断下一个方块（未旋转）在 4x4 盒子里某格是否有方块，用于预览。</summary>
    public bool HasNextBlock(int row, int column) => BaseShapes[_next][row, column];

    /// <summary>读取已固定方块的颜色编号，0 表示空。</summary>
    public int GetCell(int x, int y) => _board[x, y];

    public void Start()
    {
        ResetBoard();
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

    public bool MoveLeft() => TryMove(-1, 0);

    public bool MoveRight() => TryMove(1, 0);

    /// <summary>顺时针或逆时针旋转，失败时尝试左右与向上踢墙。</summary>
    public bool Rotate(bool clockwise)
    {
        if (Status != GameStatus.Running)
        {
            return false;
        }

        int target = clockwise ? (_rotation + 1) % 4 : (_rotation + 3) % 4;
        bool[,] shape = GetShape(_current, target);
        int[] kicks = new int[] { 0, -1, 1, -2, 2 };
        foreach (int kick in kicks)
        {
            if (Collides(shape, _pieceX + kick, _pieceY))
            {
                continue;
            }

            _rotation = target;
            _shape = shape;
            _pieceX += kick;
            return true;
        }

        // 最后一招：整体上移一格（贴底旋转时常用）。
        if (!Collides(shape, _pieceX, _pieceY - 1))
        {
            _rotation = target;
            _shape = shape;
            _pieceY -= 1;
            return true;
        }

        return false;
    }

    /// <summary>重力下落一帧：能下落则下落，否则落地锁定。</summary>
    public TetrisAction Step()
    {
        if (Status != GameStatus.Running)
        {
            return TetrisAction.Idle;
        }

        return TryMove(0, 1) ? TetrisAction.Moved : LockPiece();
    }

    /// <summary>软降：加速下落一格并加 1 分。</summary>
    public TetrisAction SoftDrop()
    {
        if (Status != GameStatus.Running)
        {
            return TetrisAction.Idle;
        }

        if (!TryMove(0, 1))
        {
            return LockPiece();
        }

        Score += 1;
        UpdateHighScore();
        return TetrisAction.Moved;
    }

    /// <summary>硬降：直落到底并加 2 分/格。</summary>
    public TetrisAction HardDrop()
    {
        if (Status != GameStatus.Running)
        {
            return TetrisAction.Idle;
        }

        int distance = 0;
        while (TryMove(0, 1))
        {
            distance++;
        }

        Score += distance * 2;
        UpdateHighScore();
        return LockPiece();
    }

    /// <summary>用本地存档里的历史最高分初始化。</summary>
    public void SetHighScore(int value)
    {
        if (value > HighScore)
        {
            HighScore = value;
        }
    }

    private bool TryMove(int dx, int dy)
    {
        if (Status != GameStatus.Running)
        {
            return false;
        }

        if (Collides(_shape, _pieceX + dx, _pieceY + dy))
        {
            return false;
        }

        _pieceX += dx;
        _pieceY += dy;
        return true;
    }

    private TetrisAction LockPiece()
    {
        int color = PieceColor;
        for (int row = 0; row < 4; row++)
        {
            for (int column = 0; column < 4; column++)
            {
                if (!_shape[row, column])
                {
                    continue;
                }

                int x = _pieceX + column;
                int y = _pieceY + row;
                if (y >= 0)
                {
                    _board[x, y] = color;
                }
            }
        }

        int cleared = ClearLines();
        LastClearedLines = cleared;
        if (cleared > 0)
        {
            int level = Level;
            Lines += cleared;
            Score += LineScores[cleared] * level;
            UpdateHighScore();
        }

        SpawnPiece();
        if (Status == GameStatus.Over)
        {
            return TetrisAction.Over;
        }

        return cleared > 0 ? TetrisAction.Cleared : TetrisAction.Locked;
    }

    private int ClearLines()
    {
        int cleared = 0;
        for (int y = Rows - 1; y >= 0; y--)
        {
            if (!IsRowFull(y))
            {
                continue;
            }

            for (int row = y; row > 0; row--)
            {
                for (int x = 0; x < Columns; x++)
                {
                    _board[x, row] = _board[x, row - 1];
                }
            }

            for (int x = 0; x < Columns; x++)
            {
                _board[x, 0] = 0;
            }

            cleared++;
            y++; // 下移后同一行索引要重新检查
        }

        return cleared;
    }

    private bool IsRowFull(int y)
    {
        for (int x = 0; x < Columns; x++)
        {
            if (_board[x, y] == 0)
            {
                return false;
            }
        }

        return true;
    }

    private bool Collides(bool[,] shape, int pieceX, int pieceY)
    {
        for (int row = 0; row < 4; row++)
        {
            for (int column = 0; column < 4; column++)
            {
                if (!shape[row, column])
                {
                    continue;
                }

                int x = pieceX + column;
                int y = pieceY + row;
                if (x < 0 || x >= Columns || y >= Rows)
                {
                    return true;
                }

                if (y >= 0 && _board[x, y] != 0)
                {
                    return true;
                }
            }
        }

        return false;
    }

    private void SpawnPiece()
    {
        _current = _next;
        _next = TakeFromBag();
        _rotation = 0;
        _shape = GetShape(_current, 0);
        _pieceX = 3;
        _pieceY = 0;

        if (Collides(_shape, _pieceX, _pieceY))
        {
            Status = GameStatus.Over;
        }
    }

    private void ResetBoard()
    {
        for (int x = 0; x < Columns; x++)
        {
            for (int y = 0; y < Rows; y++)
            {
                _board[x, y] = 0;
            }
        }

        _bag.Clear();
        Score = 0;
        Lines = 0;
        LastClearedLines = 0;
        Status = GameStatus.Ready;

        _current = TakeFromBag();
        _next = TakeFromBag();
        _rotation = 0;
        _shape = GetShape(_current, 0);
        _pieceX = 3;
        _pieceY = 0;
    }

    /// <summary>7-bag 随机器：每一轮把 7 种方块洗牌后依次发放，避免长时间不出某一种。</summary>
    private TetrominoType TakeFromBag()
    {
        if (_bag.Count == 0)
        {
            List<TetrominoType> types = new List<TetrominoType>
            {
                TetrominoType.I,
                TetrominoType.O,
                TetrominoType.T,
                TetrominoType.S,
                TetrominoType.Z,
                TetrominoType.J,
                TetrominoType.L
            };

            for (int i = types.Count - 1; i > 0; i--)
            {
                int j = _random.Next(i + 1);
                (types[i], types[j]) = (types[j], types[i]);
            }

            foreach (TetrominoType type in types)
            {
                _bag.Enqueue(type);
            }
        }

        return _bag.Dequeue();
    }

    private void UpdateHighScore()
    {
        if (Score > HighScore)
        {
            HighScore = Score;
        }
    }

    private static bool[,] GetShape(TetrominoType type, int rotation)
    {
        bool[,] shape = BaseShapes[type];
        if (type == TetrominoType.O)
        {
            // 2x2 方块旋转后位置不变，直接复用。
            return shape;
        }

        for (int i = 0; i < rotation; i++)
        {
            shape = RotateClockwise(shape);
        }

        return shape;
    }

    private static bool[,] RotateClockwise(bool[,] source)
    {
        var rotated = new bool[4, 4];
        for (int row = 0; row < 4; row++)
        {
            for (int column = 0; column < 4; column++)
            {
                rotated[row, column] = source[3 - column, row];
            }
        }

        return rotated;
    }

    private static Dictionary<TetrominoType, bool[,]> CreateBaseShapes()
    {
        var shapes = new Dictionary<TetrominoType, bool[,]>();
        shapes[TetrominoType.I] = Parse("....", "####", "....", "....");
        shapes[TetrominoType.O] = Parse("##..", "##..", "....", "....");
        shapes[TetrominoType.T] = Parse(".#..", "###.", "....", "....");
        shapes[TetrominoType.S] = Parse(".##.", "##..", "....", "....");
        shapes[TetrominoType.Z] = Parse("##..", ".##.", "....", "....");
        shapes[TetrominoType.J] = Parse("#...", "###.", "....", "....");
        shapes[TetrominoType.L] = Parse("..#.", "###.", "....", "....");
        return shapes;
    }

    private static bool[,] Parse(params string[] rows)
    {
        var matrix = new bool[4, 4];
        for (int row = 0; row < 4; row++)
        {
            for (int column = 0; column < 4; column++)
            {
                matrix[row, column] = rows[row][column] == '#';
            }
        }

        return matrix;
    }
}