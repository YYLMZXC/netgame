namespace NetGame.Frogger.Game;

/// <summary>霓虹青蛙过河：纯 C# 规则引擎，零浏览器依赖。</summary>
public sealed class FroggerGame
{
    public enum FgStatus { Ready, Playing, Over }

    public enum LaneKind { Safe, Road, River, Goal }

    public enum FgEvent { None, Hop, Score, Die }

    public const int Cols = 9;
    public const int Rows = 12;
    public const double Cell = 40;
    public const double FieldWidth = Cols * Cell;
    public const double FieldHeight = Rows * Cell;
    public const double FrogRadius = 14;

    // 行 0 对岸、1–5 河面、6 安全岛、7–10 公路、11 起点
    private static readonly LaneKind[] LaneKinds =
    {
        LaneKind.Goal, LaneKind.River, LaneKind.River, LaneKind.River, LaneKind.River, LaneKind.River,
        LaneKind.Safe, LaneKind.Road, LaneKind.Road, LaneKind.Road, LaneKind.Road, LaneKind.Safe
    };

    private static readonly int[] LaneDirs = { 0, 1, -1, 1, -1, 1, 0, -1, 1, -1, 1, 0 };
    private static readonly double[] LaneSpeeds = { 0, 62, 74, 58, 82, 68, 0, 92, 116, 86, 132, 0 };
    private static readonly double[] LaneLengths = { 0, 112, 92, 124, 96, 112, 0, 56, 76, 52, 88, 0 };
    private static readonly int[] LaneCounts = { 0, 3, 3, 3, 3, 3, 0, 3, 2, 3, 2, 0 };

    private readonly Random _rng;
    private readonly List<Mover>[] _lanes = new List<Mover>[Rows];

