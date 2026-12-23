namespace NetGame.Slots.Game;

/// <summary>霓虹老虎机滚轮快照。</summary>
public readonly record struct ReelSnapshot(int Index, bool Spinning);

/// <summary>
/// 霓虹老虎机规则引擎：三个滚轮，每注扣除一定积分，滚轮依次停在随机符号上。
/// 三个相同按符号赔率赔付，两个相同退还本金（平局），否则输掉本金。
/// 随机、停轮时序、赔付判定全部在纯 C# 中完成。
/// </summary>
public sealed class SlotsGame
{
    public const int ReelCount = 3;
    public const int SymbolCount = 6;
    public const int StartCredits = 100;
    public const int Bet = 10;

    /// <summary>三个相同时的赔付倍数（按符号索引）。索引 5 为幸运 7，赔率最高。</summary>
    public static readonly int[] PayoutMultiplier = { 15, 20, 30, 40, 60, 100 };

    private readonly Random _random;
    private readonly Reel[] _reels = new Reel[ReelCount];
    private double _lastTimestamp = -1;
    private double _spinElapsed;

    public SlotsGame()
        : this(Environment.TickCount)
    {
    }

    public SlotsGame(int seed)
    {
        _random = new Random(seed);
        for (int i = 0; i < ReelCount; i++)
        {
            _reels[i] = new Reel();
        }
    }

    public int Credits { get; private set; } = StartCredits;

    public int BestCredits { get; private set; }

    public bool IsNewBest { get; private set; }

    public bool IsSpinning { get; private set; }

    public int LastPayout { get; private set; }

    public bool LastWin { get; private set; }

    public int TotalSpins { get; private set; }

    public void SetBest(int best) => BestCredits = Math.Max(0, best);

    public IReadOnlyList<ReelSnapshot> Reels
    {
        get
        {
            var list = new List<ReelSnapshot>(ReelCount);
            foreach (var reel in _reels)
            {
                list.Add(new ReelSnapshot(reel.DisplayIndex, reel.Spinning));
            }

            return list;
        }
    }

    public void Start()
    {
        Credits = StartCredits;
        IsNewBest = false;
        IsSpinning = false;
        LastPayout = 0;
        LastWin = false;
        TotalSpins = 0;
        _spinElapsed = 0;
        _lastTimestamp = -1;
        foreach (var reel in _reels)
        {
            reel.Reset(0);
        }

        UpdateBest();
    }

    public bool Spin()
    {
        if (IsSpinning || Credits < Bet)
        {
            return false;
        }

        Credits -= Bet;
        TotalSpins++;
        LastPayout = 0;
        LastWin = false;
        IsNewBest = false;
        _spinElapsed = 0;
        _lastTimestamp = -1;

        for (int i = 0; i < ReelCount; i++)
        {
            int target = _random.Next(SymbolCount);
            // 三个滚轮依次停下：500ms / 900ms / 1300ms
            double stopAt = 500 + i * 400;
            _reels[i].Reset(target);
            _reels[i].BeginSpin(stopAt);
        }

        IsSpinning = true;
        return true;
    }

    public void Update(double timestampMs)
    {
        if (!IsSpinning)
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
        _spinElapsed += dt;

        bool allStopped = true;
        foreach (var reel in _reels)
        {
            reel.Advance(_spinElapsed);
            if (reel.Spinning)
            {
                allStopped = false;
            }
        }

        if (allStopped)
        {
            Evaluate();
            IsSpinning = false;
            UpdateBest();
        }
    }

    private void Evaluate()
    {
        int a = _reels[0].DisplayIndex;
        int b = _reels[1].DisplayIndex;
        int c = _reels[2].DisplayIndex;

        int payout;
        if (a == b && b == c)
        {
            payout = Bet * PayoutMultiplier[a];
        }
        else if (a == b || b == c || a == c)
        {
            payout = Bet; // 退还本金，平局
        }
        else
        {
            payout = 0;
        }

        LastPayout = payout;
        LastWin = payout > 0;
        Credits += payout;
    }

    private void UpdateBest()
    {
        if (Credits > BestCredits)
        {
            BestCredits = Credits;
            IsNewBest = true;
        }
    }

    private sealed class Reel
    {
        private const double Step = System.Math.PI * 2 / SymbolCount;
        private const double SpinSpeed = 22.0; // rad/s

        private double _angle;
        private double _stopAt;

        public int DisplayIndex { get; private set; }
        public bool Spinning { get; private set; }

        public void Reset(int index)
        {
            DisplayIndex = ((index % SymbolCount) + SymbolCount) % SymbolCount;
            _angle = DisplayIndex * Step;
            Spinning = false;
        }

        public void BeginSpin(double stopAtMs)
        {
            _stopAt = stopAtMs;
            Spinning = true;
        }

        public void Advance(double elapsedMs)
        {
            if (!Spinning)
            {
                return;
            }

            if (elapsedMs >= _stopAt)
            {
                Spinning = false;
                // 角度对齐到目标符号位置，保证显示与目标一致
                _angle = DisplayIndex * Step;
                return;
            }

            _angle += SpinSpeed * (elapsedMs / 1000.0);
            DisplayIndex = ((int)(_angle / Step) % SymbolCount + SymbolCount) % SymbolCount;
        }
    }
}
