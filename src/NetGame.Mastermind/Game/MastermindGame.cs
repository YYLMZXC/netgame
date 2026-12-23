namespace NetGame.Mastermind.Game;

/// <summary>一局密码破译的状态。</summary>
public enum MastermindStatus
{
    Ready,
    Guessing,
    Over
}

/// <summary>整局结局。</summary>
public enum MastermindResult
{
    None,
    Won,
    Lost
}

/// <summary>一次操作的反馈。</summary>
public enum MastermindOutcome
{
    Idle,
    Invalid,
    Placed,
    Removed,
    Submitted,
    Won,
    Lost
}

/// <summary>一条历史猜测与它的判定结果。</summary>
public sealed class GuessRecord
{
    public int[] Slots { get; init; } = Array.Empty<int>();

    public int Exact { get; init; }

    public int Partial { get; init; }
}

/// <summary>
/// 霓虹密码破译规则引擎：4 位密码、6 种颜色可重复，玩家最多猜 10 次。
/// 每次提交给出「位置与颜色都对」和「颜色对但位置不对」两个数字；
/// 猜中、次数耗尽、最少次数纪录都在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class MastermindGame
{
    public const int SlotCount = 4;
    public const int ColorCount = 6;
    public const int MaxAttempts = 10;

    private static readonly string[] ColorNames = { "红", "蓝", "绿", "黄", "紫", "青" };

    private readonly int[] _secret = new int[SlotCount];
    private readonly int[] _current = new int[SlotCount];
    private readonly List<GuessRecord> _history = new();
    private readonly Random _random;

    public MastermindGame()
        : this(Environment.TickCount)
    {
    }

    public MastermindGame(int seed)
    {
        _random = new Random(seed);
        Array.Fill(_current, -1);
        GenerateSecret();
    }

    public MastermindStatus Status { get; private set; } = MastermindStatus.Ready;

    public MastermindResult Result { get; private set; } = MastermindResult.None;

    public int BestGuesses { get; private set; }

    public bool IsNewBest { get; private set; }

    public int AttemptsUsed => _history.Count;

    public int AttemptsLeft => Math.Max(0, MaxAttempts - _history.Count);

    public IReadOnlyList<GuessRecord> History => _history;

    /// <summary>当前这一行已经放好的颜色，-1 表示空位。</summary>
    public IReadOnlyList<int> Current => _current;

    public IReadOnlyList<int> Secret => _secret;

    public static string ColorName(int color) =>
        color >= 0 && color < ColorNames.Length ? ColorNames[color] : "?";

    public void SetBest(int guesses)
    {
        BestGuesses = Math.Max(0, guesses);
    }

    public void Start()
    {
        Array.Fill(_current, -1);
        _history.Clear();
        Result = MastermindResult.None;
        IsNewBest = false;
        GenerateSecret();
        Status = MastermindStatus.Guessing;
    }

    /// <summary>放下一个颜色，自动填到最左边的空位。</summary>
    public MastermindOutcome TapColor(int color)
    {
        if (Status != MastermindStatus.Guessing || color < 0 || color >= ColorCount)
        {
            return MastermindOutcome.Invalid;
        }

        for (int i = 0; i < SlotCount; i++)
        {
            if (_current[i] < 0)
            {
                _current[i] = color;
                return MastermindOutcome.Placed;
            }
        }

        return MastermindOutcome.Invalid;
    }

    /// <summary>点当前行某一格把它清空。</summary>
    public MastermindOutcome TapSlot(int index)
    {
        if (Status != MastermindStatus.Guessing || index < 0 || index >= SlotCount || _current[index] < 0)
        {
            return MastermindOutcome.Invalid;
        }

        _current[index] = -1;
        return MastermindOutcome.Removed;
    }

    public bool ClearGuess()
    {
        if (Status != MastermindStatus.Guessing)
        {
            return false;
        }

        bool any = false;
        for (int i = 0; i < SlotCount; i++)
        {
            if (_current[i] >= 0)
            {
                any = true;
                _current[i] = -1;
            }
        }

        return any;
    }

    public MastermindOutcome Submit()
    {
        if (Status != MastermindStatus.Guessing)
        {
            return MastermindOutcome.Invalid;
        }

        for (int i = 0; i < SlotCount; i++)
        {
            if (_current[i] < 0)
            {
                return MastermindOutcome.Invalid;
            }
        }

        int exact = 0;
        var secretCounts = new int[ColorCount];
        var guessCounts = new int[ColorCount];
        for (int i = 0; i < SlotCount; i++)
        {
            if (_current[i] == _secret[i])
            {
                exact++;
            }
            else
            {
                secretCounts[_secret[i]]++;
                guessCounts[_current[i]]++;
            }
        }

        int partial = 0;
        for (int color = 0; color < ColorCount; color++)
        {
            partial += Math.Min(secretCounts[color], guessCounts[color]);
        }

        _history.Add(new GuessRecord
        {
            Slots = (int[])_current.Clone(),
            Exact = exact,
            Partial = partial
        });

        Array.Fill(_current, -1);

        if (exact == SlotCount)
        {
            Status = MastermindStatus.Over;
            Result = MastermindResult.Won;
            bool newBest = BestGuesses == 0 || _history.Count < BestGuesses;
            if (newBest)
            {
                BestGuesses = _history.Count;
                IsNewBest = true;
            }

            return MastermindOutcome.Won;
        }

        if (_history.Count >= MaxAttempts)
        {
            Status = MastermindStatus.Over;
            Result = MastermindResult.Lost;
            return MastermindOutcome.Lost;
        }

        return MastermindOutcome.Submitted;
    }

    private void GenerateSecret()
    {
        for (int i = 0; i < SlotCount; i++)
        {
            _secret[i] = _random.Next(ColorCount);
        }
    }
}
