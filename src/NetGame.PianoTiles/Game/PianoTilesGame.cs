namespace NetGame.PianoTiles.Game;

/// <summary>霓虹钢琴块状态。</summary>
public enum PianoTilesStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>
/// 霓虹钢琴块规则引擎：4 车道，每排只有一个黑块，黑块不断下落。
/// 点中最下面一排的黑块得分，点到白块或漏掉黑块（越过底线）即结束。
/// 下落、生成、判定全部在纯 C# 里完成。
/// </summary>
public sealed class PianoTilesGame
{
    public const int Lanes = 4;
    public const float ScreenW = 520;
    public const float ScreenH = 560;
    public const float RowHeight = 140f;

    private const float BaseSpeed = 260f;
    private const float MaxSpeed = 620f;
    private const float SpeedPerTile = 10f;

    private readonly Random _random;
    private readonly List<Row> _rows = new();
    private double _lastTimestamp = -1;

    public PianoTilesGame()
        : this(Environment.TickCount)
    {
    }

    public PianoTilesGame(int seed)
    {
        _random = new Random(seed);
    }

    public PianoTilesStatus Status { get; private set; } = PianoTilesStatus.Ready;

    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public float Speed { get; private set; }

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    public IReadOnlyList<RowSnapshot> Rows
    {
        get
        {
            var list = new List<RowSnapshot>(_rows.Count);
            foreach (var row in _rows)
            {
                list.Add(new RowSnapshot(row.Y, row.BlackLane, row.Tapped));
            }

            return list;
        }
    }

    public void Start()
    {
        _rows.Clear();
        Score = 0;
        IsNewBest = false;
        Speed = BaseSpeed;
        _lastTimestamp = -1;

        // 初始铺满屏幕，最上面一排藏在屏幕外上方
        float y = -RowHeight;
        while (y < ScreenH)
        {
            _rows.Add(new Row(y, _random.Next(Lanes), false));
            y += RowHeight;
        }

        Status = PianoTilesStatus.Playing;
    }

    public void Update(double timestampMs)
    {
        if (Status != PianoTilesStatus.Playing)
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
            dt = (timestampMs - _lastTimestamp) / 1000.0;
            if (dt < 0) dt = 0;
            if (dt > 0.05) dt = 0.05;
        }
        _lastTimestamp = timestampMs;

        if (dt <= 0)
        {
            return;
        }

        float dts = (float)dt;
        Speed = Math.Min(MaxSpeed, BaseSpeed + Score * SpeedPerTile);

        foreach (var row in _rows)
        {
            row.Y += Speed * dts;
        }

        // 移除完全落出底部的排
        _rows.RemoveAll(r => r.Y > ScreenH + RowHeight);

        // 顶部补排：只要最上面那排顶部已进入屏幕，就在它上方再补一排
        while (true)
        {
            float topY = float.MaxValue;
            foreach (var row in _rows)
            {
                if (row.Y < topY) topY = row.Y;
            }

            if (_rows.Count == 0 || topY > -RowHeight)
            {
                float newY = _rows.Count == 0 ? -RowHeight : topY - RowHeight;
                _rows.Add(new Row(newY, _random.Next(Lanes), false));
            }
            else
            {
                break;
            }
        }

        // 漏点判定：有未点的黑块其顶部已越过底线
        foreach (var row in _rows)
        {
            if (!row.Tapped && row.Y > ScreenH)
            {
                GameOver();
                return;
            }
        }
    }

    /// <summary>点击第 lane 条车道（0..Lanes-1），返回是否点中正确黑块。</summary>
    public bool Tap(int lane)
    {
        if (Status != PianoTilesStatus.Playing)
        {
            return false;
        }

        if (lane < 0 || lane >= Lanes)
        {
            return false;
        }

        Row? target = null;
        foreach (var row in _rows)
        {
            if (row.Tapped)
            {
                continue;
            }

            // 只考虑顶部还在底线之上的排
            if (row.Y > ScreenH)
            {
                continue;
            }

            if (target is null || row.Y > target.Y)
            {
                target = row;
            }
        }

        if (target is null)
        {
            return false;
        }

        if (target.BlackLane != lane)
        {
            GameOver();
            return false;
        }

        target.Tapped = true;
        Score++;
        return true;
    }

    private void GameOver()
    {
        if (Status != PianoTilesStatus.Playing)
        {
            return;
        }

        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }

        Status = PianoTilesStatus.Over;
    }

    private sealed class Row
    {
        public float Y;
        public readonly int BlackLane;
        public bool Tapped;

        public Row(float y, int blackLane, bool tapped)
        {
            Y = y;
            BlackLane = blackLane;
            Tapped = tapped;
        }
    }
}

/// <summary>给渲染层用的只读排快照。</summary>
public readonly record struct RowSnapshot(float Y, int BlackLane, bool Tapped);
