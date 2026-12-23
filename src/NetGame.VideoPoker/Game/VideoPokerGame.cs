namespace NetGame.VideoPoker.Game;

/// <summary>一张标准扑克牌：Rank 2..14（11=J、12=Q、13=K、14=A），Suit 0..3（黑桃、红心、方块、梅花）。</summary>
public readonly record struct PokerCard(int Rank, int Suit)
{
    public bool IsRed => Suit is 1 or 2;

    public string RankLabel => Rank switch
    {
        14 => "A",
        13 => "K",
        12 => "Q",
        11 => "J",
        _ => Rank.ToString()
    };

    public string SuitSymbol => Suit switch
    {
        0 => "♠",
        1 => "♥",
        2 => "♦",
        3 => "♣",
        _ => "?"
    };
}

/// <summary>视频扑克状态。</summary>
public enum VideoPokerStatus
{
    Ready,
    Holding,
    Result,
    Over
}

/// <summary>Jacks or Better 牌型，按牌力从低到高排列。</summary>
public enum PokerHand
{
    HighCard,
    JacksOrBetter,
    TwoPair,
    ThreeOfAKind,
    Straight,
    Flush,
    FullHouse,
    FourOfAKind,
    StraightFlush,
    RoyalFlush
}

/// <summary>
/// 霓虹视频扑克规则引擎（Jacks or Better）：每手 10 筹码，发五张牌，
/// 玩家保留任意张后换掉其余牌，按最终牌型结算；初始 100 筹码。
/// 牌型判定、洗牌发牌与筹码结算全部纯 C# 实现，不依赖浏览器 API。
/// </summary>
public sealed class VideoPokerGame
{
    public const int Bet = 10;
    public const int StartCredits = 100;
    public const int HandSize = 5;

    private static readonly int[] Multipliers =
    {
        0,  // HighCard
        1,  // JacksOrBetter
        2,  // TwoPair
        3,  // ThreeOfAKind
        4,  // Straight
        6,  // Flush
        9,  // FullHouse
        25, // FourOfAKind
        50, // StraightFlush
        250 // RoyalFlush
    };

    private static readonly string[] HandNames =
    {
        "高牌",
        "一对 J 以上",
        "两对",
        "三条",
        "顺子",
        "同花",
        "葫芦",
        "四条",
        "同花顺",
        "皇家同花顺"
    };

    private readonly Random _random;
    private readonly PokerCard[] _hand = new PokerCard[HandSize];
    private readonly bool[] _held = new bool[HandSize];
    private readonly PokerCard[] _deck = new PokerCard[52];
    private int _deckIndex;

    public VideoPokerGame()
        : this(Environment.TickCount)
    {
    }

    public VideoPokerGame(int seed)
    {
        _random = new Random(seed);
        BuildDeck();
    }

    public VideoPokerStatus Status { get; private set; } = VideoPokerStatus.Ready;
    public int Credits { get; private set; } = StartCredits;
    public int BestCredits { get; private set; } = StartCredits;
    public bool IsNewBest { get; private set; }
    public int HandsPlayed { get; private set; }
    public PokerHand LastHand { get; private set; } = PokerHand.HighCard;
    public string LastHandName { get; private set; } = "—";
    public int LastPayout { get; private set; }
    public IReadOnlyList<PokerCard> Hand => _hand;
    public int HeldCount
    {
        get
        {
            int count = 0;
            for (int i = 0; i < HandSize; i++)
            {
                if (_held[i]) count++;
            }

            return count;
        }
    }

    public void SetBest(int best) => BestCredits = Math.Max(StartCredits, best);

    public void Start()
    {
        Credits = StartCredits;
        HandsPlayed = 0;
        IsNewBest = false;
        LastPayout = 0;
        LastHandName = "—";
        LastHand = PokerHand.HighCard;
        Deal();
    }

    public bool IsHeld(int index) => index >= 0 && index < HandSize && _held[index];

    public bool ToggleHold(int index)
    {
        if (Status != VideoPokerStatus.Holding || index < 0 || index >= HandSize)
        {
            return false;
        }

        _held[index] = !_held[index];
        return _held[index];
    }

