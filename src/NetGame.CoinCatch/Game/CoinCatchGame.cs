namespace NetGame.CoinCatch.Game;

/// <summary>霓虹接金币：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class CoinCatchGame
{
    public enum CcStatus { Ready, Playing, Over }

    public const double FieldWidth = 400;
    public const double FieldHeight = 600;

    public const double BasketWidth = 80;
    public const double BasketHeight = 16;
    public const double BasketY = 550;
    public const double BasketSpeed = 420; // 像素/秒

    public const double ItemRadius = 14;
    public const int CoinScore = 10;
    public const int StartLives = 3;

    private readonly Random _rng;

    private readonly List<FallingItem> _items = new();
    private double _spawnTimer;
    private double _spawnInterval = 0.9;
    private double _baseSpeed = 130;

    public CcStatus Status { get; private set; } = CcStatus.Ready;
    public double BasketX { get; private set; } = (FieldWidth - BasketWidth) / 2;
    public int BasketDir { get; set; }
    public int Score { get; private set; }
    public int Lives { get; private set; } = StartLives;
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }

    public IReadOnlyList<FallingItem> Items => _items;

    public CoinCatchGame() : this(Environment.TickCount)
    {
    }

    public CoinCatchGame(int seed)
    {
        _rng = new Random(seed);
    }

    public void Start()
    {
        Status = CcStatus.Playing;
        Score = 0;
        Lives = StartLives;
        BasketX = (FieldWidth - BasketWidth) / 2;
        BasketDir = 0;
        IsNewBest = false;
        _items.Clear();
        _spawnTimer = 0;
        _spawnInterval = 0.9;
        _baseSpeed = 130;
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    /// <summary>把篮子放到相对位置 (0=最左, 1=最右)。</summary>
    public void SetBasketRelative(double relative)
    {
        double r = Math.Clamp(relative, 0, 1);
        BasketX = Math.Clamp(r * FieldWidth - BasketWidth / 2, 0, FieldWidth - BasketWidth);
    }

    public void Update(double dt)
    {
        if (Status != CcStatus.Playing)
        {
            return;
        }

        if (dt <= 0)
        {
            return;
        }

        // 篮筐移动
        if (BasketDir != 0)
        {
            BasketX = Math.Clamp(BasketX + BasketDir * BasketSpeed * dt, 0, FieldWidth - BasketWidth);
        }

        // 生成
        _spawnTimer += dt;
        _spawnInterval = Math.Max(0.32, 0.9 - Score * 0.004);
        while (_spawnTimer >= _spawnInterval)
        {
            _spawnTimer -= _spawnInterval;
            SpawnItem();
        }

        // 掉落与碰撞
        for (int i = _items.Count - 1; i >= 0; i--)
        {
            FallingItem it = _items[i];
            it.Y += it.VY * dt;

            if (it.Y - ItemRadius > FieldHeight)
            {
                _items.RemoveAt(i);
                continue;
            }

            if (IsCaught(it))
            {
                if (it.Bomb)
                {
                    Lives--;
                }
                else
                {
                    Score += CoinScore;
                    _baseSpeed = Math.Min(300, 130 + Score * 0.4);
                }

                _items.RemoveAt(i);

                if (Lives <= 0)
                {
                    Lives = 0;
                    GameOver();
                    return;
                }
            }
        }
    }

    private bool IsCaught(FallingItem it)
    {
        double itemBottom = it.Y + ItemRadius;
        double itemTop = it.Y - ItemRadius;
        if (itemBottom < BasketY || itemTop > BasketY + BasketHeight)
        {
            return false;
        }

        return it.X >= BasketX && it.X <= BasketX + BasketWidth;
    }

    private void SpawnItem()
    {
        bool bomb = _rng.NextDouble() < 0.16;
        double x = ItemRadius + _rng.NextDouble() * (FieldWidth - 2 * ItemRadius);
        double vy = _baseSpeed * (0.85 + _rng.NextDouble() * 0.5);
        _items.Add(new FallingItem(x, -ItemRadius, vy, bomb));
    }

    private void GameOver()
    {
        Status = CcStatus.Over;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }
}

/// <summary>下落物（金币或炸弹）。</summary>
public sealed class FallingItem
{
    public double X { get; set; }
    public double Y { get; set; }
    public double VY { get; set; }
    public bool Bomb { get; }

    public FallingItem(double x, double y, double vy, bool bomb)
    {
        X = x;
        Y = y;
        VY = vy;
        Bomb = bomb;
    }
}
