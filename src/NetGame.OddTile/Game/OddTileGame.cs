namespace NetGame.OddTile.Game;

public enum OddTileStatus { Ready, Playing, Over }

/// <summary>限时找异色方块规则，全部状态可在普通 .NET 环境运行。</summary>
public sealed class OddTileGame
{
    private readonly Random _random;
    private static readonly string[] Colors = { "#22d3ee", "#a78bfa", "#fb7185", "#fbbf24", "#4ade80" };
    private static readonly string[] OddColors = { "#0891b2", "#7c3aed", "#e11d48", "#d97706", "#16a34a" };
    private int _colorIndex;

    public OddTileGame() : this(Environment.TickCount) { }
    public OddTileGame(int seed) => _random = new Random(seed);

    public OddTileStatus Status { get; private set; } = OddTileStatus.Ready;
    public int Level { get; private set; }
    public int Score { get; private set; }
    public int Best { get; private set; }
    public int Lives { get; private set; } = 3;
    public int SecondsLeft { get; private set; } = 45;
    public int Size => Math.Min(6, 2 + (Level - 1) / 3);
    public int OddIndex { get; private set; }
    public string TileColor => Colors[_colorIndex];
    public string OddColor => OddColors[_colorIndex];
    public string Feedback { get; private set; } = "找出颜色不同的一块";

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        Status = OddTileStatus.Playing;
        Level = 1;
        Score = 0;
        Lives = 3;
        SecondsLeft = 45;
        Feedback = "找出颜色不同的一块";
        NewBoard();
    }

    /// <summary>越界与结束状态不变；选错失去一条命。</summary>
    public bool? Pick(int index)
    {
        if (Status != OddTileStatus.Playing || index < 0 || index >= Size * Size) return null;
        if (index == OddIndex)
        {
            Score += 10 + Math.Min(Level, 10);
            Level++;
            Feedback = "找对了！进入下一关";
            NewBoard();
            return true;
        }

        Lives--;
        Feedback = "不是这块，仔细看！";
        if (Lives == 0) End();
        return false;
    }

    public void Advance(int seconds)
    {
        if (Status != OddTileStatus.Playing || seconds <= 0) return;
        SecondsLeft = Math.Max(0, SecondsLeft - seconds);
        if (SecondsLeft == 0) End();
    }

    private void NewBoard()
    {
        _colorIndex = _random.Next(Colors.Length);
        OddIndex = _random.Next(Size * Size);
    }

    private void End()
    {
        Status = OddTileStatus.Over;
        Best = Math.Max(Best, Score);
    }
}
