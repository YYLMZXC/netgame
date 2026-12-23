namespace NetGame.Simon.Game;

/// <summary>一局西蒙记忆的阶段。</summary>
public enum SimonPhase
{
    Ready,
    Playback,
    Input,
    Over
}

/// <summary>一次按灯键的反馈。</summary>
public enum SimonOutcome
{
    Idle,
    Rejected,
    Correct,
    Wrong,
    RoundCleared
}

/// <summary>
/// 霓虹西蒙记忆规则引擎：四个灯键、逐轮加长的序列、播放节奏随轮次加快、按错即结束。
/// 序列生成、播放计时、输入校验与最佳纪录都在这里，不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class SimonGame
{
    public const int PadCount = 4;

    private const double PreRoll = 0.45;
    private const double FlashSeconds = 0.22;

    private readonly List<int> _sequence = new();
    private readonly Random _random;

    private double _playTimer;
    private double _flashTimer;
    private int _flashPad = -1;
    private int _inputIndex;

    public SimonGame()
        : this(Environment.TickCount)
    {
    }

    public SimonGame(int seed)
    {
        _random = new Random(seed);
    }

    public SimonPhase Phase { get; private set; } = SimonPhase.Ready;

    /// <summary>当前序列长度，也就是这一轮要看亮几次。</summary>
    public int Round => _sequence.Count;

    /// <summary>完整按对的轮数。</summary>
    public int ClearedRounds { get; private set; }

    public int BestRound { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>正在播放的灯键，-1 表示此刻没有灯亮。</summary>
    public int ActivePad { get; private set; } = -1;

    /// <summary>玩家按下后短暂高亮的灯键。</summary>
    public int FlashPad => _flashTimer > 0 ? _flashPad : -1;

    public double FlashAmount => _flashTimer <= 0 ? 0 : Math.Min(1, _flashTimer / FlashSeconds);

    /// <summary>本轮已经按对的个数。</summary>
    public int InputProgress => _inputIndex;

    public IReadOnlyList<int> Sequence => _sequence;

    /// <summary>每一步的时长：轮次越高越紧凑。</summary>
    public double StepInterval => Math.Max(0.26, 0.62 - (Round - 1) * 0.025);

    public double ToneSeconds => Math.Min(0.34, StepInterval * 0.62);

    public void SetBest(int best)
    {
        BestRound = Math.Max(0, best);
    }

    public void Start()
    {
        _sequence.Clear();
        ClearedRounds = 0;
        IsNewBest = false;
        ActivePad = -1;
        _flashPad = -1;
        _flashTimer = 0;
        NextRound();
    }

    /// <summary>推进播放与闪光计时；输入阶段只衰减闪光。</summary>
    public void Update(double deltaSeconds)
    {
        if (deltaSeconds <= 0)
        {
            return;
        }

        if (_flashTimer > 0)
        {
            _flashTimer = Math.Max(0, _flashTimer - deltaSeconds);
        }

        if (Phase != SimonPhase.Playback)
        {
            return;
        }

        _playTimer += deltaSeconds;
        if (_playTimer < 0)
        {
            ActivePad = -1;
            return;
        }

        double interval = StepInterval;
        int index = (int)(_playTimer / interval);
        if (index >= _sequence.Count)
        {
            ActivePad = -1;
            Phase = SimonPhase.Input;
            _inputIndex = 0;
            return;
        }

        double inStep = _playTimer - index * interval;
        ActivePad = inStep < ToneSeconds ? _sequence[index] : -1;
    }

    /// <summary>玩家按下灯键。</summary>
    public SimonOutcome Tap(int pad)
    {
        if (Phase != SimonPhase.Input || pad < 0 || pad >= PadCount)
        {
            return SimonOutcome.Rejected;
        }

        _flashPad = pad;
        _flashTimer = FlashSeconds;

        if (pad != _sequence[_inputIndex])
        {
            Phase = SimonPhase.Over;
            ActivePad = -1;
            return SimonOutcome.Wrong;
        }

        _inputIndex++;
        if (_inputIndex < _sequence.Count)
        {
            return SimonOutcome.Correct;
        }

        ClearedRounds++;
        if (ClearedRounds > BestRound)
        {
            BestRound = ClearedRounds;
            IsNewBest = true;
        }

        NextRound();
        return SimonOutcome.RoundCleared;
    }

    private void NextRound()
    {
        _sequence.Add(_random.Next(PadCount));
        ActivePad = -1;
        _inputIndex = 0;
        _playTimer = -PreRoll;
        Phase = SimonPhase.Playback;
    }
}
