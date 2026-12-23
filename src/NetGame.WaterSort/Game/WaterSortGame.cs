namespace NetGame.WaterSort.Game;

/// <summary>一局倒水排序的状态。</summary>
public enum WaterSortStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>三种颜色档位。</summary>
public enum WaterSortDifficulty
{
    Easy,
    Normal,
    Hard
}

/// <summary>一次点击瓶子的反馈。</summary>
public enum WaterSortOutcome
{
    Idle,
    Rejected,
    Selected,
    Deselected,
    Poured,
    Completed
}

/// <summary>
/// 霓虹倒水排序规则引擎：每瓶最多四格液体，只能把同色且连续的上层液体倒进空瓶或顶部同色的瓶子。
/// 打乱方式是从「每瓶单色」的完成态出发做随机的合法倒水，因此打乱后的局面一定可解。
/// 步数、最少步数纪录与撤销都在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class WaterSortGame
{
    public const int Capacity = 4;
    public const int DifficultyCount = 3;

    private static readonly string[] DifficultyNames = { "4 色", "5 色", "6 色" };
    private static readonly int[] ShuffleSteps = { 42, 60, 78 };

    private readonly List<List<int>> _bottles = new();
    private readonly Stack<MoveRecord> _undo = new();
    private readonly Random _random;
    private readonly int[] _bestMoves = new int[DifficultyCount];

    private int _selected = -1;

    public WaterSortGame()
        : this(Environment.TickCount)
    {
    }

    public WaterSortGame(int seed)
    {
        _random = new Random(seed);
    }

    public WaterSortStatus Status { get; private set; } = WaterSortStatus.Ready;

    public WaterSortDifficulty Difficulty { get; private set; } = WaterSortDifficulty.Easy;

    public int Moves { get; private set; }

    public int Selected => _selected;

    public bool CanUndo => _undo.Count > 0;

    public IReadOnlyList<List<int>> Bottles => _bottles;

    public int ColorCount => ColorCountOf(Difficulty);

    public int BestMoves => _bestMoves[(int)Difficulty];

    public bool IsNewBest { get; private set; }

    public int BestMovesOf(WaterSortDifficulty difficulty) => _bestMoves[(int)difficulty];

    public static string DifficultyName(WaterSortDifficulty difficulty) =>
        DifficultyNames[(int)difficulty];

    public static int ColorCountOf(WaterSortDifficulty difficulty) =>
        difficulty switch
        {
            WaterSortDifficulty.Easy => 4,
            WaterSortDifficulty.Normal => 5,
            _ => 6
        };

    public void SetBestMoves(int easy, int normal, int hard)
    {
        _bestMoves[0] = Math.Max(0, easy);
        _bestMoves[1] = Math.Max(0, normal);
        _bestMoves[2] = Math.Max(0, hard);
    }

    public void Start(WaterSortDifficulty difficulty)
    {
        Difficulty = difficulty;
        Moves = 0;
        IsNewBest = false;
        _selected = -1;
        _undo.Clear();
        BuildShuffled(difficulty);
        Status = WaterSortStatus.Playing;
    }

    /// <summary>点瓶子：先选源瓶，再点目标瓶倒水；再次点源瓶取消选择。</summary>
    public WaterSortOutcome TapBottle(int index)
    {
        if (Status != WaterSortStatus.Playing || index < 0 || index >= _bottles.Count)
        {
            return WaterSortOutcome.Rejected;
        }

        if (_selected < 0)
        {
            if (_bottles[index].Count == 0)
            {
                return WaterSortOutcome.Rejected;
            }

            _selected = index;
            return WaterSortOutcome.Selected;
        }

        if (_selected == index)
        {
            _selected = -1;
            return WaterSortOutcome.Deselected;
        }

        int source = _selected;
        int moved = Pour(source, index);
        if (moved <= 0)
        {
            return WaterSortOutcome.Rejected;
        }

        _undo.Push(new MoveRecord(source, index, moved));
        Moves++;
        _selected = -1;

        if (IsSolved())
        {
            Status = WaterSortStatus.Over;
            int best = _bestMoves[(int)Difficulty];
            if (best == 0 || Moves < best)
            {
                _bestMoves[(int)Difficulty] = Moves;
                IsNewBest = true;
            }

            return WaterSortOutcome.Completed;
        }

        return WaterSortOutcome.Poured;
    }

    public bool Undo()
    {
        if (Status != WaterSortStatus.Playing || _undo.Count == 0)
        {
            return false;
        }

        MoveRecord move = _undo.Pop();
        List<int> source = _bottles[move.From];
        List<int> target = _bottles[move.To];
        for (int i = 0; i < move.Count; i++)
        {
            int color = target[target.Count - 1];
            target.RemoveAt(target.Count - 1);
            source.Add(color);
        }

        Moves = Math.Max(0, Moves - 1);
        _selected = -1;
        return true;
    }

    public bool IsSolved()
    {
        foreach (List<int> bottle in _bottles)
        {
            if (bottle.Count == 0)
            {
                continue;
            }

            if (bottle.Count != Capacity)
            {
                return false;
            }

            int first = bottle[0];
            for (int i = 1; i < bottle.Count; i++)
            {
                if (bottle[i] != first)
                {
                    return false;
                }
            }
        }

        return true;
    }

    /// <summary>把源瓶顶部同色的一段倒进目标瓶，返回倒了几格。</summary>
    private int Pour(int from, int to)
    {
        List<int> source = _bottles[from];
        List<int> target = _bottles[to];
        if (source.Count == 0)
        {
            return 0;
        }

        int color = source[source.Count - 1];
        int space = Capacity - target.Count;
        if (space <= 0)
        {
            return 0;
        }

        if (target.Count > 0 && target[target.Count - 1] != color)
        {
            return 0;
        }

        int run = 0;
        for (int i = source.Count - 1; i >= 0 && source[i] == color; i--)
        {
            run++;
        }

        int moved = Math.Min(run, space);
        for (int i = 0; i < moved; i++)
        {
            source.RemoveAt(source.Count - 1);
            target.Add(color);
        }

        return moved;
    }

    private void BuildShuffled(WaterSortDifficulty difficulty)
    {
        _bottles.Clear();
        int colors = ColorCountOf(difficulty);
        for (int color = 0; color < colors; color++)
        {
            var bottle = new List<int>(Capacity);
            for (int i = 0; i < Capacity; i++)
            {
                bottle.Add(color);
            }

            _bottles.Add(bottle);
        }

        _bottles.Add(new List<int>(Capacity));
        _bottles.Add(new List<int>(Capacity));

        // 打乱用的是「倒水的逆操作」：把某瓶顶部的一段液体挪到另一瓶顶部，允许落在不同颜色上。
        // 只接受「源瓶挪走后顶部仍是同色」或「源瓶被挪空」的挪法，这样正向倒回去一定合法，
        // 因此随机出来的局面保证可解。
        int steps = ShuffleSteps[(int)difficulty];
        int done = 0;
        int guard = 0;
        while (done < steps && guard < steps * 60)
        {
            guard++;
            int from = _random.Next(_bottles.Count);
            int to = _random.Next(_bottles.Count);
            if (from == to)
            {
                continue;
            }

            List<int> source = _bottles[from];
            List<int> target = _bottles[to];
            if (source.Count == 0)
            {
                continue;
            }

            int space = Capacity - target.Count;
            if (space <= 0)
            {
                continue;
            }

            int color = source[source.Count - 1];
            int run = 0;
            for (int i = source.Count - 1; i >= 0 && source[i] == color; i--)
            {
                run++;
            }

            int max = Math.Min(run, space);
            if (max <= 0)
            {
                continue;
            }

            int take = _random.Next(1, max + 1);
            if (take < run || take == source.Count)
            {
                for (int i = 0; i < take; i++)
                {
                    source.RemoveAt(source.Count - 1);
                    target.Add(color);
                }

                done++;
            }
        }

        // 极小概率仍然停在完成态，再拆一步
        if (IsSolved())
        {
            for (int from = 0; from < _bottles.Count; from++)
            {
                List<int> source = _bottles[from];
                if (source.Count < 2)
                {
                    continue;
                }

                for (int to = 0; to < _bottles.Count; to++)
                {
                    if (from == to || _bottles[to].Count >= Capacity)
                    {
                        continue;
                    }

                    int color = source[source.Count - 1];
                    source.RemoveAt(source.Count - 1);
                    _bottles[to].Add(color);
                    return;
                }
            }
        }
    }

    private readonly struct MoveRecord
    {
        public MoveRecord(int from, int to, int count)
        {
            From = from;
            To = to;
            Count = count;
        }

        public int From { get; }

        public int To { get; }

        public int Count { get; }
    }
}
