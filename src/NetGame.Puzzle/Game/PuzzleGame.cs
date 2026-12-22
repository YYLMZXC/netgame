namespace NetGame.Puzzle.Game;

/// <summary>
/// 霓虹数字华容道的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 只允许与空格相邻的棋子滑入空格；>0 的 0 表示空格；
/// 开局从完成状态随机走若干合法步生成乱序，因此一定可解；每种尺寸分别记录最少步数。
/// </summary>
public sealed class PuzzleGame
{
    public const int MinSize = 3;
    public const int MaxSize = 5;

    private readonly int[][] _tiles =
    {
        Array.Empty<int>(),
        Array.Empty<int>(),
        Array.Empty<int>(),
        new int[9],
        new int[16],
        new int[25]
    };

    private readonly int[] _bestSteps = new int[MaxSize + 1];
    private readonly Random _random;

    private int _blankX;
    private int _blankY;

    public PuzzleGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        Size = 4;
        ResetBoard();
        Status = GameStatus.Ready;
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Size { get; private set; }
    public int Steps { get; private set; }
    public int BestSteps => _bestSteps[Size];
    public int BlankX => _blankX;
    public int BlankY => _blankY;

    public int TileAt(int x, int y)
    {
        if (x < 0 || y < 0 || x >= Size || y >= Size)
        {
            return -1;
        }

        return _tiles[Size][y * Size + x];
    }

    public int GetBestSteps(int size)
    {
        return size >= MinSize && size <= MaxSize ? _bestSteps[size] : 0;
    }

    /// <summary>按尺寸开局，随机打乱。</summary>
    public void Start(int size)
    {
        Size = Math.Clamp(size, MinSize, MaxSize);
        Steps = 0;
        ResetBoard();
        Shuffle();
        Status = GameStatus.Running;
    }

    /// <summary>重玩当前尺寸，重新打乱。</summary>
    public void Restart()
    {
        Steps = 0;
        ResetBoard();
        Shuffle();
        Status = GameStatus.Running;
    }

    /// <summary>把指定格的棋子滑进空格，不相邻则失败。</summary>
    public bool SlideFrom(int x, int y)
    {
        if (Status != GameStatus.Running)
        {
            return false;
        }

        if (Math.Abs(x - _blankX) + Math.Abs(y - _blankY) != 1)
        {
            return false;
        }

        Swap(x, y);
        Steps++;
        CheckSolved();
        return true;
    }

    /// <summary>按方向滑动棋子：Up 表示空格下方那块往上滑。</summary>
    public bool Slide(MoveDirection direction)
    {
        (int dx, int dy) = direction switch
        {
            MoveDirection.Up => (0, 1),
            MoveDirection.Down => (0, -1),
            MoveDirection.Left => (1, 0),
            _ => (-1, 0)
        };

        return SlideFrom(_blankX + dx, _blankY + dy);
    }

    public void SetBestSteps(int size, int steps)
    {
        if (size < MinSize || size > MaxSize || steps <= 0)
        {
            return;
        }

        if (_bestSteps[size] == 0 || steps < _bestSteps[size])
        {
            _bestSteps[size] = steps;
        }
    }

    private void Swap(int x, int y)
    {
        int index = y * Size + x;
        int blankIndex = _blankY * Size + _blankX;
        int[] board = _tiles[Size];

        board[blankIndex] = board[index];
        board[index] = 0;
        _blankX = x;
        _blankY = y;
    }

    private void ResetBoard()
    {
        int[] board = _tiles[Size];
        for (int i = 0; i < board.Length - 1; i++)
        {
            board[i] = i + 1;
        }

        board[board.Length - 1] = 0;
        _blankX = Size - 1;
        _blankY = Size - 1;
    }

    /// <summary>从完成状态出发走随机合法步，保证一定可解。</summary>
    private void Shuffle()
    {
        int steps = Size * Size * 24;
        int lastX = -1;
        int lastY = -1;

        for (int i = 0; i < steps; i++)
        {
            (int dx, int dy) = PickRandomNeighbour(lastX, lastY);
            lastX = _blankX;
            lastY = _blankY;
            Swap(_blankX + dx, _blankY + dy);
        }

        if (IsSolved())
        {
            // 极少数情况会走回原位，再补一步打乱
            (int dx, int dy) = PickRandomNeighbour(-1, -1);
            Swap(_blankX + dx, _blankY + dy);
        }
    }

    private (int Dx, int Dy) PickRandomNeighbour(int avoidX, int avoidY)
    {
        var options = new List<(int Dx, int Dy)>(4);

        if (_blankX > 0 && !(_blankX - 1 == avoidX && _blankY == avoidY))
        {
            options.Add((-1, 0));
        }

        if (_blankX < Size - 1 && !(_blankX + 1 == avoidX && _blankY == avoidY))
        {
            options.Add((1, 0));
        }

        if (_blankY > 0 && !(_blankX == avoidX && _blankY - 1 == avoidY))
        {
            options.Add((0, -1));
        }

        if (_blankY < Size - 1 && !(_blankX == avoidX && _blankY + 1 == avoidY))
        {
            options.Add((0, 1));
        }

        if (options.Count == 0)
        {
            return (0, 0);
        }

        return options[_random.Next(options.Count)];
    }

    private void CheckSolved()
    {
        if (!IsSolved())
        {
            return;
        }

        Status = GameStatus.Solved;
        if (_bestSteps[Size] == 0 || Steps < _bestSteps[Size])
        {
            _bestSteps[Size] = Steps;
        }
    }

    public bool IsSolved()
    {
        int[] board = _tiles[Size];
        for (int i = 0; i < board.Length - 1; i++)
        {
            if (board[i] != i + 1)
            {
                return false;
            }
        }

        return board[board.Length - 1] == 0;
    }
}