    /// <summary>换掉没有保留的牌，按最终牌型结算；返回是否完成换牌。</summary>
    public bool Draw()
    {
        if (Status != VideoPokerStatus.Holding)
        {
            return false;
        }

        for (int i = 0; i < HandSize; i++)
        {
            if (!_held[i])
            {
                _hand[i] = _deck[_deckIndex++];
            }
        }

        LastHand = Evaluate(_hand);
        LastHandName = GetHandName(LastHand);
        LastPayout = GetPayout(LastHand, Bet);
        Credits += LastPayout;

        if (Credits > BestCredits)
        {
            BestCredits = Credits;
            IsNewBest = true;
        }

        Status = Credits < Bet ? VideoPokerStatus.Over : VideoPokerStatus.Result;
        return true;
    }

    /// <summary>进入下一手；筹码不足 10 时结束，返回是否成功发牌。</summary>
    public bool NextHand()
    {
        if (Status != VideoPokerStatus.Result)
        {
            return false;
        }

        if (Credits < Bet)
        {
            Status = VideoPokerStatus.Over;
            return false;
        }

        Deal();
        return true;
    }

    public static PokerHand Evaluate(IReadOnlyList<PokerCard> cards)
    {
        if (cards.Count != HandSize)
        {
            throw new ArgumentException("必须正好五张牌。", nameof(cards));
        }

        int[] counts = new int[15];
        bool flush = true;
        int firstSuit = cards[0].Suit;
        foreach (PokerCard card in cards)
        {
            if (card.Rank < 2 || card.Rank > 14 || card.Suit < 0 || card.Suit > 3)
            {
                throw new ArgumentException("牌面超出范围。", nameof(cards));
            }

            counts[card.Rank]++;
            if (card.Suit != firstSuit)
            {
                flush = false;
            }
        }

        int pairs = 0;
        int trips = 0;
        int quads = 0;
        int highestPairRank = 0;
        int distinct = 0;
        int minRank = 15;
        int maxRank = 0;

        for (int rank = 2; rank <= 14; rank++)
        {
            int count = counts[rank];
            if (count == 0)
            {
                continue;
            }

            distinct++;
            minRank = Math.Min(minRank, rank);
            maxRank = Math.Max(maxRank, rank);

            if (count == 4) quads++;
            else if (count == 3) trips++;
            else if (count == 2)
            {
                pairs++;
                highestPairRank = Math.Max(highestPairRank, rank);
            }
        }

        bool straight = false;
        int straightHigh = 0;
        if (distinct == HandSize)
        {
            if (maxRank - minRank == 4)
            {
                straight = true;
                straightHigh = maxRank;
            }
            else if (counts[14] == 1 && counts[2] == 1 && counts[3] == 1 && counts[4] == 1 && counts[5] == 1)
            {
                straight = true;
                straightHigh = 5;
            }
        }

        if (flush && straight && straightHigh == 14) return PokerHand.RoyalFlush;
        if (flush && straight) return PokerHand.StraightFlush;
        if (quads > 0) return PokerHand.FourOfAKind;
        if (trips == 1 && pairs == 1) return PokerHand.FullHouse;
        if (flush) return PokerHand.Flush;
        if (straight) return PokerHand.Straight;
        if (trips == 1) return PokerHand.ThreeOfAKind;
        if (pairs == 2) return PokerHand.TwoPair;
        if (pairs == 1 && highestPairRank >= 11) return PokerHand.JacksOrBetter;
        return PokerHand.HighCard;
    }

    public static int GetMultiplier(PokerHand hand) => Multipliers[(int)hand];

    public static int GetPayout(PokerHand hand, int bet) => GetMultiplier(hand) * bet;

    public static string GetHandName(PokerHand hand) => HandNames[(int)hand];

    private void Deal()
    {
        if (Credits < Bet)
        {
            Status = VideoPokerStatus.Over;
            return;
        }

        Credits -= Bet;
        LastPayout = 0;
        LastHandName = "—";
        BuildDeck();
        for (int i = 0; i < HandSize; i++)
        {
            _hand[i] = _deck[_deckIndex++];
            _held[i] = false;
        }

        HandsPlayed++;
        Status = VideoPokerStatus.Holding;
    }

    private void BuildDeck()
    {
        int index = 0;
        for (int suit = 0; suit < 4; suit++)
        {
            for (int rank = 2; rank <= 14; rank++)
            {
                _deck[index++] = new PokerCard(rank, suit);
            }
        }

        // Fisher-Yates 洗牌
        for (int i = _deck.Length - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (_deck[i], _deck[j]) = (_deck[j], _deck[i]);
        }

        _deckIndex = 0;
    }
}
