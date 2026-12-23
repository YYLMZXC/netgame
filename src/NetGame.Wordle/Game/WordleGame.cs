namespace NetGame.Wordle.Game;

/// <summary>一局猜词的状态。</summary>
public enum WordleStatus
{
    Ready,
    Playing,
    Won,
    Lost
}

/// <summary>单词里每个字母的判定：灰、黄、绿。</summary>
public enum LetterMark
{
    Absent = 0,
    Present = 1,
    Correct = 2
}

/// <summary>一次提交的结果。</summary>
public sealed class GuessRecord
{
    public GuessRecord(string word, LetterMark[] marks)
    {
        Word = word;
        Marks = marks;
    }

    public string Word { get; }

    public LetterMark[] Marks { get; }
}

/// <summary>
/// 霓虹猜词规则引擎：六次机会猜一个五字母单词，提交后按「绿 = 位置正确、黄 = 字母存在但位置不对、
/// 灰 = 没有这个字母」给出反馈，重复字母按实际个数结算。最佳次数保存在这里，不依赖浏览器。
/// </summary>
public sealed class WordleGame
{
    public const int WordLength = 5;
    public const int MaxGuesses = 6;

    private static readonly string[] Answers =
    {
        "ABOUT", "ABOVE", "ACTOR", "ACUTE", "ADMIT", "ADOPT", "ADULT", "AFTER", "AGAIN", "AGENT",
        "AGREE", "ALARM", "ALBUM", "ALERT", "ALIKE", "ALIVE", "ALLOW", "ALONE", "ALONG", "ALTER",
        "AMONG", "ANGER", "ANGLE", "ANGRY", "APART", "APPLE", "APPLY", "ARENA", "ARGUE", "ARISE",
        "ASIDE", "ASSET", "AUDIO", "AUDIT", "AVOID", "AWARD", "AWARE", "BEACH", "BEGIN", "BEING",
        "BELOW", "BENCH", "BIRTH", "BLACK", "BLAME", "BLIND", "BLOCK", "BLOOD", "BOARD", "BOOST",
        "BOUND", "BRAIN", "BRAND", "BREAD", "BREAK", "BRIEF", "BRING", "BROAD", "BROWN", "BUILD",
        "BUYER", "CARRY", "CATCH", "CAUSE", "CHAIN", "CHAIR", "CHART", "CHASE", "CHEAP", "CHECK",
        "CHEST", "CHIEF", "CHILD", "CHOSE", "CIVIL", "CLAIM", "CLASS", "CLEAN", "CLEAR", "CLICK",
        "CLOCK", "CLOSE", "COACH", "COAST", "COULD", "COUNT", "COURT", "COVER", "CRAFT", "CRASH",
        "CREAM", "CRIME", "CROSS", "CROWD", "CROWN", "CURVE", "CYCLE", "DAILY", "DANCE", "DEALT",
        "DEATH", "DELAY", "DEPTH", "DOING", "DOUBT", "DOZEN", "DRAFT", "DRAMA", "DRAWN", "DREAM",
        "DRESS", "DRINK", "DRIVE", "EARLY", "EARTH", "EIGHT", "EMPTY", "ENEMY", "ENJOY", "ENTER",
        "ENTRY", "EQUAL", "ERROR", "EVENT", "EVERY", "EXACT", "EXIST", "EXTRA", "FAITH", "FALSE",
        "FAULT", "FIBER", "FIELD", "FIFTH", "FIGHT", "FINAL", "FIRST", "FIXED", "FLASH", "FLEET",
        "FLOOR", "FOCUS", "FORCE", "FORTH", "FORTY", "FORUM", "FOUND", "FRAME", "FRESH", "FRONT",
        "FRUIT", "FULLY", "FUNNY", "GIANT", "GIVEN", "GLASS", "GLOBE", "GOING", "GRACE", "GRADE",
        "GRAND", "GRANT", "GRASS", "GREAT", "GREEN", "GROUP", "GROWN", "GUARD", "GUESS", "GUEST",
        "GUIDE", "HAPPY", "HEART", "HEAVY", "HORSE", "HOTEL", "HOUSE", "HUMAN", "IDEAL", "IMAGE",
        "INDEX", "INNER", "INPUT", "ISSUE", "JOINT", "JUDGE", "KNOWN", "LABEL", "LARGE", "LASER",
        "LATER", "LAUGH", "LAYER", "LEARN", "LEASE", "LEAST", "LEAVE", "LEGAL", "LEVEL", "LIGHT",
        "LIMIT", "LOCAL", "LOGIC", "LOOSE", "LOWER", "LUCKY", "LUNCH", "MAGIC", "MAJOR", "MAKER",
        "MARCH", "MATCH", "MAYBE", "MAYOR", "METAL", "MIGHT", "MINOR", "MINUS", "MIXED", "MODEL",
        "MONEY", "MONTH", "MORAL", "MOTOR", "MOUNT", "MOUSE", "MOUTH", "MOVIE", "MUSIC", "NEVER",
        "NIGHT", "NOISE", "NORTH", "NOVEL", "NURSE", "OCCUR", "OCEAN", "OFFER", "OFTEN", "ORDER",
        "OTHER", "OUGHT", "OUTER", "OWNER", "PAINT", "PANEL", "PAPER", "PARTY", "PEACE", "PHASE",
        "PHONE", "PHOTO", "PIECE", "PILOT", "PITCH", "PLACE", "PLAIN", "PLANE", "PLANT", "PLATE",
        "POINT", "POUND", "POWER", "PRESS", "PRICE", "PRIDE", "PRIME", "PRINT", "PRIOR", "PRIZE",
        "PROOF", "PROUD", "PROVE", "QUICK", "QUIET", "QUITE", "RADIO", "RAISE", "RANGE", "RAPID",
        "REACH", "READY", "REALM", "REFER", "RELAX", "REPLY", "RIGHT", "RIGID", "RIVAL", "RIVER",
        "ROUGH", "ROUND", "ROUTE", "ROYAL", "RURAL", "SCALE", "SCENE", "SCOPE", "SCORE", "SENSE",
        "SERVE", "SEVEN", "SHALL", "SHAPE", "SHARE", "SHARP", "SHEET", "SHELF", "SHELL", "SHIFT",
        "SHINE", "SHIRT", "SHOCK", "SHOOT", "SHORT", "SHOWN", "SIGHT", "SILLY", "SINCE", "SIXTH",
        "SKILL", "SLEEP", "SLIDE", "SMALL", "SMART", "SMILE", "SMOKE", "SOLID", "SOLVE", "SORRY",
        "SOUND", "SOUTH", "SPACE", "SPEAK", "SPEED", "SPEND", "SPENT", "SPLIT", "SPOKE", "SPORT",
        "STAFF", "STAGE", "STAKE", "STAND", "START", "STATE", "STEAM", "STEEL", "STICK", "STILL",
        "STOCK", "STONE", "STOOD", "STORE", "STORM", "STORY", "STRIP", "STUDY", "STUFF", "STYLE",
        "SUGAR", "SUITE", "SUPER", "SWEET", "TABLE", "TAKEN", "TASTE", "TEACH", "TEETH", "THANK",
        "THEME", "THERE", "THESE", "THICK", "THING", "THINK", "THIRD", "THOSE", "THREE", "THREW",
        "THROW", "TIGHT", "TIMES", "TIRED", "TITLE", "TODAY", "TOPIC", "TOTAL", "TOUCH", "TOUGH",
        "TOWER", "TRACK", "TRADE", "TRAIN", "TREAT", "TREND", "TRIAL", "TRIED", "TRUCK", "TRULY",
        "TRUST", "TRUTH", "TWICE", "UNDER", "UNION", "UNITY", "UNTIL", "UPPER", "UPSET", "URBAN",
        "USAGE", "USUAL", "VALID", "VALUE", "VIDEO", "VISIT", "VITAL", "VOICE", "WASTE", "WATCH",
        "WATER", "WHEEL", "WHERE", "WHICH", "WHILE", "WHITE", "WHOLE", "WHOSE", "WOMAN", "WOMEN",
        "WORLD", "WORRY", "WORSE", "WORST", "WORTH", "WOULD", "WRITE", "WRONG", "WROTE", "YIELD",
        "YOUNG", "YOUTH"
    };

