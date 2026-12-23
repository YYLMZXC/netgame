namespace NetGame.Hanoi.Game;

/// <summary>一局汉诺塔的状态。</summary>
public enum HanoiStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一次点击柱子的反馈。</summary>
public enum HanoiOutcome
{
    Idle,
    Rejected,
    Picked,
    Deselected,
    Moved,
    Completed
}

/// <summary>
/// 霓虹汉诺塔规则引擎：三根柱子、盘子的拿放与大小校验、步数、撤销、每档圆盘数的最优步数与纪录都在这里，
/// 不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class HanoiGame
{
    public const int PegCount = 3;
    public const int MinDisks = 3;
    public const int MaxDisks = 6;

    private readonly List<int>[] _pegs = { new(), new(), new() };
    private readonly Stack<(int From, int To)> _history = new();
    private readonly int[] _bestMoves = new int[MaxDisks + 1];
    private readonly int[] _bestSeconds = new int[MaxDisks + 1];

    private int _selected = -1;
    private double _time;

    public HanoiStatus Status { get; private set; } = HanoiStatus.Ready;

    public int Disks { get; private set; } = MinDisks;

    public int Moves { get; private set; }

    public int TimeSeconds => (int)_time;

    public int OptimalMoves => (1 << Disks) - 1;

    public int SelectedPeg => _selected;

    public int BestMoves => _bestMoves[Disks];

    public int BestSeconds => _bestSeconds[Disks];

    public bool IsNewMovesRecord { get; private set; }

    public bool IsNewTimeRecord { get; private set; }

    public bool IsPerfect => Status == HanoiStatus.Over && Moves == OptimalMoves;

    public bool CanUndo => Status == HanoiStatus.Running && _history.Count > 0;

    public IReadOnlyList<int> Peg(int peg) => _pegs[peg];

    public void SetBest(int disks, int moves, int seconds)
    {
        if (disks < MinDisks || disks > MaxDisks)
        {
            return;
        }

        _bestMoves[disks] = Math.Max(0, moves);
        _bestSeconds[disks] = Math.Max(0, seconds);
    }

    public void Start(int disks = 0)
    {
        if (disks != 0)
        {
            Disks = Math.Clamp(disks, MinDisks, MaxDisks);
        }

        for (int i = 0; i < PegCount; i++)
        {
            _pegs[i].Clear();
        }

        for (int size = Disks; size >= 1; size--)
        {
            _pegs[0].Add(size);
        }

        _history.Clear();
        _selected = -1;
        _time = 0;
        Moves = 0;
        IsNewMovesRecord = false;
        IsNewTimeRecord = false;
        Status = HanoiStatus.Running;
    }

    public void Update(double deltaSeconds)
    {
        if (Status != HanoiStatus.Running || deltaSeconds <= 0)
        {
            return;
        }

        _time += deltaSeconds;
    }

    /// <summary>点击某一根柱子：第一次拿起顶部圆盘，第二次尝试放下。</summary>
    public HanoiOutcome TapPeg(int peg)
    {
        if (peg < 0 || peg >= PegCount || Status != HanoiStatus.Running)
        {
            return HanoiOutcome.Idle;
        }

        if (_selected < 0)
        {
            if (_pegs[peg].Count == 0)
            {
                return HanoiOutcome.Rejected;
            }

            _selected = peg;
            return HanoiOutcome.Picked;
        }

        if (_selected == peg)
        {
            _selected = -1;
            return HanoiOutcome.Deselected;
        }

        if (!CanMoveSelectedTo(peg))
        {
            return HanoiOutcome.Rejected;
        }

        Move(_selected, peg);
        _selected = -1;

        if (_pegs[2].Count == Disks)
        {
            Status = HanoiStatus.Over;
            UpdateRecords();
            return HanoiOutcome.Completed;
        }

        return HanoiOutcome.Moved;
    }

    public bool CanMoveSelectedTo(int peg)
    {
        if (_selected < 0 || peg < 0 || peg >= PegCount || peg == _selected)
        {
            return false;
        }

        int source = _pegs[_selected][^1];
        if (_pegs[peg].Count == 0)
        {
            return true;
        }

        return _pegs[peg][^1] > source;
    }

    public bool Undo()
    {
        if (Status != HanoiStatus.Running || _history.Count == 0)
        {
            return false;
        }

        (int from, int to) = _history.Pop();
        int disk = _pegs[to][^1];
        _pegs[to].RemoveAt(_pegs[to].Count - 1);
        _pegs[from].Add(disk);
        Moves = Math.Max(0, Moves - 1);
        _selected = -1;
        return true;
    }

    private void Move(int from, int to)
    {
        int disk = _pegs[from][^1];
        _pegs[from].RemoveAt(_pegs[from].Count - 1);
        _pegs[to].Add(disk);
        _history.Push((from, to));
        Moves++;
    }

    private void UpdateRecords()
    {
        int seconds = Math.Max(1, (int)Math.Ceiling(_time));
        int bestMoves = _bestMoves[Disks];
        int bestSeconds = _bestSeconds[Disks];

        IsNewMovesRecord = bestMoves == 0 || Moves < bestMoves;
        IsNewTimeRecord = bestSeconds == 0 || seconds < bestSeconds;

        if (IsNewMovesRecord)
        {
            _bestMoves[Disks] = Moves;
        }

        if (IsNewTimeRecord)
        {
            _bestSeconds[Disks] = seconds;
        }
    }
}
