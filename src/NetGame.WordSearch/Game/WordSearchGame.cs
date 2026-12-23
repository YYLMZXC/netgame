namespace NetGame.WordSearch.Game;

/// <summary>霓虹找单词状态。</summary>
public enum WordSearchStatus
{
    Ready,
    Playing,
    Complete
}

/// <summary>
/// 霓虹找单词规则引擎：在 N×N 字母网格中藏入若干单词（横、竖、斜，正反向均可），
/// 玩家拖选一条直线，若字母序列（或其逆序）命中某个未找到的单词即得分。
/// 网格生成、单词摆放、选中判定、计时全部在纯 C# 中完成。
/// </summary>
public sealed class WordSearchGame
{
    public const int Size = 10;

    private static readonly string[] WordBank =
    {
        "BLAZOR", "DOTNET", "CANVAS", "PIXEL", "RENDER",
        "ENGINE", "SCRIPT", "TARGET", "VERTEX", "KEYPAD"
    };

    private static readonly (int Dr, int Dc)[] Directions =
    {
        (0, 1), (0, -1), (1, 0), (-1, 0),
        (1, 1), (1, -1), (-1, 1), (-1, -1)
    };

    private readonly Random _random;
    private char[,] _grid = new char[Size, Size];
    private readonly List<PlacedWord> _words = new();
    private readonly HashSet<int> _foundCells = new();
    private double _lastTimestamp = -1;
    private double _elapsedMs;

    public WordSearchGame()
        : this(Environment.TickCount)
    {
    }

    public WordSearchGame(int seed)
    {
        _random = new Random(seed);
    }

    public WordSearchStatus Status { get; private set; } = WordSearchStatus.Ready;

    public int FoundCount => _words.Count(w => w.Found);

    public int TotalCount => _words.Count;

    public int ElapsedSeconds => (int)(_elapsedMs / 1000);

    public int BestTimeSeconds { get; private set; }

    public bool IsNewBest { get; private set; }

    public void SetBest(int bestSeconds) => BestTimeSeconds = Math.Max(0, bestSeconds);

    public IReadOnlyList<WordSnapshot> Words => _words.Select(w => new WordSnapshot(w.Text, w.Found)).ToList();

    /// <summary>已找到单词覆盖的所有格子（展平索引）。</summary>
    public IReadOnlyList<int> FoundCells => _foundCells.ToList();

    /// <summary>行优先展平的 100 个字母字符串。</summary>
    public string GridString()
    {
        var chars = new char[Size * Size];
        for (int r = 0; r < Size; r++)
        {
            for (int c = 0; c < Size; c++)
            {
                chars[r * Size + c] = _grid[r, c];
            }
        }

        return new string(chars);
    }

    public void Start()
    {
        _grid = new char[Size, Size];
        _words.Clear();
        _foundCells.Clear();
        _elapsedMs = 0;
        _lastTimestamp = -1;
        IsNewBest = false;

        PlaceWords();
        FillBlanks();

        Status = WordSearchStatus.Playing;
    }

    public void Update(double timestampMs)
    {
        if (Status != WordSearchStatus.Playing)
        {
            _lastTimestamp = timestampMs;
            return;
        }

        double dt;
        if (_lastTimestamp < 0)
        {
            dt = 0;
        }
        else
        {
            dt = timestampMs - _lastTimestamp;
            if (dt < 0) dt = 0;
            if (dt > 100) dt = 100;
        }
        _lastTimestamp = timestampMs;
        _elapsedMs += dt;
    }

    /// <summary>从 (r1,c1) 拖到 (r2,c2) 选中一条直线，返回是否命中单词。</summary>
    public bool TrySelect(int r1, int c1, int r2, int c2)
    {
        if (Status != WordSearchStatus.Playing)
        {
            return false;
        }

        if (!InBounds(r1, c1) || !InBounds(r2, c2))
        {
            return false;
        }

        int dr = Math.Sign(r2 - r1);
        int dc = Math.Sign(c2 - c1);
        int steps = Math.Max(Math.Abs(r2 - r1), Math.Abs(c2 - c1));

        // 必须是直线（横、竖或 45° 斜）
        if (steps == 0)
        {
            return false;
        }

        var line = new char[steps + 1];
        for (int i = 0; i <= steps; i++)
        {
            int r = r1 + dr * i;
            int c = c1 + dc * i;
            if (!InBounds(r, c))
            {
                return false;
            }

            line[i] = _grid[r, c];
        }

        string forward = new string(line);
        string reverse = new string(line.Reverse().ToArray());

        PlacedWord? match = null;
        bool reversed = false;
        foreach (var word in _words)
        {
            if (word.Found)
            {
                continue;
            }

            if (word.Text == forward)
            {
                match = word;
                reversed = false;
                break;
            }

            if (word.Text == reverse)
            {
                match = word;
                reversed = true;
                break;
            }
        }

        if (match is null)
        {
            return false;
        }

        match.Found = true;
        int startR = reversed ? r2 : r1;
        int startC = reversed ? c2 : c1;
        int stepR = reversed ? -dr : dr;
        int stepC = reversed ? -dc : dc;
        for (int i = 0; i < match.Text.Length; i++)
        {
            int r = startR + stepR * i;
            int c = startC + stepC * i;
            _foundCells.Add(r * Size + c);
        }

        if (_words.All(w => w.Found))
        {
            Complete();
        }

        return true;
    }

    private void Complete()
    {
        Status = WordSearchStatus.Complete;
        int seconds = ElapsedSeconds;
        if (BestTimeSeconds == 0 || seconds < BestTimeSeconds)
        {
            BestTimeSeconds = seconds;
            IsNewBest = true;
        }
    }

    private void PlaceWords()
    {
        foreach (string word in WordBank)
        {
            bool placed = false;
            for (int attempt = 0; attempt < 80 && !placed; attempt++)
            {
                var (dr, dc) = Directions[_random.Next(Directions.Length)];
                int r = _random.Next(Size);
                int c = _random.Next(Size);
                if (TryPlace(word, r, c, dr, dc))
                {
                    _words.Add(new PlacedWord(word));
                    placed = true;
                }
            }
        }
    }

    private bool TryPlace(string word, int r, int c, int dr, int dc)
    {
        int endR = r + dr * (word.Length - 1);
        int endC = c + dc * (word.Length - 1);
        if (!InBounds(endR, endC))
        {
            return false;
        }

        for (int i = 0; i < word.Length; i++)
        {
            int rr = r + dr * i;
            int cc = c + dc * i;
            char existing = _grid[rr, cc];
            if (existing != '\0' && existing != word[i])
            {
                return false;
            }
        }

        for (int i = 0; i < word.Length; i++)
        {
            _grid[r + dr * i, c + dc * i] = word[i];
        }

        return true;
    }

    private void FillBlanks()
    {
        for (int r = 0; r < Size; r++)
        {
            for (int c = 0; c < Size; c++)
            {
                if (_grid[r, c] == '\0')
                {
                    _grid[r, c] = (char)('A' + _random.Next(26));
                }
            }
        }
    }

    private static bool InBounds(int r, int c) => r >= 0 && r < Size && c >= 0 && c < Size;

    private sealed class PlacedWord
    {
        public string Text { get; }
        public bool Found { get; set; }

        public PlacedWord(string text)
        {
            Text = text;
        }
    }
}

/// <summary>给渲染层用的单词快照。</summary>
public readonly record struct WordSnapshot(string Text, bool Found);