    private readonly Random _random;
    private readonly List<GuessRecord> _guesses = new();
    private readonly Dictionary<char, LetterMark> _keyboard = new();
    private string _answer = string.Empty;
    private string _input = string.Empty;

    public WordleGame()
        : this(Environment.TickCount)
    {
    }

    public WordleGame(int seed)
    {
        _random = new Random(seed);
    }

    public WordleStatus Status { get; private set; } = WordleStatus.Ready;

    public int Best { get; private set; }

    public bool IsNewBest { get; private set; }

    public string Input => _input;

    public IReadOnlyList<GuessRecord> Guesses => _guesses;

    /// <summary>结算后揭示答案，进行中为空串。</summary>
    public string Answer => Status is WordleStatus.Won or WordleStatus.Lost ? _answer : string.Empty;

    public int AttemptsLeft => MaxGuesses - _guesses.Count;

    public static int AnswerCount => Answers.Length;

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        _answer = Answers[_random.Next(Answers.Length)];
        _guesses.Clear();
        _keyboard.Clear();
        _input = string.Empty;
        Status = WordleStatus.Playing;
        IsNewBest = false;
    }

    public bool TypeLetter(char letter)
    {
        if (Status != WordleStatus.Playing || _input.Length >= WordLength)
        {
            return false;
        }

        char upper = char.ToUpperInvariant(letter);
        if (upper < 'A' || upper > 'Z')
        {
            return false;
        }

        _input += upper;
        return true;
    }

    public bool Backspace()
    {
        if (Status != WordleStatus.Playing || _input.Length == 0)
        {
            return false;
        }

        _input = _input[..^1];
        return true;
    }

    public void ClearInput()
    {
        _input = string.Empty;
    }

    /// <summary>提交当前输入，不足五个字母或已结束时返回 null。</summary>
    public GuessRecord? Submit()
    {
        if (Status != WordleStatus.Playing || _input.Length != WordLength)
        {
            return null;
        }

        string guess = _input;
        LetterMark[] marks = Judge(_answer, guess);
        var record = new GuessRecord(guess, marks);
        _guesses.Add(record);
        _input = string.Empty;

        for (int i = 0; i < guess.Length; i++)
        {
            char letter = guess[i];
            LetterMark mark = marks[i];
            if (!_keyboard.TryGetValue(letter, out LetterMark existing) || mark > existing)
            {
                _keyboard[letter] = mark;
            }
        }

        if (guess == _answer)
        {
            Status = WordleStatus.Won;
            int used = _guesses.Count;
            if (Best == 0 || used < Best)
            {
                Best = used;
                IsNewBest = true;
            }
        }
        else if (_guesses.Count >= MaxGuesses)
        {
            Status = WordleStatus.Lost;
        }

        return record;
    }

    /// <summary>已猜字母的键盘状态，未猜过的字母不在字典里。</summary>
    public LetterMark MarkOf(char letter) =>
        _keyboard.TryGetValue(char.ToUpperInvariant(letter), out LetterMark mark) ? mark : LetterMark.Absent;

    public bool HasTried(char letter) => _keyboard.ContainsKey(char.ToUpperInvariant(letter));

    /// <summary>两遍判定：先标绿，再在剩余位置里按实际个数标黄，重复字母不会多算。</summary>
    public static LetterMark[] Judge(string answer, string guess)
    {
        var marks = new LetterMark[WordLength];
        bool[] used = new bool[WordLength];

        for (int i = 0; i < WordLength; i++)
        {
            if (guess[i] == answer[i])
            {
                marks[i] = LetterMark.Correct;
                used[i] = true;
            }
        }

        for (int i = 0; i < WordLength; i++)
        {
            if (marks[i] == LetterMark.Correct)
            {
                continue;
            }

            for (int j = 0; j < WordLength; j++)
            {
                if (!used[j] && answer[j] == guess[i])
                {
                    marks[i] = LetterMark.Present;
                    used[j] = true;
                    break;
                }
            }
        }

        return marks;
    }
}
