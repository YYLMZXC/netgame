namespace NetGame.Rps.Game;

/// <summary>一局猜拳的状态。</summary>
public enum RpsStatus
{
    Ready,
    Playing,
    Won,
    Lost
}

/// <summary>三种手势：石头、剪刀、布。</summary>
public enum RpsMove
{
    Rock,
    Scissors,
    Paper
}

/// <summary>单回合结果。</summary>
public enum RpsOutcome
{
    Draw,
    Win,
    Lose
}

/// <summary>单回合记录。</summary>
public sealed class RpsRound
{
    public RpsRound(RpsMove player, RpsMove cpu, RpsOutcome outcome)
    {
        Player = player;
        Cpu = cpu;
        Outcome = outcome;
    }

    public RpsMove Player { get; }

    public RpsMove Cpu { get; }

    public RpsOutcome Outcome { get; }
}

/// <summary>
/// 霓虹猜拳规则引擎：先赢三局者胜，平局只计入平局数、不推进比分。
/// 电脑随机出手，连胜与最佳连胜跨场次保留，不引用任何浏览器 API。
/// </summary>
public sealed class RpsGame
{
    public const int TargetWins = 3;

    private readonly Random _random;
    private readonly List<RpsRound> _history = new();

    public RpsGame()
        : this(Environment.TickCount)
    {
    }

    public RpsGame(int seed)
    {
        _random = new Random(seed);
    }

    public RpsStatus Status { get; private set; } = RpsStatus.Ready;

    public int PlayerWins { get; private set; }

    public int CpuWins { get; private set; }

    public int Draws { get; private set; }

    public int Rounds { get; private set; }

    public int Streak { get; private set; }

    public int BestStreak { get; private set; }

    public bool IsNewBest { get; private set; }

    public RpsMove? LastPlayer { get; private set; }

    public RpsMove? LastCpu { get; private set; }

    public RpsOutcome? LastOutcome { get; private set; }

    public IReadOnlyList<RpsRound> History => _history;

    public void SetBestStreak(int best) => BestStreak = Math.Max(0, best);

    public void Start()
    {
        PlayerWins = 0;
        CpuWins = 0;
        Draws = 0;
        Rounds = 0;
        _history.Clear();
        LastPlayer = null;
        LastCpu = null;
        LastOutcome = null;
        IsNewBest = false;
        Status = RpsStatus.Playing;
    }

    /// <summary>出一次手势；不在对局中返回 null。</summary>
    public RpsOutcome? Play(RpsMove move)
    {
        if (Status != RpsStatus.Playing)
        {
            return null;
        }

        RpsMove cpu = (RpsMove)_random.Next(3);
        RpsOutcome outcome = Judge(move, cpu);

        LastPlayer = move;
        LastCpu = cpu;
        LastOutcome = outcome;
        Rounds++;
        _history.Add(new RpsRound(move, cpu, outcome));

        switch (outcome)
        {
            case RpsOutcome.Win:
                PlayerWins++;
                Streak++;
                if (Streak > BestStreak)
                {
                    BestStreak = Streak;
                    IsNewBest = true;
                }

                break;
            case RpsOutcome.Lose:
                CpuWins++;
                Streak = 0;
                break;
            default:
                Draws++;
                break;
        }

        if (PlayerWins >= TargetWins)
        {
            Status = RpsStatus.Won;
        }
        else if (CpuWins >= TargetWins)
        {
            Status = RpsStatus.Lost;
        }

        return outcome;
    }

    /// <summary>石头赢剪刀、剪刀赢布、布赢石头，其余为平局。</summary>
    public static RpsOutcome Judge(RpsMove player, RpsMove cpu)
    {
        if (player == cpu)
        {
            return RpsOutcome.Draw;
        }

        return (player, cpu) switch
        {
            (RpsMove.Rock, RpsMove.Scissors) => RpsOutcome.Win,
            (RpsMove.Scissors, RpsMove.Paper) => RpsOutcome.Win,
            (RpsMove.Paper, RpsMove.Rock) => RpsOutcome.Win,
            _ => RpsOutcome.Lose
        };
    }

    public static string MoveName(RpsMove move) => move switch
    {
        RpsMove.Rock => "石头",
        RpsMove.Scissors => "剪刀",
        _ => "布"
    };
}
