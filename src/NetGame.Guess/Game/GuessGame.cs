namespace NetGame.Guess.Game;

/// <summary>一局猜数字的状态。</summary>
public enum GuessStatus
{
    Ready,
    Playing,
    Won
}

/// <summary>每次猜测的方向。</summary>
public enum GuessHint
{
    Low,
    High,
    Correct
}

/// <summary>一次猜测记录。</summary>
public sealed class GuessRecord
{
    public GuessRecord(int value, GuessHint hint)
    {
        Value = value;
        Hint = hint;
    }

    public int Value { get; }

    public GuessHint Hint { get; }
}

/// <summary>
/// 霓虹猜数字规则引擎：随机一个 1~100 的整数，每次提交告诉你是大了还是小了，
/// 并收窄剩余区间；猜中后用了几次就是成绩，最少次数保存在这里。不引用任何浏览器 API。
/// </summary>
public sealed class GuessGame
{
    public const int MinNumber = 1;
    public const int MaxNumber = 100;

    private readonly Random _random;
    private readonly List<GuessRecord> _history = new();

    public GuessGame()
        : this(Environment.TickCount)
    {
    }

    public GuessGame(int seed)
    {
        _random = new Random(seed);
    }

    public GuessStatus Status { get; private set; } = GuessStatus.Ready;

    public int Attempts { get; private set; }

    public int BestAttempts { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>剩余可能区间的下界（含）。</summary>
    public int Low { get; private set; } = MinNumber;

    /// <summary>剩余可能区间的上界（含）。</summary>
    public int High { get; private set; } = MaxNumber;

    public IReadOnlyList<GuessRecord> History => _history;

    public GuessHint? LastHint => _history.Count == 0 ? null : _history[^1].Hint;

    public int LastGuess => _history.Count == 0 ? 0 : _history[^1].Value;

    /// <summary>结算后揭示答案，进行中为 0。</summary>
    public int Answer => Status == GuessStatus.Won ? _answer : 0;

    private int _answer;

    public void SetBest(int best) => BestAttempts = Math.Max(0, best);

    public void Start()
    {
        _answer = _random.Next(MinNumber, MaxNumber + 1);
        Attempts = 0;
        Low = MinNumber;
        High = MaxNumber;
        _history.Clear();
        IsNewBest = false;
        Status = GuessStatus.Playing;
    }

    /// <summary>提交一个数字；不在对局中或超出 1~100 返回 null。</summary>
    public GuessHint? Guess(int value)
    {
        if (Status != GuessStatus.Playing || value < MinNumber || value > MaxNumber)
        {
            return null;
        }

        Attempts++;
        GuessHint hint;
        if (value < _answer)
        {
            hint = GuessHint.Low;
            Low = Math.Max(Low, value + 1);
        }
        else if (value > _answer)
        {
            hint = GuessHint.High;
            High = Math.Min(High, value - 1);
        }
        else
        {
            hint = GuessHint.Correct;
            Status = GuessStatus.Won;
            if (BestAttempts == 0 || Attempts < BestAttempts)
            {
                BestAttempts = Attempts;
                IsNewBest = true;
            }
        }

        _history.Add(new GuessRecord(value, hint));
        return hint;
    }

    /// <summary>测试与调试用：读取答案。</summary>
    public int PeekAnswer() => _answer;
}
