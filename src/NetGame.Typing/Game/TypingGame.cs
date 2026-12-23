namespace NetGame.Typing.Game;

/// <summary>打字测试的状态。</summary>
public enum TypingStatus
{
    Ready,
    Running,
    Over
}

/// <summary>
/// 霓虹打字测试规则引擎：三十秒内尽快敲出屏幕上的单词，敲错字母会断连击并计入错误。
/// 每敲对一个单词得一分并累加连击，最终按「每分钟词数」结算，最佳词数保存在这里。
/// 计时与输入都在引擎里，不引用任何浏览器 API。
/// </summary>
public sealed class TypingGame
{
    public const double Duration = 30;
    public const int WordsPerMinuteBasis = 5;

    private static readonly string[] Words =
    {
        "code", "game", "neon", "byte", "loop", "stack", "array", "class", "async", "build",
        "cache", "chunk", "click", "cloud", "debug", "digit", "event", "fetch", "field", "frame",
        "graph", "index", "input", "logic", "macro", "merge", "model", "mount", "music", "node",
        "pixel", "point", "query", "queue", "radio", "regex", "route", "scale", "scope", "score",
        "shard", "shell", "shift", "shoot", "skill", "slide", "smart", "sound", "space", "spark",
        "speed", "stage", "start", "state", "steam", "still", "store", "style", "swift", "table",
        "theme", "timer", "token", "touch", "trace", "track", "train", "trend", "trial", "truck",
        "trust", "tuple", "unity", "value", "video", "virus", "visit", "voice", "wheel", "width",
        "world", "write", "yield", "zebra", "alpha", "bravo", "delta", "echo", "gamma", "hotel",
        "india", "juliet", "lima", "mike", "night", "oscar", "papa", "quebec", "romeo", "sierra"
    };

    private readonly Random _random;

    public TypingGame()
        : this(Environment.TickCount)
    {
    }

    public TypingGame(int seed)
    {
        _random = new Random(seed);
    }

    public TypingStatus Status { get; private set; } = TypingStatus.Ready;

    public string CurrentWord { get; private set; } = string.Empty;

    public string Input { get; private set; } = string.Empty;

    public int WordsTyped { get; private set; }

    public int Errors { get; private set; }

    public int Combo { get; private set; }

    public int BestCombo { get; private set; }

    public double Remaining { get; private set; } = Duration;

    public int BestWords { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>每分钟词数：按「每词五个字符」的惯例折算。</summary>
    public int Wpm
    {
        get
        {
            double elapsed = Math.Max(1, Duration - Remaining);
            int chars = WordsTyped * WordsPerMinuteBasis;
            return (int)Math.Round(chars / WordsPerMinuteBasis / (elapsed / 60));
        }
    }

    public void SetBest(int best) => BestWords = Math.Max(0, best);

    public void Start()
    {
        Status = TypingStatus.Running;
        WordsTyped = 0;
        Errors = 0;
        Combo = 0;
        BestCombo = 0;
        Remaining = Duration;
        Input = string.Empty;
        IsNewBest = false;
        CurrentWord = NextWord();
    }

    public void Update(double dt)
    {
        if (Status != TypingStatus.Running || dt <= 0)
        {
            return;
        }

        Remaining = Math.Max(0, Remaining - dt);
        if (Remaining <= 0)
        {
            Status = TypingStatus.Over;
            if (WordsTyped > BestWords)
            {
                BestWords = WordsTyped;
                IsNewBest = true;
            }
        }
    }

    /// <summary>敲一个字母：正确则追加，错误则计入错误并断连击。</summary>
    public bool TypeLetter(char letter)
    {
        if (Status != TypingStatus.Running)
        {
            return false;
        }

        char lower = char.ToLowerInvariant(letter);
        if (lower < 'a' || lower > 'z')
        {
            return false;
        }

        int index = Input.Length;
        if (index >= CurrentWord.Length)
        {
            return false;
        }

        if (CurrentWord[index] != lower)
        {
            Errors++;
            Combo = 0;
            return false;
        }

        Input += lower;
        if (Input.Length == CurrentWord.Length)
        {
            WordsTyped++;
            Combo++;
            if (Combo > BestCombo)
            {
                BestCombo = Combo;
            }

            Input = string.Empty;
            CurrentWord = NextWord();
        }

        return true;
    }

    public bool Backspace()
    {
        if (Status != TypingStatus.Running || Input.Length == 0)
        {
            return false;
        }

        Input = Input[..^1];
        return true;
    }

    private string NextWord()
    {
        return Words[_random.Next(Words.Length)];
    }
}
