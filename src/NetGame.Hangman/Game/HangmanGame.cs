namespace NetGame.Hangman.Game;

/// <summary>霓虹吊死鬼状态。</summary>
public enum HangmanStatus
{
    Ready,
    Playing,
    Won,
    Lost
}

/// <summary>
/// 霓虹吊死鬼规则引擎：随机抽取一个英文单词，玩家逐字母猜测。
/// 猜错 6 次即失败，猜对全部字母进入下一词并累计得分。
/// 抽词、判定、得分全部在纯 C# 里完成。
/// </summary>
public sealed class HangmanGame
{
    public const int MaxWrong = 6;

    private static readonly (string Text, string Category)[] Words =
    {
        ("BLAZOR", "技术"), ("WEBASSEMBLY", "技术"), ("COMPILER", "技术"),
        ("KEYBOARD", "电脑"), ("MONITOR", "电脑"), ("NETWORK", "电脑"),
        ("JUPITER", "行星"), ("NEPTUNE", "行星"), ("MERCURY", "行星"),
        ("ELEPHANT", "动物"), ("GIRAFFE", "动物"), ("PENGUIN", "动物"),
        ("DOLPHIN", "动物"), ("KANGAROO", "动物"), ("BUTTERFLY", "动物"),
        ("MOUNTAIN", "自然"), ("WATERFALL", "自然"), ("RAINBOW", "自然"),
        ("VOLCANO", "自然"), ("GLACIER", "自然"),
        ("GUITAR", "乐器"), ("VIOLIN", "乐器"), ("TRUMPET", "乐器"),
        ("PYTHON", "语言"), ("RUST", "语言"), ("KOTLIN", "语言"),
        ("CRYSTAL", "矿物"), ("DIAMOND", "矿物"), ("EMERALD", "矿物"),
        ("TORNADO", "天气"), ("THUNDER", "天气"), ("AVALANCHE", "天气"),
        ("DINOSAUR", "生物"), ("OCTOPUS", "生物"), ("CHAMELEON", "生物"),
        ("ADVENTURE", "主题"), ("TREASURE", "主题"), ("LIGHTHOUSE", "建筑"),
        ("UMBRELLA", "物品"), ("TELESCOPE", "物品"), ("MICROSCOPE", "物品"),
        ("CHOCOLATE", "食物"), ("STRAWBERRY", "食物"), ("PINEAPPLE", "食物"),
        ("SNORKEL", "运动"), ("SKATEBOARD", "运动")
    };

    private readonly Random _random;
    private readonly HashSet<char> _guessed = new();
    private readonly List<char> _wrong = new();

    private string _word = string.Empty;
    private string _category = string.Empty;

    public HangmanGame()
        : this(Environment.TickCount)
    {
    }

    public HangmanGame(int seed)
    {
        _random = new Random(seed);
    }

    public HangmanStatus Status { get; private set; } = HangmanStatus.Ready;

    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public int WrongCount => _wrong.Count;

    public int LivesLeft => Math.Max(0, MaxWrong - _wrong.Count);

    public string Word => _word;

    public string Category => _category;

    public IReadOnlyList<char> WrongLetters => _wrong;

    public bool HasTried(char letter) => _guessed.Contains(Normalize(letter));

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    /// <summary>单词的展示形式：已猜中的字母显示，其余用下划线。</summary>
    public string Revealed()
    {
        var chars = new char[_word.Length];
        for (int i = 0; i < _word.Length; i++)
        {
            chars[i] = _guessed.Contains(_word[i]) ? _word[i] : '_';
        }

        return new string(chars);
    }

    public void Start()
    {
        Score = 0;
        IsNewBest = false;
        PickWord();
        Status = HangmanStatus.Playing;
    }

    /// <summary>猜对后进入下一词，保留累计得分。</summary>
    public void NextWord()
    {
        if (Status != HangmanStatus.Won)
        {
            return;
        }

        PickWord();
        Status = HangmanStatus.Playing;
    }

    /// <summary>猜一个字母，返回该字母在单词中的出现次数（0 表示猜错或无效）。</summary>
    public int Guess(char letter)
    {
        if (Status != HangmanStatus.Playing)
        {
            return 0;
        }

        char c = Normalize(letter);
        if (c < 'A' || c > 'Z')
        {
            return 0;
        }

        if (_guessed.Contains(c))
        {
            return 0;
        }

        _guessed.Add(c);

        int count = 0;
        foreach (char ch in _word)
        {
            if (ch == c) count++;
        }

        if (count == 0)
        {
            _wrong.Add(c);
            if (_wrong.Count >= MaxWrong)
            {
                Lose();
            }
        }
        else if (IsFullyRevealed())
        {
            Win();
        }

        return count;
    }

    private bool IsFullyRevealed()
    {
        foreach (char ch in _word)
        {
            if (!_guessed.Contains(ch))
            {
                return false;
            }
        }

        return true;
    }

    private void Win()
    {
        Status = HangmanStatus.Won;
        int reward = _word.Length * 10 + LivesLeft * 5;
        Score += reward;
        UpdateBest();
    }

    private void Lose()
    {
        Status = HangmanStatus.Lost;
        UpdateBest();
    }

    private void UpdateBest()
    {
        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }
    }

    private void PickWord()
    {
        _guessed.Clear();
        _wrong.Clear();
        var pick = Words[_random.Next(Words.Length)];
        _word = pick.Text;
        _category = pick.Category;
    }

    private static char Normalize(char c)
    {
        if (c >= 'a' && c <= 'z')
        {
            return (char)(c - 32);
        }

        return c;
    }
}
