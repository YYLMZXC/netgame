namespace NetGame.SnakesLadders.Game;

public enum SlStatus
{
    Ready,
    Playing,
    Won,
    Lost
}

/// <summary>
/// 霓虹蛇棋规则引擎：经典 100 格蛇梯棋盘，玩家与电脑轮流掷骰，先精确到达 100 者获胜。
/// 梯子向上、蛇向下、超过 100 原地不动，全部在纯 C# 中计算；骰子由种子随机序列决定，可复现。
/// </summary>
public sealed class SnakesLaddersGame
{
    public const int BoardSize = 100;

    // 经典蛇梯布局（起点 → 终点）
    private static readonly IReadOnlyDictionary<int, int> Ladders = new Dictionary<int, int>
    {
        { 1, 38 }, { 4, 14 }, { 9, 31 }, { 21, 42 }, { 28, 84 },
        { 36, 44 }, { 51, 67 }, { 71, 91 }, { 80, 100 }
    };

    private static readonly IReadOnlyDictionary<int, int> Snakes = new Dictionary<int, int>
    {
        { 16, 6 }, { 47, 26 }, { 49, 11 }, { 56, 53 }, { 62, 19 },
        { 64, 60 }, { 87, 24 }, { 93, 73 }, { 95, 75 }, { 98, 78 }
    };

    private readonly Random _random;

    public SnakesLaddersGame()
        : this(Environment.TickCount)
    {
    }

    public SnakesLaddersGame(int seed)
    {
        _random = new Random(seed);
    }

    public SlStatus Status { get; private set; } = SlStatus.Ready;

    public int PlayerPos { get; private set; }

    public int AiPos { get; private set; }

    public int Rolls { get; private set; }

    public int LastPlayerDie { get; private set; }

    public int LastAiDie { get; private set; }

    public int PlayerLadderFrom { get; private set; }

    public int PlayerLadderTo { get; private set; }

    public int AiLadderFrom { get; private set; }

    public int AiLadderTo { get; private set; }

    public int BestRolls { get; private set; }

    public bool IsNewBest { get; private set; }

    public void SetBest(int best) => BestRolls = best > 0 ? best : 0;

    public void Start()
    {
        PlayerPos = 0;
        AiPos = 0;
        Rolls = 0;
        LastPlayerDie = 0;
        LastAiDie = 0;
        PlayerLadderFrom = 0;
        PlayerLadderTo = 0;
        AiLadderFrom = 0;
        AiLadderTo = 0;
        IsNewBest = false;
        Status = SlStatus.Playing;
    }

    /// <summary>双方各掷一次骰（玩家先），返回本回合是否已分出胜负。</summary>
    public bool Roll()
    {
        if (Status != SlStatus.Playing)
        {
            return false;
        }

        Rolls++;
        ClearTransient();

        LastPlayerDie = _random.Next(1, 7);
        MovePlayer(LastPlayerDie);
        if (PlayerPos == BoardSize)
        {
            Status = SlStatus.Won;
            UpdateBest();
            return true;
        }

        LastAiDie = _random.Next(1, 7);
        MoveAi(LastAiDie);
        if (AiPos == BoardSize)
        {
            Status = SlStatus.Lost;
            return true;
        }

        return false;
    }

    private void MovePlayer(int die)
    {
        int target = PlayerPos + die;
        if (target > BoardSize)
        {
            return; // 超过 100 原地不动
        }

        PlayerPos = target;
        if (Ladders.TryGetValue(target, out var up))
        {
            PlayerLadderFrom = target;
            PlayerLadderTo = up;
            PlayerPos = up;
        }
        else if (Snakes.TryGetValue(target, out var down))
        {
            PlayerLadderFrom = target;
            PlayerLadderTo = down;
            PlayerPos = down;
        }
    }

    private void MoveAi(int die)
    {
        int target = AiPos + die;
        if (target > BoardSize)
        {
            return;
        }

        AiPos = target;
        if (Ladders.TryGetValue(target, out var up))
        {
            AiLadderFrom = target;
            AiLadderTo = up;
            AiPos = up;
        }
        else if (Snakes.TryGetValue(target, out var down))
        {
            AiLadderFrom = target;
            AiLadderTo = down;
            AiPos = down;
        }
    }

    private void ClearTransient()
    {
        PlayerLadderFrom = 0;
        PlayerLadderTo = 0;
        AiLadderFrom = 0;
        AiLadderTo = 0;
    }

    private void UpdateBest()
    {
        if (BestRolls <= 0 || Rolls < BestRolls)
        {
            BestRolls = Rolls;
            IsNewBest = true;
        }
    }

    public static bool IsLadderStart(int cell) => Ladders.ContainsKey(cell);

    public static bool IsSnakeHead(int cell) => Snakes.ContainsKey(cell);

    public static bool TryGetShortcut(int cell, out int to)
    {
        if (Ladders.TryGetValue(cell, out to)) return true;
        if (Snakes.TryGetValue(cell, out to)) return true;
        to = 0;
        return false;
    }

    public static IReadOnlyList<ShortcutInfo> Shortcuts { get; } = BuildShortcuts();

    private static IReadOnlyList<ShortcutInfo> BuildShortcuts()
    {
        var list = new List<ShortcutInfo>();
        foreach (var kv in Ladders) list.Add(new ShortcutInfo(kv.Key, kv.Value, true));
        foreach (var kv in Snakes) list.Add(new ShortcutInfo(kv.Key, kv.Value, false));
        return list;
    }
}

/// <summary>棋盘快捷方式（梯子或蛇）。</summary>
public readonly record struct ShortcutInfo(int From, int To, bool Ladder);
