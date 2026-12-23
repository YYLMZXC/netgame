namespace NetGame.Reaction.Game;

/// <summary>一轮反应测试的状态。</summary>
public enum ReactionStatus
{
    Ready,
    Waiting,
    Go,
    TooSoon,
    Over
}

/// <summary>
/// 霓虹反应测试规则引擎：每轮先随机等待 1.2~3.0 秒再变绿，变绿后立刻点击测反应时间；
/// 抢跑算本轮失败、重来一次。五轮取平均，平均越低越好，最佳平均保存在这里。
/// 计时、随机等待与轮次都在引擎里，不引用任何浏览器 API。
/// </summary>
public sealed class ReactionGame
{
    public const int TotalRounds = 5;
    public const double MinDelay = 1.2;
    public const double MaxDelay = 3.0;

    private readonly Random _random;
    private readonly List<int> _results = new();

    public ReactionGame()
        : this(Environment.TickCount)
    {
    }

    public ReactionGame(int seed)
    {
        _random = new Random(seed);
    }

    public ReactionStatus Status { get; private set; } = ReactionStatus.Ready;

    public int Round { get; private set; } = 1;

    /// <summary>本轮等待还剩多少秒。</summary>
    public double DelayRemaining { get; private set; }

    /// <summary>变绿之后经过的秒数，也就是本轮反应时间。</summary>
    public double Elapsed { get; private set; }

    /// <summary>本轮成绩（毫秒），尚未测出为 0。</summary>
    public int LastMs { get; private set; }

    /// <summary>已经测出的各轮成绩。</summary>
    public IReadOnlyList<int> Results => _results;

    public int Best { get; private set; }

    public bool IsNewBest { get; private set; }

    public int AverageMs
    {
        get
        {
            if (_results.Count == 0)
            {
                return 0;
            }

            int total = 0;
            foreach (int value in _results)
            {
                total += value;
            }

            return total / _results.Count;
        }
    }

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        _results.Clear();
        LastMs = 0;
        Round = 1;
        IsNewBest = false;
        DelayRemaining = 0;
        Elapsed = 0;
        BeginRound();
    }

    /// <summary>推进等待与计时。</summary>
    public void Update(double dt)
    {
        if (dt <= 0)
        {
            return;
        }

        if (Status == ReactionStatus.Waiting)
        {
            DelayRemaining -= dt;
            if (DelayRemaining <= 0)
            {
                DelayRemaining = 0;
                Elapsed = 0;
                Status = ReactionStatus.Go;
            }

            return;
        }

        if (Status == ReactionStatus.Go)
        {
            Elapsed += dt;
        }
    }

    /// <summary>
    /// 点击或按键：等待中算抢跑（本轮重来），变绿后记录成绩并进入下一轮。
    /// 返回本轮成绩（毫秒），抢跑或不在对局中返回 0。
    /// </summary>
    public int Press()
    {
        switch (Status)
        {
            case ReactionStatus.Waiting:
                Status = ReactionStatus.TooSoon;
                return 0;
            case ReactionStatus.TooSoon:
                BeginRound();
                return 0;
            case ReactionStatus.Go:
                int ms = Math.Max(1, (int)Math.Round(Elapsed * 1000));
                LastMs = ms;
                _results.Add(ms);

                if (_results.Count >= TotalRounds)
                {
                    Status = ReactionStatus.Over;
                    int average = AverageMs;
                    if (Best == 0 || average < Best)
                    {
                        Best = average;
                        IsNewBest = true;
                    }
                }
                else
                {
                    Round = _results.Count + 1;
                    BeginRound();
                }

                return ms;
            default:
                return 0;
        }
    }

    private void BeginRound()
    {
        Status = ReactionStatus.Waiting;
        Elapsed = 0;
        DelayRemaining = MinDelay + _random.NextDouble() * (MaxDelay - MinDelay);
    }
}
