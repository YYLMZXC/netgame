namespace NetGame.Memory.Game;

/// <summary>
/// 霓虹记忆翻牌的全部规则：不依赖浏览器 API，可在 WASM 与普通 .NET 中直接运行。
/// 每次翻开两张牌，图案相同即消除，不同则短暂停留后盖回；
/// 配对全部完成后结束，三档难度各自记录最少步数。
/// </summary>
public sealed class MemoryGame
{
    private const double FlipBackSeconds = 0.7;
    private const int DifficultyCount = 3;

    private static readonly (int Columns, int Rows)[] Difficulties =
    {
        (4, 3),
        (4, 4),
        (5, 4)
    };

    private readonly List<MemoryCard> _cards = new();
    private readonly Random _random;
    private readonly int[] _bestMoves = new int[DifficultyCount];

    private int _firstIndex = -1;
    private int _secondIndex = -1;
    private double _flipBackTimer;

    public MemoryGame(int? randomSeed = null)
    {
        _random = randomSeed.HasValue ? new Random(randomSeed.Value) : new Random();
        Columns = Difficulties[1].Columns;
        Rows = Difficulties[1].Rows;
        BuildBoard();
        Status = GameStatus.Ready;
    }

    public GameStatus Status { get; private set; } = GameStatus.Ready;
    public int Columns { get; private set; }
    public int Rows { get; private set; }
    public int Difficulty { get; private set; } = 1;
    public int Pairs => _cards.Count / 2;
    public int Matched { get; private set; }
    public int Moves { get; private set; }
    public double Elapsed { get; private set; }
    public IReadOnlyList<MemoryCard> Cards => _cards;
    public int BestMoves => _bestMoves[Difficulty];

    public int GetBestMoves(int difficulty)
    {
        return difficulty >= 0 && difficulty < DifficultyCount ? _bestMoves[difficulty] : 0;
    }

    public void SetBestMoves(int difficulty, int moves)
    {
        if (difficulty < 0 || difficulty >= DifficultyCount || moves <= 0)
        {
            return;
        }

        if (_bestMoves[difficulty] == 0 || moves < _bestMoves[difficulty])
        {
            _bestMoves[difficulty] = moves;
        }
    }

    /// <summary>开始一局：0 简单 4×3、1 普通 4×4、2 困难 5×4。</summary>
    public void Start(int difficulty)
    {
        Difficulty = Math.Clamp(difficulty, 0, DifficultyCount - 1);
        (int columns, int rows) = Difficulties[Difficulty];
        Columns = columns;
        Rows = rows;
        BuildBoard();
        Matched = 0;
        Moves = 0;
        Elapsed = 0;
        _firstIndex = -1;
        _secondIndex = -1;
        _flipBackTimer = 0;
        Status = GameStatus.Running;
    }

    public void Restart()
    {
        Start(Difficulty);
    }

    /// <summary>翻开一张牌；配对失败后的短暂等待期内不接受输入。</summary>
    public bool FlipAt(int index)
    {
        if (Status != GameStatus.Running || _flipBackTimer > 0)
        {
            return false;
        }

        if (index < 0 || index >= _cards.Count)
        {
            return false;
        }

        MemoryCard card = _cards[index];
        if (card.State != CardState.Hidden)
        {
            return false;
        }

        card.State = CardState.Revealed;

        if (_firstIndex < 0)
        {
            _firstIndex = index;
            return true;
        }

        _secondIndex = index;
        Moves++;

        if (_cards[_firstIndex].Value == card.Value)
        {
            _cards[_firstIndex].State = CardState.Matched;
            card.State = CardState.Matched;
            Matched++;
            _firstIndex = -1;
            _secondIndex = -1;

            if (Matched >= Pairs)
            {
                Status = GameStatus.Solved;
                if (_bestMoves[Difficulty] == 0 || Moves < _bestMoves[Difficulty])
                {
                    _bestMoves[Difficulty] = Moves;
                }
            }

            return true;
        }

        _flipBackTimer = FlipBackSeconds;
        return true;
    }

    public void Update(double dt)
    {
        if (Status != GameStatus.Running || dt <= 0)
        {
            return;
        }

        Elapsed += dt;

        if (_flipBackTimer <= 0)
        {
            return;
        }

        _flipBackTimer -= dt;
        if (_flipBackTimer > 0)
        {
            return;
        }

        _flipBackTimer = 0;
        if (_firstIndex >= 0)
        {
            _cards[_firstIndex].State = CardState.Hidden;
        }

        if (_secondIndex >= 0)
        {
            _cards[_secondIndex].State = CardState.Hidden;
        }

        _firstIndex = -1;
        _secondIndex = -1;
    }

    /// <summary>等待翻回的剩余时间，供界面做倒计时提示。</summary>
    public double FlipBackTimer => _flipBackTimer;

    private void BuildBoard()
    {
        _cards.Clear();
        int pairs = Columns * Rows / 2;

        for (int i = 0; i < pairs; i++)
        {
            _cards.Add(new MemoryCard { Value = i });
            _cards.Add(new MemoryCard { Value = i });
        }

        for (int i = _cards.Count - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (_cards[i], _cards[j]) = (_cards[j], _cards[i]);
        }
    }
}
