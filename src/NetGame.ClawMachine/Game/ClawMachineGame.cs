namespace NetGame.ClawMachine.Game;

/// <summary>霓虹抓娃娃机：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class ClawMachineGame
{
    public enum CmStatus { Ready, Playing, Over }
    public enum CmPhase { Sweeping, Descending, Returning }

    public const double FieldWidth = 400;
    public const double FieldHeight = 520;
    public const double TopY = 50;
    public const double PrizeY = 440;
    public const int Tries = 5;

    private const double SweepSpeed = 150;
    private const double MoveSpeed = 300;
    private const double GrabTolerance = 8;

    private readonly Random _rng;
    private readonly List<Prize> _prizes = new();

    public CmStatus Status { get; private set; } = CmStatus.Ready;
    public CmPhase Phase { get; private set; } = CmPhase.Sweeping;
    public double ClawX { get; private set; } = FieldWidth / 2;
    public double ClawY { get; private set; } = TopY;
    public int TriesLeft { get; private set; } = Tries;
    public int Score { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public string LastMessage { get; private set; } = string.Empty;

    private int _dir = 1;

    public IReadOnlyList<Prize> Prizes => _prizes;

    public ClawMachineGame() : this(Environment.TickCount)
    {
    }

    public ClawMachineGame(int seed)
    {
        _rng = new Random(seed);
        SetupPrizes();
    }

    private void SetupPrizes()
    {
        _prizes.Clear();
        int count = 6;
        double span = FieldWidth - 80;
        for (int i = 0; i < count; i++)
        {
            double baseX = 40 + span * (i + 0.5) / count;
            double x = baseX + (_rng.NextDouble() - 0.5) * 30;
            x = Math.Clamp(x, 30, FieldWidth - 30);
            int points = 10 + _rng.Next(0, 5) * 10; // 10..50
            double width = 40 + _rng.NextDouble() * 20;
            _prizes.Add(new Prize(i + 1, x, width, points));
        }
    }

    public void Start()
    {
        Status = CmStatus.Playing;
        Phase = CmPhase.Sweeping;
        ClawX = FieldWidth / 2;
        ClawY = TopY;
        TriesLeft = Tries;
        Score = 0;
        IsNewBest = false;
        LastMessage = string.Empty;
        _dir = 1;
        SetupPrizes();
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Update(double dt)
    {
        if (Status != CmStatus.Playing || dt <= 0)
        {
            return;
        }

        switch (Phase)
        {
            case CmPhase.Sweeping:
                ClawX += _dir * SweepSpeed * dt;
                if (ClawX >= FieldWidth - 20) { ClawX = FieldWidth - 20; _dir = -1; }
                else if (ClawX <= 20) { ClawX = 20; _dir = 1; }
                break;

            case CmPhase.Descending:
                ClawY += MoveSpeed * dt;
                if (ClawY >= PrizeY)
                {
                    ClawY = PrizeY;
                    ResolveGrab();
                    Phase = CmPhase.Returning;
                }
                break;

            case CmPhase.Returning:
                ClawY -= MoveSpeed * dt;
                if (ClawY <= TopY)
                {
                    ClawY = TopY;
                    TriesLeft--;
                    if (TriesLeft <= 0)
                    {
                        GameOver();
                    }
                    else
                    {
                        Phase = CmPhase.Sweeping;
                    }
                }
                break;
        }
    }

    /// <summary>按下抓取键：仅在 Sweeping 阶段有效。</summary>
    public bool Drop()
    {
        if (Status != CmStatus.Playing || Phase != CmPhase.Sweeping)
        {
            return false;
        }

        Phase = CmPhase.Descending;
        LastMessage = string.Empty;
        return true;
    }

    private void ResolveGrab()
    {
        Prize? best = null;
        double bestDist = double.MaxValue;
        foreach (Prize p in _prizes)
        {
            if (p.Grabbed) continue;
            double half = p.Width / 2 + GrabTolerance;
            double d = Math.Abs(ClawX - p.X);
            if (d <= half && d < bestDist)
            {
                bestDist = d;
                best = p;
            }
        }

        if (best is not null)
        {
            best.Grabbed = true;
            Score += best.Points;
            LastMessage = $"抓到 +{best.Points}";
        }
        else
        {
            LastMessage = "什么也没抓到";
        }
    }

    private void GameOver()
    {
        Status = CmStatus.Over;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }
}

/// <summary>奖品。</summary>
public sealed class Prize
{
    public int Id { get; }
    public double X { get; }
    public double Width { get; }
    public int Points { get; }
    public bool Grabbed { get; set; }

    public Prize(int id, double x, double width, int points)
    {
        Id = id;
        X = x;
        Width = width;
        Points = points;
    }
}
