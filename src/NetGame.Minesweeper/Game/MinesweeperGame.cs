namespace NetGame.Minesweeper.Game;

/// <summary>
/// 扫雷的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 首次点开才布雷（避开点开格及其周围一圈），保证第一下不会踩雷；
/// 揭开空格会向八个方向连锁展开，插旗只做标记、不参与揭晓判定。
/// </summary>
public sealed class MinesweeperGame
{
    public const int BeginnerSize = 9;
    public const int BeginnerMines = 10;
    public const int IntermediateSize = 16;
    public const int IntermediateMines = 40;

    private readonly Random _random;

    private bool[,] _mines = new bool[BeginnerSize, BeginnerSize];
    private int[,] _adjacent = new int[BeginnerSize, BeginnerSize];
    private byte[,] _state = new byte[BeginnerSize, BeginnerSize];

    private int _revealed;
    private int _flags;
    private bool _minesPlaced;
    private double _time;
    private GameStatus _status = GameStatus.Ready;

    public MinesweeperGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        ApplyDifficulty(Difficulty.Beginner);
    }

    public GameStatus Status => _status;
    public Difficulty Difficulty { get; private set; }
    public int Columns { get; private set; } = BeginnerSize;
    public int Rows { get; private set; } = BeginnerSize;
    public int Mines { get; private set; } = BeginnerMines;

    /// <summary>已用秒数，向上取整。</summary>
    public int TimeSeconds => (int)Math.Ceiling(_time);

    public int BestTime { get; private set; }

    public int RemainingMines => Mines - _flags;

    public int Flags => _flags;

    public void SetBestTime(int seconds)
    {
        BestTime = Math.Max(0, seconds);
    }

    /// <summary>切换难度并回到未开局状态。</summary>
    public void Reset(Difficulty difficulty)
    {
        ApplyDifficulty(difficulty);
    }

    /// <summary>开始一局：清空棋盘、重置计时，布雷推迟到第一次揭开。</summary>
    public void Start(Difficulty difficulty)
    {
        ApplyDifficulty(difficulty);
        _status = GameStatus.Running;
    }

    /// <summary>同一难度重新开始。</summary>
    public void Restart()
    {
        Start(Difficulty);
    }

    public void Update(double dt)
    {
        if (_status != GameStatus.Running || !_minesPlaced || dt <= 0)
        {
            return;
        }

        _time += dt;
    }

    /// <summary>揭开一格；踩雷即判负，揭完所有安全格即判胜。</summary>
    public RevealResult Reveal(int column, int row)
    {
        if (_status != GameStatus.Running || !InBounds(column, row))
        {
            return RevealResult.Idle;
        }

        byte state = _state[column, row];
        if (state != 0)
        {
            return RevealResult.Idle;
        }

        if (!_minesPlaced)
        {
            PlaceMines(column, row);
        }

        if (_mines[column, row])
        {
            _state[column, row] = 5;
            _status = GameStatus.Lost;
            RevealMinesOnLoss();
            return RevealResult.Lost;
        }

        FloodReveal(column, row);

        if (_revealed >= Columns * Rows - Mines)
        {
            _status = GameStatus.Won;
            return RevealResult.Won;
        }

        return RevealResult.Revealed;
    }

    /// <summary>切换插旗标记，仅限未揭开的格子。</summary>
    public bool ToggleFlag(int column, int row)
    {
        if (_status != GameStatus.Running || !InBounds(column, row))
        {
            return false;
        }

        byte state = _state[column, row];
        if (state == 2)
        {
            return false;
        }

        if (state == 0)
        {
            _state[column, row] = 1;
            _flags++;
            return true;
        }

        _state[column, row] = 0;
        _flags--;
        return true;
    }

    /// <summary>读取格子编码，见 <see cref="CellView"/>。</summary>
    public int GetCellView(int column, int row)
    {
        if (!InBounds(column, row))
        {
            return CellView.Hidden;
        }

        switch (_state[column, row])
        {
            case 1:
                return CellView.Flagged;
            case 2:
                return CellView.NumberBase + _adjacent[column, row];
            case 3:
                return CellView.Mine;
            case 4:
                return CellView.WrongFlag;
            case 5:
                return CellView.ExplodedMine;
            default:
                return CellView.Hidden;
        }
    }

    private void ApplyDifficulty(Difficulty difficulty)
    {
        Difficulty = difficulty;
        int size = difficulty == Difficulty.Beginner ? BeginnerSize : IntermediateSize;
        int mines = difficulty == Difficulty.Beginner ? BeginnerMines : IntermediateMines;

        Columns = size;
        Rows = size;
        Mines = mines;
        _mines = new bool[size, size];
        _adjacent = new int[size, size];
        _state = new byte[size, size];
        _revealed = 0;
        _flags = 0;
        _minesPlaced = false;
        _time = 0;
        _status = GameStatus.Ready;
    }

    private void PlaceMines(int safeColumn, int safeRow)
    {
        var candidates = new List<int>();
        for (int column = 0; column < Columns; column++)
        {
            for (int row = 0; row < Rows; row++)
            {
                bool safeZone = Math.Abs(column - safeColumn) <= 1 && Math.Abs(row - safeRow) <= 1;
                if (!safeZone)
                {
                    candidates.Add(column * Rows + row);
                }
            }
        }

        if (candidates.Count < Mines)
        {
            candidates.Clear();
            for (int column = 0; column < Columns; column++)
            {
                for (int row = 0; row < Rows; row++)
                {
                    if (column == safeColumn && row == safeRow)
                    {
                        continue;
                    }

                    candidates.Add(column * Rows + row);
                }
            }
        }

        for (int i = 0; i < Mines && candidates.Count > 0; i++)
        {
            int pick = _random.Next(candidates.Count);
            int cell = candidates[pick];
            candidates[pick] = candidates[candidates.Count - 1];
            candidates.RemoveAt(candidates.Count - 1);
            _mines[cell / Rows, cell % Rows] = true;
        }

        for (int column = 0; column < Columns; column++)
        {
            for (int row = 0; row < Rows; row++)
            {
                int count = 0;
                for (int dx = -1; dx <= 1; dx++)
                {
                    for (int dy = -1; dy <= 1; dy++)
                    {
                        if (dx == 0 && dy == 0)
                        {
                            continue;
                        }

                        int c = column + dx;
                        int r = row + dy;
                        if (InBounds(c, r) && _mines[c, r])
                        {
                            count++;
                        }
                    }
                }

                _adjacent[column, row] = count;
            }
        }

        _minesPlaced = true;
    }

    private void FloodReveal(int column, int row)
    {
        var stack = new Stack<int>();
        stack.Push(column * Rows + row);

        while (stack.Count > 0)
        {
            int cell = stack.Pop();
            int c = cell / Rows;
            int r = cell % Rows;
            if (!InBounds(c, r) || _state[c, r] != 0 || _mines[c, r])
            {
                continue;
            }

            _state[c, r] = 2;
            _revealed++;

            if (_adjacent[c, r] != 0)
            {
                continue;
            }

            for (int dx = -1; dx <= 1; dx++)
            {
                for (int dy = -1; dy <= 1; dy++)
                {
                    if (dx == 0 && dy == 0)
                    {
                        continue;
                    }

                    int nc = c + dx;
                    int nr = r + dy;
                    if (InBounds(nc, nr) && _state[nc, nr] == 0 && !_mines[nc, nr])
                    {
                        stack.Push(nc * Rows + nr);
                    }
                }
            }
        }
    }

    private void RevealMinesOnLoss()
    {
        for (int column = 0; column < Columns; column++)
        {
            for (int row = 0; row < Rows; row++)
            {
                bool mine = _mines[column, row];
                byte state = _state[column, row];

                if (mine && state != 2 && state != 5)
                {
                    _state[column, row] = 3;
                }
                else if (!mine && state == 1)
                {
                    _state[column, row] = 4;
                }
            }
        }
    }

    private bool InBounds(int column, int row)
    {
        return column >= 0 && column < Columns && row >= 0 && row < Rows;
    }
}
