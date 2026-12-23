namespace NetGame.Stroop.Game;

/// <summary>一轮 Stroop 测试的状态。</summary>
public enum StroopStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>一种颜色：中文名 + 十六进制色值。</summary>
public sealed record StroopColor(string Name, string Hex);

/// <summary>
/// 霓虹 Stroop 色彩测试规则引擎：屏幕上显示一个表示颜色的词，
/// 但用另一种颜色的墨水书写；玩家必须选出墨水的颜色（而不是词义）。
/// 共 20 题，统计正确数、平均反应时；逻辑与计时全部在纯 C# 里完成。
/// </summary>
public sealed class StroopGame
{
    public static readonly StroopColor[] Colors =
    {
        new("红色", "#ef4444"),
        new("绿色", "#22c55e"),
        new("蓝色", "#3b82f6"),
        new("黄色", "#eab308"),
        new("紫色", "#a855f7"),
        new("青色", "#06b6d4"),
        new("橙色", "#f97316"),
        new("粉色", "#ec4899")
    };

    public const int TotalRounds = 20;
    public const int OptionsPerRound = 4;

    private readonly Random _random;
    private DateTime _roundStart;
    private long _reactionTotalMs;

    public StroopGame()
        : this(Environment.TickCount)
    {
    }

    public StroopGame(int seed)
    {
        _random = new Random(seed);
        Options = new int[OptionsPerRound];
    }

    public StroopStatus Status { get; private set; } = StroopStatus.Ready;

    /// <summary>当前题号（1 起）。</summary>
    public int Round { get; private set; }

    /// <summary>词义对应的颜色索引。</summary>
    public int WordColor { get; private set; }

    /// <summary>墨水颜色索引（正确答案）。</summary>
    public int InkColor { get; private set; }

    /// <summary>当前题的 4 个选项（颜色索引）。</summary>
    public int[] Options { get; }

    /// <summary>正确选项在 Options 里的下标。</summary>
    public int CorrectOption { get; private set; }

    public int Correct { get; private set; }

    public int Wrong { get; private set; }

    /// <summary>最近一次作答是否正确（用于反馈闪色）。</summary>
    public bool? LastCorrect { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public double AverageReactionMs =>
        Correct + Wrong == 0 ? 0 : (double)_reactionTotalMs / (Correct + Wrong);

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    public void Start()
    {
        Round = 0;
        Correct = 0;
        Wrong = 0;
        _reactionTotalMs = 0;
        LastCorrect = null;
        IsNewBest = false;
        Status = StroopStatus.Playing;
        NextRound();
    }

    private void NextRound()
    {
        WordColor = _random.Next(Colors.Length);
        do
        {
            InkColor = _random.Next(Colors.Length);
        }
        while (InkColor == WordColor);

        // 收集 4 个选项：正确答案 + 3 个其它颜色
        var pool = new List<int>();
        for (int i = 0; i < Colors.Length; i++)
        {
            if (i != InkColor)
            {
                pool.Add(i);
            }
        }

        // 随机抽 3 个干扰项
        for (int i = pool.Count - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (pool[i], pool[j]) = (pool[j], pool[i]);
        }

        Options[0] = InkColor;
        Options[1] = pool[0];
        Options[2] = pool[1];
        Options[3] = pool[2];

        // 打乱选项顺序并记录正确答案的位置
        for (int i = OptionsPerRound - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (Options[i], Options[j]) = (Options[j], Options[i]);
        }

        CorrectOption = 0;
        for (int i = 0; i < OptionsPerRound; i++)
        {
            if (Options[i] == InkColor)
            {
                CorrectOption = i;
                break;
            }
        }

        _roundStart = DateTime.UtcNow;
    }

    /// <summary>作答：选择第 optionIndex 个选项，返回是否答对。</summary>
    public bool Answer(int optionIndex)
    {
        if (Status != StroopStatus.Playing || optionIndex < 0 || optionIndex >= OptionsPerRound)
        {
            return false;
        }

        int reactionMs = (int)Math.Max(0, (DateTime.UtcNow - _roundStart).TotalMilliseconds);
        _reactionTotalMs += reactionMs;

        bool correct = Options[optionIndex] == InkColor;
        LastCorrect = correct;
        if (correct)
        {
            Correct++;
        }
        else
        {
            Wrong++;
        }

        Round++;
        if (Round >= TotalRounds)
        {
            Status = StroopStatus.Over;
            if (Correct > BestScore)
            {
                BestScore = Correct;
                IsNewBest = true;
            }
        }
        else
        {
            NextRound();
        }

        return correct;
    }
}
