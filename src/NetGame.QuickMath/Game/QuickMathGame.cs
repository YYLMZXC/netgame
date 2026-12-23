namespace NetGame.QuickMath.Game;

public enum QuickMathStatus { Ready, Playing, Over }

/// <summary>60 秒四选一速算。规则与计时推进不依赖浏览器。</summary>
public sealed class QuickMathGame
{
    private readonly Random _random;
    private readonly int[] _choices = new int[4];
    private int _answer;

    public QuickMathGame() : this(Environment.TickCount) { }
    public QuickMathGame(int seed) => _random = new Random(seed);

    public QuickMathStatus Status { get; private set; } = QuickMathStatus.Ready;
    public int SecondsLeft { get; private set; } = 60;
    public int Score { get; private set; }
    public int Streak { get; private set; }
    public int Best { get; private set; }
    public string Question { get; private set; } = "准备好了吗？";
    public IReadOnlyList<int> Choices => _choices;
    public string Feedback { get; private set; } = "选择正确答案，连续答对可得额外分数";

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        Score = 0;
        Streak = 0;
        SecondsLeft = 60;
        Status = QuickMathStatus.Playing;
        Feedback = "选择正确答案";
        NextQuestion();
    }

    /// <summary>无效选项不改变状态；答错扣两秒但不扣分。</summary>
    public bool? Choose(int index)
    {
        if (Status != QuickMathStatus.Playing || index is < 0 or > 3) return null;
        bool correct = _choices[index] == _answer;
        if (correct)
        {
            Streak++;
            Score += 10 + Math.Min(5, Streak - 1) * 2;
            Feedback = Streak > 1 ? $"答对！连对 {Streak} 题" : "答对！";
            NextQuestion();
        }
        else
        {
            Streak = 0;
            Feedback = $"再试试，答错扣 2 秒";
            Advance(2);
        }
        return correct;
    }

    public void Advance(int seconds)
    {
        if (Status != QuickMathStatus.Playing || seconds <= 0) return;
        SecondsLeft = Math.Max(0, SecondsLeft - seconds);
        if (SecondsLeft != 0) return;
        Status = QuickMathStatus.Over;
        Best = Math.Max(Best, Score);
    }

    private void NextQuestion()
    {
        int difficulty = Math.Min(3, Score / 100);
        int a, b;
        switch (_random.Next(3))
        {
            case 0:
                a = _random.Next(5, 25 + difficulty * 20);
                b = _random.Next(3, 20 + difficulty * 15);
                _answer = a + b;
                Question = $"{a} + {b} = ?";
                break;
            case 1:
                a = _random.Next(10, 30 + difficulty * 25);
                b = _random.Next(2, a + 1);
                _answer = a - b;
                Question = $"{a} − {b} = ?";
                break;
            default:
                a = _random.Next(2, 8 + difficulty * 2);
                b = _random.Next(2, 10 + difficulty * 2);
                _answer = a * b;
                Question = $"{a} × {b} = ?";
                break;
        }

        var options = new HashSet<int> { _answer };
        int spread = Math.Max(8, _answer / 4);
        while (options.Count < 4)
        {
            int candidate = _answer + _random.Next(-spread, spread + 1);
            if (candidate >= 0) options.Add(candidate);
        }
        int[] shuffled = options.OrderBy(_ => _random.Next()).ToArray();
        Array.Copy(shuffled, _choices, 4);
    }
}
