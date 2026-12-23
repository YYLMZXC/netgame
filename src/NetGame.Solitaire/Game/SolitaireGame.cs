namespace NetGame.Solitaire.Game;

/// <summary>一局接龙的状态。</summary>
public enum SolitaireStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一次点击产生的反馈，渲染层据此决定音效。</summary>
public enum TapOutcome
{
    Idle,
    Rejected,
    Drawn,
    Recycled,
    Selected,
    Deselected,
    Moved,
    Flipped,
    Completed
}

/// <summary>牌面工具：牌用 0..51 的编号表示，花色 0 黑桃 / 1 红心 / 2 方块 / 3 梅花。</summary>
public static class SolitaireCard
{
    public const int SuitSpades = 0;
    public const int SuitHearts = 1;
    public const int SuitDiamonds = 2;
    public const int SuitClubs = 3;

    public static int Suit(int id) => id / 13;

    public static int Rank(int id) => id % 13 + 1;

    public static bool IsRed(int id) => Suit(id) is SuitHearts or SuitDiamonds;

    /// <summary>upper 落到 lower 上是否合法：点数小一、颜色相反。</summary>
    public static bool CanStack(int lower, int upper)
        => Rank(lower) == Rank(upper) + 1 && IsRed(lower) != IsRed(upper);

    /// <summary>card 能否接到收牌区顶部 top（top 为 -1 表示空）。</summary>
    public static bool CanFoundation(int top, int card)
        => top < 0
            ? Rank(card) == 1
            : Suit(top) == Suit(card) && Rank(card) == Rank(top) + 1;
}

