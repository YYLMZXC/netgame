namespace NetGame.DiceDuel.Game;

/// <summary>霓虹骰子比大小：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class DiceDuelGame
{
    public enum DdStatus { Ready, Resolved }
    public enum DdOutcome { Win, Lose, Push }

    public const int StartCredits = 100;
    public const int MinBet = 5;
    public const int MaxBet = 50;
    public const int DefaultBet = 10;

    private readonly Random _rng;

    public DdStatus Status { get; private set; } = DdStatus.Ready;
    public int Credits { get; private set; } = StartCredits;
    public int Bet { get; private set; } = DefaultBet;
    public int Round { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }

    public int PlayerDie1 { get; private set; }
    public int PlayerDie2 { get; private set; }
    public int DealerDie1 { get; private set; }
    public int DealerDie2 { get; private set; }
    public DdOutcome Outcome { get; private set; } = DdOutcome.Push;

    public int PlayerSum => PlayerDie1 + PlayerDie2;
    public int DealerSum => DealerDie1 + DealerDie2;

    public DiceDuelGame() : this(Environment.TickCount)
    {
    }

    public DiceDuelGame(int seed)
    {
        _rng = new Random(seed);
        Best = StartCredits;
    }

    public void Start()
    {
        Credits = StartCredits;
        Bet = DefaultBet;
        Round = 0;
        IsNewBest = false;
        Best = Math.Max(Best, StartCredits);
        Status = DdStatus.Ready;
        PlayerDie1 = PlayerDie2 = DealerDie1 = DealerDie2 = 0;
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public bool SetBet(int bet)
    {
        if (bet < MinBet || bet > MaxBet || bet > Credits)
        {
            return false;
        }

        Bet = bet;
        return true;
    }

    /// <summary>掷一局：返回本次结果。破产后进入 Resolved 且无法再掷。</summary>
    public DdOutcome Roll()
    {
        if (Credits <= 0)
        {
            Status = DdStatus.Resolved;
            Outcome = DdOutcome.Lose;
            return Outcome;
        }

        if (Bet > Credits)
        {
            Bet = Credits;
        }

        Round++;
        PlayerDie1 = _rng.Next(1, 7);
        PlayerDie2 = _rng.Next(1, 7);
        DealerDie1 = _rng.Next(1, 7);
        DealerDie2 = _rng.Next(1, 7);

        int ps = PlayerSum;
        int ds = DealerSum;
        if (ps > ds)
        {
            Outcome = DdOutcome.Win;
            Credits += Bet;
        }
        else if (ps < ds)
        {
            Outcome = DdOutcome.Lose;
            Credits -= Bet;
        }
        else
        {
            Outcome = DdOutcome.Push;
        }

        if (Credits > Best)
        {
            Best = Credits;
            IsNewBest = true;
        }

        Status = DdStatus.Resolved;
        return Outcome;
    }

    public bool CanRoll => Credits > 0;
}
