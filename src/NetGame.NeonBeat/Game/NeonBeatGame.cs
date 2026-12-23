namespace NetGame.NeonBeat.Game;

/// <summary>霓虹节拍状态。</summary>
public enum NeonBeatStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>单个音符的状态。</summary>
public enum NoteState
{
    Pending,
    Hit,
    Missed
}

/// <summary>一次按键的判定。</summary>
public enum BeatJudge
{
    None,
    Perfect,
    Great,
    Good,
    Empty
}

/// <summary>谱面上的一个音符：落在第几轨、第几秒到达判定线。</summary>
public sealed class BeatNote
{
    public BeatNote(float hitTime, int lane)
    {
        HitTime = hitTime;
        Lane = lane;
    }

    public float HitTime { get; }
    public int Lane { get; }
    public NoteState State { get; internal set; } = NoteState.Pending;
}

/// <summary>
/// 霓虹节拍规则引擎：四轨音符按固定谱面落下，在判定窗口内按对应轨道即可得分；
/// 越接近判定线得分越高，连击会追加奖励；漏掉音符会断连击。纯 C# 实现，不含浏览器 API。
/// </summary>
public sealed class NeonBeatGame
{
    public const int Lanes = 4;
    public const float BoardWidth = 560f;
    public const float BoardHeight = 420f;
    public const float HitLineY = 360f;
    public const float ApproachTime = 1.55f;
    public const float PerfectWindow = 0.06f;
    public const float GreatWindow = 0.11f;
    public const float GoodWindow = 0.17f;
    public const float BeatInterval = 0.42f;
    public const float LeadIn = 1.6f;
    public const float TailTime = 1.2f;
    public const int NoteCount = 64;

    private readonly Random _random;
    private readonly List<BeatNote> _notes = new();

    public NeonBeatGame()
        : this(Environment.TickCount)
    {
    }

    public NeonBeatGame(int seed)
    {
        _random = new Random(seed);
    }

    public NeonBeatStatus Status { get; private set; } = NeonBeatStatus.Ready;
    public float Time { get; private set; }
    public float Duration { get; private set; }
    public int Score { get; private set; }
    public int Combo { get; private set; }
    public int MaxCombo { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public int PerfectCount { get; private set; }
    public int GreatCount { get; private set; }
    public int GoodCount { get; private set; }
    public int MissedCount { get; private set; }
    public BeatJudge LastJudge { get; private set; } = BeatJudge.None;
    public int JudgeSerial { get; private set; }
    public int LastLane { get; private set; } = -1;
    public float LastDelta { get; private set; }
    public IReadOnlyList<BeatNote> Notes => _notes;

    public int TotalNotes => _notes.Count;

    public bool IsComplete => Duration > 0f && Time >= Duration;

    public float Progress => Duration <= 0f ? 0f : Math.Clamp(Time / Duration, 0f, 1f);

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        Score = 0;
        Combo = 0;
        MaxCombo = 0;
        Time = 0f;
        PerfectCount = 0;
        GreatCount = 0;
        GoodCount = 0;
        MissedCount = 0;
        LastJudge = BeatJudge.None;
        LastDelta = 0f;
        LastLane = -1;
        JudgeSerial = 0;
        IsNewBest = false;
        BuildChart();
        Status = NeonBeatStatus.Playing;
    }

    public void Update(float dt)
    {
        if (Status != NeonBeatStatus.Playing || dt <= 0f)
        {
            return;
        }

        Time += Math.Min(dt, 0.1f);

        foreach (BeatNote note in _notes)
        {
            if (note.State == NoteState.Pending && Time > note.HitTime + GoodWindow)
            {
                note.State = NoteState.Missed;
                MissedCount++;
                Combo = 0;
            }
        }

        if (Time >= Duration)
        {
            Finish();
        }
    }

    /// <summary>在第 lane 轨按键，返回本次判定；没有可击音符时返回 Empty 并断开连击。</summary>
    public BeatJudge Tap(int lane)
    {
        if (Status != NeonBeatStatus.Playing || lane < 0 || lane >= Lanes)
        {
            return BeatJudge.Empty;
        }

        BeatNote? target = null;
        float bestDelta = float.MaxValue;
        foreach (BeatNote note in _notes)
        {
            if (note.State != NoteState.Pending || note.Lane != lane)
            {
                continue;
            }

            float delta = MathF.Abs(note.HitTime - Time);
            if (delta <= GoodWindow && delta < bestDelta)
            {
                target = note;
                bestDelta = delta;
            }
        }

        if (target is null)
        {
            Combo = 0;
            LastJudge = BeatJudge.Empty;
            LastLane = lane;
            LastDelta = 0f;
            JudgeSerial++;
            return BeatJudge.Empty;
        }

        BeatJudge judge;
        int baseScore;
        if (bestDelta <= PerfectWindow)
        {
            judge = BeatJudge.Perfect;
            baseScore = 100;
            PerfectCount++;
        }
        else if (bestDelta <= GreatWindow)
        {
            judge = BeatJudge.Great;
            baseScore = 70;
            GreatCount++;
        }
        else
        {
            judge = BeatJudge.Good;
            baseScore = 40;
            GoodCount++;
        }

        target.State = NoteState.Hit;
        Combo++;
        if (Combo > MaxCombo)
        {
            MaxCombo = Combo;
        }

        Score += baseScore + Math.Min(50, Combo * 2);
        LastJudge = judge;
        LastLane = lane;
        LastDelta = Time - target.HitTime;
        JudgeSerial++;
        return judge;
    }

    private void BuildChart()
    {
        _notes.Clear();
        int lane = _random.Next(Lanes);
        for (int i = 0; i < NoteCount; i++)
        {
            if (i > 0)
            {
                int next = _random.Next(Lanes);
                if (i >= 2 && _notes[i - 1].Lane == lane && _notes[i - 2].Lane == lane)
                {
                    // 避免同一轨道连续出现三次，强制换轨。
                    next = (lane + 1 + _random.Next(Lanes - 1)) % Lanes;
                }

                lane = next;
            }

            if (i == 0)
            {
                lane = _random.Next(Lanes);
            }

            _notes.Add(new BeatNote(LeadIn + i * BeatInterval, lane));
        }

        Duration = _notes[^1].HitTime + TailTime;
    }

    private void Finish()
    {
        if (Status != NeonBeatStatus.Playing)
        {
            return;
        }

        Status = NeonBeatStatus.Over;
        if (Best == 0 || Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }
}