/// <summary>
/// 霓虹纸牌接龙（Klondike）规则引擎：经典 7 列布局，发牌、翻牌堆、列间移动、收牌区与撤销全部在这里，
/// 不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class SolitaireGame
{
    public const int ColumnCount = 7;
    public const int FoundationCount = 4;

    private readonly List<int> _stock = new();
    private readonly List<int> _waste = new();
    private readonly List<int>[] _foundations = { new(), new(), new(), new() };
    private readonly List<int>[] _columns = { new(), new(), new(), new(), new(), new(), new() };
    private readonly int[] _faceUp = new int[ColumnCount];
    private readonly Stack<Snapshot> _history = new();

    // 0 未选牌，1 选中废牌堆顶，2 选中某一列的某张牌（连同其下的牌一起移动）。
    private int _selectKind;
    private int _selectColumn;
    private int _selectIndex;

    private double _time;

    public SolitaireStatus Status { get; private set; } = SolitaireStatus.Ready;

    public int Moves { get; private set; }

    public int TimeSeconds => (int)_time;

    public int BestSeconds { get; private set; }

    public int BestMoves { get; private set; }

    public bool IsNewTimeRecord { get; private set; }

    public bool IsNewMovesRecord { get; private set; }

    public bool CanUndo => _history.Count > 0;

    public int StockCount => _stock.Count;

    public int WasteCount => _waste.Count;

    public int WasteTop => _waste.Count == 0 ? -1 : _waste[^1];

    public int SelectKind => _selectKind;

    public int SelectColumn => _selectColumn;

    public int SelectIndex => _selectIndex;

    public int FoundationTop(int foundation)
        => _foundations[foundation].Count == 0 ? -1 : _foundations[foundation][^1];

    public int FoundationTotal
    {
        get
        {
            int total = 0;
            for (int i = 0; i < FoundationCount; i++)
            {
                total += _foundations[i].Count;
            }

            return total;
        }
    }

    public IReadOnlyList<int> Column(int column) => _columns[column];

    public int FaceUpCount(int column) => _faceUp[column];

    public void SetBest(int seconds, int moves)
    {
        BestSeconds = Math.Max(0, seconds);
        BestMoves = Math.Max(0, moves);
    }

    /// <summary>开新局；seed 为 0 时用随机种子，否则用于可复现的测试。</summary>
    public void Start(int seed = 0)
    {
        Random random = seed == 0 ? new Random() : new Random(seed);
        int[] deck = new int[52];
        for (int i = 0; i < deck.Length; i++)
        {
            deck[i] = i;
        }

        for (int i = deck.Length - 1; i > 0; i--)
        {
            int j = random.Next(i + 1);
            (deck[i], deck[j]) = (deck[j], deck[i]);
        }

        _stock.Clear();
        _waste.Clear();
        _history.Clear();
        for (int i = 0; i < FoundationCount; i++)
        {
            _foundations[i].Clear();
        }

        for (int i = 0; i < ColumnCount; i++)
        {
            _columns[i].Clear();
            _faceUp[i] = 0;
        }

        int cursor = 0;
        for (int column = 0; column < ColumnCount; column++)
        {
            for (int row = 0; row <= column; row++)
            {
                _columns[column].Add(deck[cursor++]);
            }

            _faceUp[column] = 1;
        }

        while (cursor < deck.Length)
        {
            _stock.Add(deck[cursor++]);
        }

        ClearSelection();
        Moves = 0;
        _time = 0;
        Status = SolitaireStatus.Running;
        IsNewTimeRecord = false;
        IsNewMovesRecord = false;
    }

    public void Update(double deltaSeconds)
    {
        if (Status != SolitaireStatus.Running || deltaSeconds <= 0)
        {
            return;
        }

        _time += deltaSeconds;
    }

    /// <summary>点击牌堆：抽一张，空堆时把废牌堆翻转回来。</summary>
    public TapOutcome TapStock()
    {
        if (Status != SolitaireStatus.Running)
        {
            return TapOutcome.Idle;
        }

        if (_stock.Count == 0)
        {
            if (_waste.Count == 0)
            {
                return TapOutcome.Rejected;
            }

            PushHistory();
            for (int i = _waste.Count - 1; i >= 0; i--)
            {
                _stock.Add(_waste[i]);
            }

            _waste.Clear();
            ClearSelection();
            return TapOutcome.Recycled;
        }

        PushHistory();
        int card = _stock[^1];
        _stock.RemoveAt(_stock.Count - 1);
        _waste.Add(card);
        ClearSelection();
        return TapOutcome.Drawn;
    }

    public TapOutcome TapWaste()
    {
        if (Status != SolitaireStatus.Running || _waste.Count == 0)
        {
            return Status == SolitaireStatus.Running ? TapOutcome.Rejected : TapOutcome.Idle;
        }

        if (_selectKind == 1)
        {
            ClearSelection();
            return TapOutcome.Deselected;
        }

        _selectKind = 1;
        _selectColumn = -1;
        _selectIndex = _waste.Count - 1;
        return TapOutcome.Selected;
    }

    public TapOutcome TapFoundation(int foundation)
    {
        if (Status != SolitaireStatus.Running)
        {
            return TapOutcome.Idle;
        }

        if (_selectKind == 0)
        {
            return TapOutcome.Deselected;
        }

        if (TrySendToFoundation(foundation))
        {
            return Status == SolitaireStatus.Over ? TapOutcome.Completed : TapOutcome.Moved;
        }

        ClearSelection();
        return TapOutcome.Rejected;
    }

    /// <summary>点击某一列；index 为该列中的第几张（0 为最底下一张），-1 表示点在该列空白处。</summary>
    public TapOutcome TapColumn(int column, int index)
    {
        if (Status != SolitaireStatus.Running || column < 0 || column >= ColumnCount)
        {
            return TapOutcome.Idle;
        }

        List<int> pile = _columns[column];
        int count = pile.Count;

        if (_selectKind != 0)
        {
            if (_selectKind == 2 && _selectColumn == column && _selectIndex == index)
            {
                ClearSelection();
                return TapOutcome.Deselected;
            }

            if (TrySendToColumn(column))
            {
                return Status == SolitaireStatus.Over ? TapOutcome.Completed : TapOutcome.Moved;
            }

            if (index >= 0 && index < count && index >= count - _faceUp[column])
            {
                _selectKind = 2;
                _selectColumn = column;
                _selectIndex = index;
                return TapOutcome.Selected;
            }

            ClearSelection();
            return TapOutcome.Rejected;
        }

        if (count == 0)
        {
            if (_waste.Count > 0)
            {
                _selectKind = 1;
                _selectColumn = -1;
                _selectIndex = _waste.Count - 1;
                if (TrySendToColumn(column))
                {
                    return Status == SolitaireStatus.Over ? TapOutcome.Completed : TapOutcome.Moved;
                }

                ClearSelection();
            }

            return TapOutcome.Rejected;
        }

        if (index < 0)
        {
            index = count - 1;
        }

        if (index < count - _faceUp[column])
        {
            if (index == count - 1)
            {
                PushHistory();
                _faceUp[column] = 1;
                return TapOutcome.Flipped;
            }

            return TapOutcome.Rejected;
        }

        _selectKind = 2;
        _selectColumn = column;
        _selectIndex = index;
        return TapOutcome.Selected;
    }

    /// <summary>把所有能安全收进底牌区的牌一次收走，返回收走的张数。</summary>
    public int AutoCollect()
    {
        if (Status != SolitaireStatus.Running)
        {
            return 0;
        }

        int collected = 0;
        while (true)
        {
            bool moved = false;

            if (_waste.Count > 0)
            {
                for (int foundation = 0; foundation < FoundationCount; foundation++)
                {
                    if (!SolitaireCard.CanFoundation(FoundationTop(foundation), _waste[^1]))
                    {
                        continue;
                    }

                    PushHistory();
                    int card = _waste[^1];
                    _waste.RemoveAt(_waste.Count - 1);
                    _foundations[foundation].Add(card);
                    Moves++;
                    collected++;
                    moved = true;
                    break;
                }
            }

            if (!moved)
            {
                for (int column = 0; column < ColumnCount && !moved; column++)
                {
                    List<int> pile = _columns[column];
                    if (pile.Count == 0)
                    {
                        continue;
                    }

                    for (int foundation = 0; foundation < FoundationCount; foundation++)
                    {
                        if (!SolitaireCard.CanFoundation(FoundationTop(foundation), pile[^1]))
                        {
                            continue;
                        }

                        PushHistory();
                        int card = pile[^1];
                        pile.RemoveAt(pile.Count - 1);
                        _faceUp[column] = Math.Min(_faceUp[column], pile.Count);
                        AutoFlip(column);
                        _foundations[foundation].Add(card);
                        Moves++;
                        collected++;
                        moved = true;
                        break;
                    }
                }
            }

            if (!moved)
            {
                break;
            }

            if (FoundationTotal == 52)
            {
                Status = SolitaireStatus.Over;
                UpdateRecords();
                break;
            }
        }

        ClearSelection();
        return collected;
    }

    public bool Undo()
    {
        if (_history.Count == 0)
        {
            return false;
        }

        Restore(_history.Pop());
        ClearSelection();
        return true;
    }

    private bool TrySendToFoundation(int foundation)
    {
        if (_selectKind == 1)
        {
            int card = _waste[^1];
            if (!SolitaireCard.CanFoundation(FoundationTop(foundation), card))
            {
                return false;
            }

            PushHistory();
            _waste.RemoveAt(_waste.Count - 1);
            _foundations[foundation].Add(card);
            ClearSelection();
            Moves++;
            CheckWin();
            return true;
        }

        if (_selectKind == 2)
        {
            List<int> pile = _columns[_selectColumn];
            if (_selectIndex != pile.Count - 1)
            {
                return false;
            }

            int card = pile[^1];
            if (!SolitaireCard.CanFoundation(FoundationTop(foundation), card))
            {
                return false;
            }

            PushHistory();
            pile.RemoveAt(pile.Count - 1);
            _faceUp[_selectColumn] = Math.Min(_faceUp[_selectColumn], pile.Count);
            AutoFlip(_selectColumn);
            _foundations[foundation].Add(card);
            ClearSelection();
            Moves++;
            CheckWin();
            return true;
        }

        return false;
    }

    private bool TrySendToColumn(int column)
    {
        List<int> destination = _columns[column];

        if (_selectKind == 1)
        {
            int card = _waste[^1];
            if (!CanPlaceOnColumn(destination, card))
            {
                return false;
            }

            PushHistory();
            _waste.RemoveAt(_waste.Count - 1);
            destination.Add(card);
            ClearSelection();
            Moves++;
            CheckWin();
            return true;
        }

        if (_selectKind == 2)
        {
            if (_selectColumn == column)
            {
                return false;
            }

            List<int> source = _columns[_selectColumn];
            int moving = source[_selectIndex];
            if (!CanPlaceOnColumn(destination, moving))
            {
                return false;
            }

            PushHistory();
            int amount = source.Count - _selectIndex;
            for (int i = _selectIndex; i < source.Count; i++)
            {
                destination.Add(source[i]);
            }

            source.RemoveRange(_selectIndex, amount);
            _faceUp[_selectColumn] = Math.Max(0, _faceUp[_selectColumn] - amount);
            AutoFlip(_selectColumn);
            _faceUp[column] = Math.Min(_faceUp[column] + amount, destination.Count);
            ClearSelection();
            Moves++;
            CheckWin();
            return true;
        }

        return false;
    }

    private static bool CanPlaceOnColumn(List<int> destination, int card)
    {
        if (destination.Count == 0)
        {
            return SolitaireCard.Rank(card) == 13;
        }

        return SolitaireCard.CanStack(destination[^1], card);
    }

    private void AutoFlip(int column)
    {
        if (_faceUp[column] == 0 && _columns[column].Count > 0)
        {
            _faceUp[column] = 1;
        }
    }

    private void CheckWin()
    {
        if (FoundationTotal != 52)
        {
            return;
        }

        Status = SolitaireStatus.Over;
        UpdateRecords();
    }

    private void UpdateRecords()
    {
        int seconds = Math.Max(1, (int)Math.Ceiling(_time));
        IsNewTimeRecord = BestSeconds == 0 || seconds < BestSeconds;
        IsNewMovesRecord = BestMoves == 0 || Moves < BestMoves;

        if (IsNewTimeRecord)
        {
            BestSeconds = seconds;
        }

        if (IsNewMovesRecord)
        {
            BestMoves = Moves;
        }
    }

    private void ClearSelection()
    {
        _selectKind = 0;
        _selectColumn = -1;
        _selectIndex = -1;
    }

    private void PushHistory()
    {
        if (_history.Count >= 160)
        {
            // Stack.ToArray 是栈顶在前，重建时倒着压回，丢掉最旧的一步。
            Snapshot[] kept = _history.ToArray();
            _history.Clear();
            for (int i = kept.Length - 2; i >= 0; i--)
            {
                _history.Push(kept[i]);
            }
        }

        _history.Push(Capture());
    }

    private Snapshot Capture()
    {
        var snapshot = new Snapshot
        {
            Stock = _stock.ToArray(),
            Waste = _waste.ToArray(),
            Foundations = new int[FoundationCount][],
            Columns = new int[ColumnCount][],
            FaceUp = (int[])_faceUp.Clone(),
            Moves = Moves
        };

        for (int i = 0; i < FoundationCount; i++)
        {
            snapshot.Foundations[i] = _foundations[i].ToArray();
        }

        for (int i = 0; i < ColumnCount; i++)
        {
            snapshot.Columns[i] = _columns[i].ToArray();
        }

        return snapshot;
    }

    private void Restore(Snapshot snapshot)
    {
        _stock.Clear();
        _stock.AddRange(snapshot.Stock);
        _waste.Clear();
        _waste.AddRange(snapshot.Waste);

        for (int i = 0; i < FoundationCount; i++)
        {
            _foundations[i].Clear();
            _foundations[i].AddRange(snapshot.Foundations[i]);
        }

        for (int i = 0; i < ColumnCount; i++)
        {
            _columns[i].Clear();
            _columns[i].AddRange(snapshot.Columns[i]);
            _faceUp[i] = snapshot.FaceUp[i];
        }

        Moves = snapshot.Moves;
        Status = SolitaireStatus.Running;
    }

    private sealed class Snapshot
    {
        public int[] Stock { get; set; } = Array.Empty<int>();

        public int[] Waste { get; set; } = Array.Empty<int>();

        public int[][] Foundations { get; set; } = Array.Empty<int[]>();

        public int[][] Columns { get; set; } = Array.Empty<int[]>();

        public int[] FaceUp { get; set; } = Array.Empty<int>();

        public int Moves { get; set; }
    }
}
