namespace NetGame.Blackjack.Game;

/// <summary>一局二十一点的状态。</summary>
public enum BlackjackStatus
{
    Ready,
    Playing,
    Won,
    Lost,
    Push
}

/// <summary>一张牌：点数 1~13（1 为 A、11~13 为 J/Q/K），花色 0~3。</summary>
public sealed class Card
{
    public Card(int rank, int suit)
    {
        Rank = rank;
        Suit = suit;
    }

    public int Rank { get; }

    public int Suit { get; }

    /// <summary>基本点数：A 记 11，J/Q/K 记 10。</summary>
    public int Value => Rank == 1 ? 11 : Math.Min(Rank, 10);

    public string Label => Rank switch
    {
        1 => "A",
        11 => "J",
        12 => "Q",
        13 => "K",
        _ => Rank.ToString()
    };

    public string SuitName => Suit switch
    {
        0 => "♠",
        1 => "♥",
        2 => "♦",
        _ => "♣"
    };
}

/// <summary>
/// 霓虹二十一点规则引擎：单副牌、玩家两张明牌、庄家一张暗牌；要牌超过 21 点即爆，
/// 停牌后庄家补到 17 点（含）以上再比大小，A 先按 11 算、爆点时自动降为 1。
/// 胜负、连胜与最佳连胜都在这里，不引用任何浏览器 API。
/// </summary>
public sealed class BlackjackGame
{
    public const int DealerStand = 17;
    public const int Blackjack = 21;

    private readonly Random _random;
    private readonly List<Card> _deck = new();
    private readonly List<Card> _player = new();
    private readonly List<Card> _dealer = new();

    private int _next;

    public BlackjackGame()
        : this(Environment.TickCount)
    {
    }

    public BlackjackGame(int seed)
    {
        _random = new Random(seed);
    }

    public BlackjackStatus Status { get; private set; } = BlackjackStatus.Ready;

    public IReadOnlyList<Card> PlayerCards => _player;

    public IReadOnlyList<Card> DealerCards => _dealer;

    /// <summary>庄家的暗牌是否已翻开。</summary>
    public bool DealerRevealed { get; private set; }

    public int Wins { get; private set; }

    public int Losses { get; private set; }

    public int Pushes { get; private set; }

    public int Streak { get; private set; }

    public int BestStreak { get; private set; }

    public bool IsNewBest { get; private set; }

    public int PlayerTotal => TotalOf(_player);

    /// <summary>进行中只算庄家第一张明牌，结算后算全部。</summary>
    public int DealerTotal => DealerRevealed ? TotalOf(_dealer) : (_dealer.Count > 0 ? _dealer[0].Value : 0);

    public int DealerFullTotal => TotalOf(_dealer);

    public int CardsLeft => _deck.Count - _next;

    public void SetBestStreak(int best) => BestStreak = Math.Max(0, best);

    public void Start()
    {
        _player.Clear();
        _dealer.Clear();
        DealerRevealed = false;
        IsNewBest = false;

        Shuffle();
        _player.Add(Draw());
        _dealer.Add(Draw());
        _player.Add(Draw());
        _dealer.Add(Draw());

        Status = BlackjackStatus.Playing;

        // 起手 21 点直接结算
        if (PlayerTotal == Blackjack || DealerFullTotal == Blackjack)
        {
            Resolve();
        }
    }

    /// <summary>要一张牌；爆点立即结算。</summary>
    public Card? Hit()
    {
        if (Status != BlackjackStatus.Playing)
        {
            return null;
        }

        Card card = Draw();
        _player.Add(card);

        if (PlayerTotal > Blackjack)
        {
            Resolve();
        }

        return card;
    }

    /// <summary>停牌：庄家补到 17 点以上，然后比大小。</summary>
    public void Stand()
    {
        if (Status != BlackjackStatus.Playing)
        {
            return;
        }

        DealerRevealed = true;
        while (DealerTotal < DealerStand)
        {
            _dealer.Add(Draw());
        }

        Resolve();
    }

    /// <summary>按 A 先 11 后 1 的规则算总点数。</summary>
    public static int TotalOf(IEnumerable<Card> cards)
    {
        int total = 0;
        int aces = 0;
        foreach (Card card in cards)
        {
            total += card.Value;
            if (card.Rank == 1)
            {
                aces++;
            }
        }

        while (total > Blackjack && aces > 0)
        {
            total -= 10;
            aces--;
        }

        return total;
    }

    private void Resolve()
    {
        DealerRevealed = true;
        int player = PlayerTotal;
        int dealer = DealerFullTotal;

        if (player > Blackjack)
        {
            Status = BlackjackStatus.Lost;
            Losses++;
            Streak = 0;
            return;
        }

        if (dealer > Blackjack)
        {
            Status = BlackjackStatus.Won;
            Wins++;
            BumpStreak();
            return;
        }

        if (player > dealer)
        {
            Status = BlackjackStatus.Won;
            Wins++;
            BumpStreak();
        }
        else if (player < dealer)
        {
            Status = BlackjackStatus.Lost;
            Losses++;
            Streak = 0;
        }
        else
        {
            Status = BlackjackStatus.Push;
            Pushes++;
        }
    }

    private void BumpStreak()
    {
        Streak++;
        if (Streak > BestStreak)
        {
            BestStreak = Streak;
            IsNewBest = true;
        }
    }

    private Card Draw()
    {
        if (_next >= _deck.Count)
        {
            Shuffle();
        }

        return _deck[_next++];
    }

    private void Shuffle()
    {
        _deck.Clear();
        _next = 0;
        for (int suit = 0; suit < 4; suit++)
        {
            for (int rank = 1; rank <= 13; rank++)
            {
                _deck.Add(new Card(rank, suit));
            }
        }

        for (int i = _deck.Count - 1; i > 0; i--)
        {
            int j = _random.Next(i + 1);
            (_deck[i], _deck[j]) = (_deck[j], _deck[i]);
        }
    }
}