    public FgStatus Status { get; private set; } = FgStatus.Ready;
    public int FrogCol { get; private set; } = Cols / 2;
    public int FrogRow { get; private set; } = Rows - 1;
    public double FrogX { get; private set; }
    public double FrogY { get; private set; }
    public int Score { get; private set; }
    public int Lives { get; private set; } = 3;
    public int Level { get; private set; } = 1;
    public int Homes { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public FgEvent LastEvent { get; private set; } = FgEvent.None;

    public FroggerGame() : this(Environment.TickCount)
    {
    }

    public FroggerGame(int seed)
    {
        _rng = new Random(seed);
        for (int row = 0; row < Rows; row++)
        {
            _lanes[row] = new List<Mover>();
        }
        ResetFrog();
    }

    public void Start()
    {
        Status = FgStatus.Playing;
        Score = 0;
        Lives = 3;
        Level = 1;
        Homes = 0;
        IsNewBest = false;
        LastEvent = FgEvent.None;
        BuildLanes();
        ResetFrog();
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public IReadOnlyList<Mover> GetLane(int row) => _lanes[row];

    public static LaneKind KindOf(int row) => LaneKinds[row];

    public static int SlotCenterX(int slot) => (int)(FieldWidth * (slot + 0.5) / 5);

    public void Move(int dx, int dy)
    {
        if (Status != FgStatus.Playing)
        {
            return;
        }

        int col = Math.Clamp(FrogCol + dx, 0, Cols - 1);
        int row = Math.Clamp(FrogRow + dy, 0, Rows - 1);
        if (col == FrogCol && row == FrogRow)
        {
            return;
        }

        FrogCol = col;
        FrogRow = row;
        FrogX = (col + 0.5) * Cell;
        FrogY = (row + 0.5) * Cell;
        LastEvent = FgEvent.Hop;

        if (row == 0)
        {
            ReachHome();
        }
    }

    public void Update(double dt)
    {
        LastEvent = FgEvent.None;
        if (Status != FgStatus.Playing || dt <= 0)
        {
            return;
        }

        double speedScale = 1 + (Level - 1) * 0.16;
        for (int row = 0; row < Rows; row++)
        {
            if (LaneKinds[row] == LaneKind.Safe || LaneKinds[row] == LaneKind.Goal)
            {
                continue;
            }

            double v = LaneDirs[row] * LaneSpeeds[row] * speedScale;
            foreach (Mover mover in _lanes[row])
            {
                mover.X += v * dt;
                if (v > 0 && mover.X > FieldWidth + mover.Length)
                {
                    mover.X -= FieldWidth + mover.Length * 2;
                }
                else if (v < 0 && mover.X < -mover.Length)
                {
                    mover.X += FieldWidth + mover.Length * 2;
                }
            }
        }

        LaneKind kind = LaneKinds[FrogRow];
        if (kind == LaneKind.Road)
        {
            foreach (Mover car in _lanes[FrogRow])
            {
                if (FrogX + FrogRadius * 0.7 > car.X && FrogX - FrogRadius * 0.7 < car.X + car.Length)
                {
                    Die();
                    return;
                }
            }
        }
        else if (kind == LaneKind.River)
        {
            Mover? log = null;
            foreach (Mover candidate in _lanes[FrogRow])
            {
                if (FrogX >= candidate.X - 4 && FrogX <= candidate.X + candidate.Length + 4)
                {
                    log = candidate;
                    break;
                }
            }

            if (log is null)
            {
                Die();
                return;
            }

            FrogX += LaneDirs[FrogRow] * LaneSpeeds[FrogRow] * speedScale * dt;
            if (FrogX < FrogRadius * 0.5 || FrogX > FieldWidth - FrogRadius * 0.5)
            {
                Die();
                return;
            }

            FrogCol = Math.Clamp((int)(FrogX / Cell), 0, Cols - 1);
        }
    }

    private void ReachHome()
    {
        int slot = -1;
        double nearest = double.MaxValue;
        for (int i = 0; i < 5; i++)
        {
            double distance = Math.Abs(FrogX - SlotCenterX(i));
            if (distance < nearest)
            {
                nearest = distance;
                slot = i;
            }
        }

        if (nearest <= Cell * 0.62)
        {
            Homes++;
            AddScore(50 + Level * 10);
            LastEvent = FgEvent.Score;
            if (Homes >= 5)
            {
                Level++;
                Homes = 0;
                AddScore(200);
                BuildLanes();
            }
        }
        else
        {
            AddScore(10);
            LastEvent = FgEvent.Score;
        }

        ResetFrog();
    }

    private void Die()
    {
        Lives--;
        LastEvent = FgEvent.Die;
        if (Lives <= 0)
        {
            Status = FgStatus.Over;
            if (Score > Best)
            {
                Best = Score;
                IsNewBest = true;
            }
        }

        ResetFrog();
    }

    private void AddScore(int points)
    {
        Score += points;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }

    private void ResetFrog()
    {
        FrogCol = Cols / 2;
        FrogRow = Rows - 1;
        FrogX = (FrogCol + 0.5) * Cell;
        FrogY = (FrogRow + 0.5) * Cell;
    }

    private void BuildLanes()
    {
        for (int row = 0; row < Rows; row++)
        {
            List<Mover> lane = _lanes[row];
            lane.Clear();
            if (LaneKinds[row] == LaneKind.Safe || LaneKinds[row] == LaneKind.Goal)
            {
                continue;
            }

            int count = LaneCounts[row];
            double length = LaneLengths[row];
            double spacing = (FieldWidth + length * 2) / count;
            double offset = _rng.NextDouble() * spacing;
            for (int i = 0; i < count; i++)
            {
                lane.Add(new Mover(offset + i * spacing - length, length, _rng.Next(3)));
            }
        }
    }

    /// <summary>一条车道/河道上的移动物体：车辆或原木。</summary>
    public sealed class Mover
    {
        public Mover(double x, double length, int variant)
        {
            X = x;
            Length = length;
            Variant = variant;
        }

        public double X { get; set; }
        public double Length { get; }
        public int Variant { get; }
    }
}
