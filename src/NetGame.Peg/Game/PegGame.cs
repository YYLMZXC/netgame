namespace NetGame.Peg.Game;

/// <summary>
/// 霓虹孔明棋（单人跳棋）的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 7×7 十字棋盘，中心留空，棋子只能跳过相邻的一枚棋子落到空格上，被跳过的棋子拿走；
/// 无路可走时结算，剩余棋子越少越好，只剩中心一子为完美通关。
/// </summary>
public sealed class PegGame
{
    public const int Size = 7;
    public const int CellCount = Size * Size;
    public const int Center = 3 * Size + 3;

    private static readonly int[] Dr = { -1, 1, 0, 0 };
    private static readonly int[] Dc = { 0, 0, -1, 1 };

    private readonly int[] _pegs = new int[CellCount];
    private readonly List<(int From, int To, int Mid)> _history = new();

    public PegGame()
    {
        ResetBoard();
    }

    public PegStatus Status { get; private set; } = PegStatus.Ready;
    public int Selected { get; private set; } = -1;
    public int Moves { get; private set; }
    public int LastFrom { get; private set; } = -1;
    public int LastTo { get; private set; } = -1;
    public int BestPegs { get; private set; }
    public bool IsNewRecord { get; private set; }
    public bool Perfect { get; private set; }
    public int PegsLeft
    {
        get
        {
            int count = 0;
            for (int i = 0; i < CellCount; i++)
            {
                if (_pegs[i] == 1)
                {
                    count++;
                }
            }

            return count;
        }
    }

    /// <summary>十字棋盘：中间三行或中间三列的格子可用，四角不可用。</summary>
    public static bool IsValid(int index)
    {
        if (index < 0 || index >= CellCount)
        {
            return false;
        }

        int row = index / Size;
        int col = index % Size;
        return (row >= 2 && row <= 4) || (col >= 2 && col <= 4);
    }

    /// <summary>1 有棋子、0 空位、-1 棋盘外。</summary>
    public int At(int index)
    {
        if (!IsValid(index))
        {
            return -1;
        }

        return _pegs[index];
    }

    public void SetBest(int value)
    {
        if (value > 0 && (BestPegs == 0 || value < BestPegs))
        {
            BestPegs = value;
        }
    }

    /// <summary>开始一局：摆满棋子，中心留空。</summary>
    public void Start()
    {
        ResetBoard();
        Status = PegStatus.Running;
    }

    /// <summary>回到准备状态。</summary>
    public void Restart()
    {
        ResetBoard();
        Status = PegStatus.Ready;
    }

    private void ResetBoard()
    {
        for (int i = 0; i < CellCount; i++)
        {
            _pegs[i] = IsValid(i) ? 1 : 0;
        }

        _pegs[Center] = 0;
        _history.Clear();
        Selected = -1;
        Moves = 0;
        LastFrom = -1;
        LastTo = -1;
        Perfect = false;
        IsNewRecord = false;
    }

    /// <summary>点一下棋盘：点到棋子是选中，点到可落点是跳子。</summary>
    public TapOutcome Tap(int index)
    {
        if (Status != PegStatus.Running)
        {
            return TapOutcome.Idle;
        }

        if (!IsValid(index))
        {
            return TapOutcome.Illegal;
        }

        if (_pegs[index] == 1)
        {
            Selected = index;
            return TapOutcome.Selected;
        }

        if (Selected < 0 || !CanMove(Selected, index))
        {
            return TapOutcome.Illegal;
        }

        int from = Selected;
        int mid = (from + index) / 2;
        _pegs[from] = 0;
        _pegs[mid] = 0;
        _pegs[index] = 1;

        _history.Add((from, index, mid));
        LastFrom = from;
        LastTo = index;
        Selected = -1;
        Moves++;

        if (!HasMove())
        {
            Finish();
            return TapOutcome.Finished;
        }

        return TapOutcome.Moved;
    }

    public bool CanMove(int from, int to)
    {
        if (!IsValid(from) || !IsValid(to) || _pegs[from] != 1 || _pegs[to] != 0)
        {
            return false;
        }

        int fromRow = from / Size;
        int fromCol = from % Size;
        int toRow = to / Size;
        int toCol = to % Size;

        if (fromRow != toRow && fromCol != toCol)
        {
            return false;
        }

        if (Math.Abs(fromRow - toRow) + Math.Abs(fromCol - toCol) != 2)
        {
            return false;
        }

        int mid = (from + to) / 2;
        return IsValid(mid) && _pegs[mid] == 1;
    }

    /// <summary>当前选中棋子的全部可落点，供渲染层画提示。</summary>
    public int[] LegalTargets()
    {
        if (Status != PegStatus.Running || Selected < 0 || _pegs[Selected] != 1)
        {
            return Array.Empty<int>();
        }

        var targets = new List<int>(4);
        int row = Selected / Size;
        int col = Selected % Size;
        for (int d = 0; d < 4; d++)
        {
            int target = (row + Dr[d] * 2) * Size + (col + Dc[d] * 2);
            if (row + Dr[d] * 2 >= 0 && row + Dr[d] * 2 < Size
                && col + Dc[d] * 2 >= 0 && col + Dc[d] * 2 < Size
                && CanMove(Selected, target))
            {
                targets.Add(target);
            }
        }

        return targets.ToArray();
    }

    public bool Undo()
    {
        if (_history.Count == 0)
        {
            return false;
        }

        (int from, int to, int mid) = _history[^1];
        _history.RemoveAt(_history.Count - 1);

        _pegs[from] = 1;
        _pegs[mid] = 1;
        _pegs[to] = 0;
        Moves = Math.Max(0, Moves - 1);
        Selected = -1;
        LastFrom = -1;
        LastTo = -1;

        if (Status == PegStatus.Over)
        {
            Status = PegStatus.Running;
            Perfect = false;
        }

        return true;
    }

    private bool HasMove()
    {
        for (int index = 0; index < CellCount; index++)
        {
            if (_pegs[index] != 1)
            {
                continue;
            }

            int row = index / Size;
            int col = index % Size;
            for (int d = 0; d < 4; d++)
            {
                int row2 = row + Dr[d] * 2;
                int col2 = col + Dc[d] * 2;
                if (row2 < 0 || row2 >= Size || col2 < 0 || col2 >= Size)
                {
                    continue;
                }

                if (CanMove(index, row2 * Size + col2))
                {
                    return true;
                }
            }
        }

        return false;
    }

    private void Finish()
    {
        Status = PegStatus.Over;
        Selected = -1;
        Perfect = PegsLeft == 1 && _pegs[Center] == 1;

        if (BestPegs == 0 || PegsLeft < BestPegs)
        {
            BestPegs = PegsLeft;
            IsNewRecord = true;
        }
    }
}
