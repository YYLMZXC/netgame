namespace NetGame.Sokoban.Game;

/// <summary>
/// 推箱子的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 玩家按格移动，只能推动正前方的一个箱子；所有箱子都落在目标点上即过关，
/// 每一步都进历史栈，可以逐步撤销；每关的最少步数单独记录。
/// </summary>
public sealed class SokobanGame
{
    private static readonly string[][] Levels =
    {
        new[]
        {
            "#######",
            "#     #",
            "# $ . #",
            "#  @  #",
            "#     #",
            "#######"
        },
        new[]
        {
            "#########",
            "#       #",
            "# .   . #",
            "#  $ $  #",
            "#   @   #",
            "#       #",
            "#########"
        },
        new[]
        {
            "##########",
            "#        #",
            "# $  ##  #",
            "#    ##  #",
            "#  @     #",
            "#        #",
            "#     .  #",
            "##########"
        },
        new[]
        {
            "#########",
            "#   #   #",
            "# $ #   #",
            "#   #   #",
            "#  @#   #",
            "#     . #",
            "#########"
        },
        new[]
        {
            "##########",
            "#        #",
            "# . . .  #",
            "#        #",
            "#  $ $ $ #",
            "#   @    #",
            "#        #",
            "##########"
        },
        new[]
        {
            "##########",
            "#   #    #",
            "# $ # .  #",
            "#   #    #",
            "#  @#    #",
            "#        #",
            "#   #    #",
            "##########"
        }
    };

    private readonly List<MoveRecord> _history = new();
    private readonly int[] _bestSteps;

    private bool[] _walls = Array.Empty<bool>();
    private bool[] _targets = Array.Empty<bool>();
    private Cell[] _boxes = Array.Empty<Cell>();
    private Cell _player;
    private int _levelIndex;

