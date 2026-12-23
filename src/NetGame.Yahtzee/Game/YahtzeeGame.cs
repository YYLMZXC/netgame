namespace NetGame.Yahtzee.Game;

/// <summary>霓虹游艇骰子：纯 C# 规则引擎，零浏览器依赖。13 回合，每回合最多掷 3 次。</summary>
public sealed class YahtzeeGame
{
    public enum YzStatus { Ready, Playing, Over }

    public enum YzEvent { None, Roll, Hold, Score, Yahtzee, Finish }

    public const int DiceCount = 5;
    public const int CategoryCount = 13;
    public const int RollsPerTurn = 3;
    public const int UpperBonusThreshold = 63;
    public const int UpperBonus = 35;

    public static readonly string[] CategoryNames =
    {
        "一点", "二点", "三点", "四点", "五点", "六点",
        "三条", "四条", "葫芦", "小顺", "大顺", "游艇", "机会"
    };

    private readonly Random _rng;
    private readonly int[] _dice = new int[DiceCount];
    private readonly bool[] _held = new bool[DiceCount];
    private readonly int?[] _scores = new int?[CategoryCount];
    private int _turnRolls;

    public YzStatus Status { get; private set; } = YzStatus.Ready;
    public IReadOnlyList<int> Dice => _dice;
    public IReadOnlyList<bool> Held => _held;
    public IReadOnlyList<int?> Scores => _scores;
    public int RollsLeft => RollsPerTurn - _turnRolls;
    public bool HasRolled => _turnRolls > 0;
    public int Round { get; private set; } = 1;
    public int UpperSum { get; private set; }
    public int Bonus { get; private set; }
    public int Total { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public YzEvent LastEvent { get; private set; } = YzEvent.None;

    public YahtzeeGame() : this(Environment.TickCount)
    {
    }

    public YahtzeeGame(int seed)
    {
        _rng = new Random(seed);
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Start()
    {
        Status = YzStatus.Playing;
        Array.Clear(_dice);
        Array.Clear(_held);
        Array.Clear(_scores);
        _turnRolls = 0;
        Round = 1;
        UpperSum = 0;
        Bonus = 0;
        Total = 0;
        IsNewBest = false;
        LastEvent = YzEvent.None;
    }

    public void Roll()
    {
        LastEvent = YzEvent.None;
        if (Status != YzStatus.Playing || RollsLeft <= 0)
        {
            return;
        }

        for (int i = 0; i < DiceCount; i++)
        {
            if (!_held[i])
            {
                _dice[i] = _rng.Next(1, 7);
            }
        }

        _turnRolls++;
        LastEvent = YzEvent.Roll;
    }

    public void ToggleHold(int index)
    {
        LastEvent = YzEvent.None;
        if (Status != YzStatus.Playing || !HasRolled || index < 0 || index >= DiceCount)
        {
            return;
        }

        _held[index] = !_held[index];
        LastEvent = YzEvent.Hold;
    }

    /// <summary>把当前骰面计入某个未使用的类别，进入下一回合。</summary>
    public void ScoreCategory(int category)
    {
        LastEvent = YzEvent.None;
        if (Status != YzStatus.Playing || !HasRolled
            || category < 0 || category >= CategoryCount || _scores[category] is not null)
        {
            return;
        }

        int points = Evaluate(category, _dice);
        _scores[category] = points;
        Total += points;
        if (category < 6)
        {
            UpperSum += points;
            if (Bonus == 0 && UpperSum >= UpperBonusThreshold)
            {
                Bonus = UpperBonus;
                Total += UpperBonus;
            }
        }

        LastEvent = category == 11 && points == 50 ? YzEvent.Yahtzee : YzEvent.Score;

        if (Round >= CategoryCount)
        {
            Status = YzStatus.Over;
            LastEvent = YzEvent.Finish;
            if (Total > Best)
            {
                Best = Total;
                IsNewBest = true;
            }
            return;
        }

        Round++;
        _turnRolls = 0;
        Array.Clear(_held);
    }

    /// <summary>未使用类别的当前骰面预览分；未掷骰返回 null。</summary>
    public int? Preview(int category)
    {
        if (category < 0 || category >= CategoryCount || _scores[category] is not null || !HasRolled)
        {
            return null;
        }

        return Evaluate(category, _dice);
    }

    public static int Evaluate(int category, IReadOnlyList<int> dice)
    {
        var counts = new int[7];
        int sum = 0;
        foreach (int value in dice)
        {
            counts[value]++;
            sum += value;
        }

        switch (category)
        {
            case >= 0 and <= 5:
                return counts[category + 1] * (category + 1);
            case 6: // 三条
                return AnyAtLeast(counts, 3) ? sum : 0;
            case 7: // 四条
                return AnyAtLeast(counts, 4) ? sum : 0;
            case 8: // 葫芦（3+2，五连也算）
                bool hasThree = false;
                bool hasPair = false;
                for (int v = 1; v <= 6; v++)
                {
                    if (counts[v] == 3) hasThree = true;
                    if (counts[v] == 2) hasPair = true;
                    if (counts[v] == 5) return 25;
                }
                return hasThree && hasPair ? 25 : 0;
            case 9: // 小顺
                return HasRun(counts, 4) ? 30 : 0;
            case 10: // 大顺
                return HasRun(counts, 5) ? 40 : 0;
            case 11: // 游艇
                return AnyAtLeast(counts, 5) ? 50 : 0;
            default: // 机会
                return sum;
        }
    }

    private static bool AnyAtLeast(int[] counts, int n)
    {
        for (int v = 1; v <= 6; v++)
        {
            if (counts[v] >= n)
            {
                return true;
            }
        }

        return false;
    }

    private static bool HasRun(int[] counts, int length)
    {
        int run = 0;
        for (int v = 1; v <= 6; v++)
        {
            run = counts[v] > 0 ? run + 1 : 0;
            if (run >= length)
            {
                return true;
            }
        }

        return false;
    }
}
