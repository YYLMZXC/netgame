namespace NetGame.Flood.Game;

/// <summary>霓虹色彩泛滥：纯 C# 规则引擎，零浏览器依赖。从左上角泛洪染色，限步染满全盘。</summary>
public sealed class FloodGame
{
    public enum FlStatus { Ready, Playing, Over }

    public enum FlEvent { None, Flood, Win, Lose }

    public const int Size = 14;
    public const int ColorCount = 6;
    public const int MaxMoves = 25;
    public const int TotalCells = Size * Size;
    public const double Cell = 30;
    public const double FieldWidth = Size * Cell;
    public const double FieldHeight = Size * Cell;

    private readonly Random _rng;
    private readonly int[] _board = new int[TotalCells];

    public FlStatus Status { get; private set; } = FlStatus.Ready;
    public bool Won { get; private set; }
    public int Moves { get; private set; }
    public int MovesLeft => MaxMoves - Moves;
    public int CurrentColor => _board[0];
    public int FilledCount { get; private set; }
    public int Coverage => FilledCount * 100 / TotalCells;
    public int Score { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public FlEvent LastEvent { get; private set; } = FlEvent.None;

    public FloodGame() : this(Environment.TickCount)
    {
    }

    public FloodGame(int seed)
    {
        _rng = new Random(seed);
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Start()
    {
        Status = FlStatus.Playing;
        Won = false;
        Moves = 0;
        Score = 0;
        IsNewBest = false;
        LastEvent = FlEvent.None;
        for (int i = 0; i < TotalCells; i++)
        {
            _board[i] = _rng.Next(ColorCount);
        }

        FilledCount = CountRegion(_board[0]);
    }

    public int ColorAt(int index) => _board[index];

    /// <summary>选择新颜色，从左上角连通区域泛洪蔓延。</summary>
    public void Flood(int color)
    {
        LastEvent = FlEvent.None;
        if (Status != FlStatus.Playing || color < 0 || color >= ColorCount || color == _board[0])
        {
            return;
        }

        int oldColor = _board[0];
        var queue = new Queue<int>();
        queue.Enqueue(0);
        _board[0] = color;
        while (queue.Count > 0)
        {
            int index = queue.Dequeue();
            foreach (int neighbor in Neighbors(index))
            {
                if (_board[neighbor] == oldColor)
                {
                    _board[neighbor] = color;
                    queue.Enqueue(neighbor);
                }
            }
        }

        Moves++;
        FilledCount = CountRegion(color);
        LastEvent = FlEvent.Flood;

        if (FilledCount >= TotalCells)
        {
            Won = true;
            Status = FlStatus.Over;
            Score = 100 + MovesLeft * 15;
            LastEvent = FlEvent.Win;
            UpdateBest();
        }
        else if (Moves >= MaxMoves)
        {
            Status = FlStatus.Over;
            Score = Coverage;
            LastEvent = FlEvent.Lose;
            UpdateBest();
        }
    }

    private void UpdateBest()
    {
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }

    private int CountRegion(int color)
    {
        var seen = new bool[TotalCells];
        var queue = new Queue<int>();
        queue.Enqueue(0);
        seen[0] = true;
        int count = 0;
        while (queue.Count > 0)
        {
            int index = queue.Dequeue();
            count++;
            foreach (int neighbor in Neighbors(index))
            {
                if (!seen[neighbor] && _board[neighbor] == color)
                {
                    seen[neighbor] = true;
                    queue.Enqueue(neighbor);
                }
            }
        }

        return count;
    }

    private static IEnumerable<int> Neighbors(int index)
    {
        int col = index % Size;
        int row = index / Size;
        if (col > 0) yield return index - 1;
        if (col < Size - 1) yield return index + 1;
        if (row > 0) yield return index - Size;
        if (row < Size - 1) yield return index + Size;
    }
}