    public SokobanGame()
    {
        _bestSteps = new int[Levels.Length];
        LoadLevel(0);
        Status = GameStatus.Ready;
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Width { get; private set; }
    public int Height { get; private set; }
    public int LevelNumber => _levelIndex + 1;
    public int LevelCount => Levels.Length;
    public int Steps { get; private set; }
    public int Pushes { get; private set; }
    public Cell Player => _player;
    public IReadOnlyList<Cell> Boxes => _boxes;
    public int BestSteps => _bestSteps[_levelIndex];

    /// <summary>读取指定关卡的最少步数纪录。</summary>
    public int GetBestSteps(int levelIndex)
    {
        return levelIndex >= 0 && levelIndex < _bestSteps.Length ? _bestSteps[levelIndex] : 0;
    }

    /// <summary>当前已就位的箱子数量。</summary>
    public int BoxesOnTarget
    {
        get
        {
            int count = 0;
            foreach (Cell box in _boxes)
            {
                if (IsTarget(box.X, box.Y))
                {
                    count++;
                }
            }

            return count;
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

    public bool IsTarget(int x, int y)
    {
        if (x < 0 || y < 0 || x >= Width || y >= Height)
        {
            return false;
        }

        return _targets[y * Width + x];
    }

    public bool HasBoxAt(int x, int y) => BoxIndexAt(x, y) >= 0;

    /// <summary>开始游戏：回到第一关并清空步数。</summary>
    public void Start()
    {
        _levelIndex = 0;
        LoadLevel(_levelIndex);
        Status = GameStatus.Running;
    }

    /// <summary>重玩当前关。</summary>
    public void Restart()
    {
        LoadLevel(_levelIndex);
        if (Status == GameStatus.LevelSolved || Status == GameStatus.AllSolved)
        {
            Status = GameStatus.Running;
        }
    }

    /// <summary>过关后进入下一关；已是最后一关时返回 false。</summary>
    public bool NextLevel()
    {
        if (Status != GameStatus.LevelSolved || _levelIndex + 1 >= Levels.Length)
        {
            return false;
        }

        _levelIndex++;
        LoadLevel(_levelIndex);
        Status = GameStatus.Running;
        return true;
    }

    public void SetBestSteps(int levelIndex, int steps)
    {
        if (levelIndex < 0 || levelIndex >= _bestSteps.Length || steps <= 0)
        {
            return;
        }

        if (_bestSteps[levelIndex] == 0 || steps < _bestSteps[levelIndex])
        {
            _bestSteps[levelIndex] = steps;
        }
    }

    public bool Move(MoveDirection direction)
    {
        if (Status != GameStatus.Running)
        {
            return false;
        }

        (int dx, int dy) = Offset(direction);
        int nextX = _player.X + dx;
        int nextY = _player.Y + dy;

        if (IsWall(nextX, nextY))
        {
            return false;
        }

        int boxIndex = BoxIndexAt(nextX, nextY);
        if (boxIndex >= 0)
        {
            int pushX = nextX + dx;
            int pushY = nextY + dy;
            if (IsWall(pushX, pushY) || BoxIndexAt(pushX, pushY) >= 0)
            {
                return false;
            }

            Cell oldBox = _boxes[boxIndex];
            _boxes[boxIndex] = new Cell(pushX, pushY);
            _history.Add(new MoveRecord(_player, boxIndex, oldBox));
            Pushes++;
        }
        else
        {
            _history.Add(new MoveRecord(_player, -1, default));
        }

        _player = new Cell(nextX, nextY);
        Steps++;
        CheckSolved();
        return true;
    }

    /// <summary>撤销上一步。</summary>
    public bool Undo()
    {
        if (_history.Count == 0 || Status == GameStatus.AllSolved || Status == GameStatus.Ready)
        {
            return false;
        }

        MoveRecord record = _history[^1];
        _history.RemoveAt(_history.Count - 1);

        if (record.BoxIndex >= 0)
        {
            _boxes[record.BoxIndex] = record.OldBox;
            Pushes = Math.Max(0, Pushes - 1);
        }

        _player = record.Player;
        Steps = Math.Max(0, Steps - 1);
        Status = GameStatus.Running;
        return true;
    }

    private static (int Dx, int Dy) Offset(MoveDirection direction) => direction switch
    {
        MoveDirection.Up => (0, -1),
        MoveDirection.Down => (0, 1),
        MoveDirection.Left => (-1, 0),
        _ => (1, 0)
    };

    private int BoxIndexAt(int x, int y)
    {
        for (int i = 0; i < _boxes.Length; i++)
        {
            if (_boxes[i].X == x && _boxes[i].Y == y)
            {
                return i;
            }
        }

        return -1;
    }

    private void CheckSolved()
    {
        foreach (Cell box in _boxes)
        {
            if (!IsTarget(box.X, box.Y))
            {
                return;
            }
        }

        Status = _levelIndex + 1 >= Levels.Length ? GameStatus.AllSolved : GameStatus.LevelSolved;

        if (_bestSteps[_levelIndex] == 0 || Steps < _bestSteps[_levelIndex])
        {
            _bestSteps[_levelIndex] = Steps;
        }
    }

    private void LoadLevel(int index)
    {
        string[] rows = Levels[index];
        int width = 0;
        foreach (string row in rows)
        {
            width = Math.Max(width, row.Length);
        }

        Width = width;
        Height = rows.Length;
        _walls = new bool[width * Height];
        _targets = new bool[width * Height];

        var boxes = new List<Cell>();
        Cell player = new(0, 0);

        for (int y = 0; y < Height; y++)
        {
            string row = rows[y];
            for (int x = 0; x < width; x++)
            {
                char tile = x < row.Length ? row[x] : ' ';
                int index2 = y * width + x;

                switch (tile)
                {
                    case '#':
                        _walls[index2] = true;
                        break;
                    case '.':
                        _targets[index2] = true;
                        break;
                    case '*':
                        _targets[index2] = true;
                        boxes.Add(new Cell(x, y));
                        break;
                    case '$':
                        boxes.Add(new Cell(x, y));
                        break;
                    case '@':
                        player = new Cell(x, y);
                        break;
                    case '+':
                        _targets[index2] = true;
                        player = new Cell(x, y);
                        break;
                }
            }
        }

        _boxes = boxes.ToArray();
        _player = player;
        Steps = 0;
        Pushes = 0;
        _history.Clear();
    }

    private readonly record struct MoveRecord(Cell Player, int BoxIndex, Cell OldBox);
}
