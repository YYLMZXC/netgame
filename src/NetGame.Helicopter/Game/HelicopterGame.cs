namespace NetGame.Helicopter.Game;

/// <summary>霓虹直升机状态。</summary>
public enum HelicopterStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>
/// 霓虹直升机规则引擎：直升机在不断向左滚动的岩壁通道中飞行，按住给上升推力、
/// 松开受重力下落，碰到顶/底岩壁即结束。岩壁通道由随机游走生成，得分 = 飞行距离。
/// 物理、通道生成与碰撞判定全部在纯 C# 中完成。
/// </summary>
public sealed class HelicopterGame
{
    public const float ScreenW = 520;
    public const float ScreenH = 560;
    public const float Step = 26f;          // 岩壁采样间距
    public const float HeliScreenX = 110f;  // 直升机固定屏幕横坐标
    public const float HeliW = 40f;
    public const float HeliH = 22f;

    private const float Gravity = 920f;          // 下落加速度 px/s²
    private const float Thrust = 1560f;          // 上升加速度 px/s²（净上升约 640）
    private const float BaseSpeed = 200f;        // 基础卷轴速度 px/s
    private const float MaxVy = 340f;

    private readonly Random _random;

    private readonly List<Column> _columns = new();
    private bool _thrusting;
    private double _lastTimestamp = -1;
    private float _gapCenter;
    private float _gapHeight;

    public HelicopterGame()
        : this(Environment.TickCount)
    {
    }

    public HelicopterGame(int seed)
    {
        _random = new Random(seed);
    }

    public HelicopterStatus Status { get; private set; } = HelicopterStatus.Ready;

    public int Score { get; private set; }

    public int BestScore { get; private set; }

    public bool IsNewBest { get; private set; }

    public float HeliY { get; private set; } = ScreenH / 2;

    public float HeliVy { get; private set; }

    public bool Thrusting => _thrusting;

    /// <summary>已滚动的世界距离。</summary>
    public float WorldOffset { get; private set; }

    public void SetBest(int best) => BestScore = Math.Max(0, best);

    public void Start()
    {
        _columns.Clear();
        _thrusting = false;
        HeliY = ScreenH / 2;
        HeliVy = 0;
        WorldOffset = 0;
        Score = 0;
        IsNewBest = false;
        _lastTimestamp = -1;
        _gapCenter = ScreenH / 2;
        _gapHeight = 230;

        // 预生成前方通道
        float worldX = 0;
        while (worldX < ScreenW * 2.5f)
        {
            AppendColumn(worldX);
            worldX += Step;
        }

        Status = HelicopterStatus.Playing;
    }

    public void SetThrust(bool on)
    {
        _thrusting = on;
    }

    public void Update(double timestampMs)
    {
        if (Status != HelicopterStatus.Playing)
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
            if (dt > 0.05) dt = 0.05; // 防止切后台后大步长穿模
        }
        _lastTimestamp = timestampMs;

        if (dt <= 0)
        {
            return;
        }

        float dts = (float)dt;

        // 物理
        float accel = _thrusting ? -Thrust : Gravity; // y 向下为正，推力向上
        HeliVy += accel * dts;
        if (HeliVy > MaxVy) HeliVy = MaxVy;
        if (HeliVy < -MaxVy) HeliVy = -MaxVy;
        HeliY += HeliVy * dts;

        // 卷轴
        float speed = BaseSpeed + Math.Min(Score * 0.06f, 140f);
        WorldOffset += speed * dts;
        Score = (int)WorldOffset;

        // 维护通道：移除后方、生成前方
        while (_columns.Count > 0 && _columns[0].WorldX + Step < WorldOffset - Step * 2)
        {
            _columns.RemoveAt(0);
        }

        float lastX = _columns.Count == 0 ? WorldOffset : _columns[^1].WorldX;
        while (lastX < WorldOffset + ScreenW + Step * 2)
        {
            lastX += Step;
            AppendColumn(lastX);
        }

        // 碰撞：取直升机所在列的通道
        float heliWorldX = WorldOffset + HeliScreenX;
        var (top, bottom) = GapAt(heliWorldX);
        float heliTop = HeliY - HeliH / 2;
        float heliBottom = HeliY + HeliH / 2;

        if (heliTop < top || heliBottom > bottom)
        {
            GameOver();
        }
    }

    private void GameOver()
    {
        if (Status != HelicopterStatus.Playing)
        {
            return;
        }

        if (Score > BestScore)
        {
            BestScore = Score;
            IsNewBest = true;
        }

        Status = HelicopterStatus.Over;
    }

    /// <summary>得到某世界横坐标处的通道上下边界（线性插值）。</summary>
    public (float Top, float Bottom) GapAt(float worldX)
    {
        if (_columns.Count == 0)
        {
            return (0, ScreenH);
        }

        Column prev = _columns[0];
        Column next = _columns[^1];
        for (int i = 0; i < _columns.Count - 1; i++)
        {
            if (_columns[i].WorldX <= worldX && _columns[i + 1].WorldX >= worldX)
            {
                prev = _columns[i];
                next = _columns[i + 1];
                break;
            }
        }

        float span = next.WorldX - prev.WorldX;
        float t = span <= 0 ? 0 : (worldX - prev.WorldX) / span;
        if (t < 0) t = 0;
        if (t > 1) t = 1;

        float top = prev.Top + (next.Top - prev.Top) * t;
        float bottom = prev.Bottom + (next.Bottom - prev.Bottom) * t;
        return (top, bottom);
    }

    /// <summary>屏幕横坐标采样得到的岩壁顶/底 y 值数组（用于渲染）。</summary>
    public (float[] Ceiling, float[] Floor, int Count, float FirstX) GetWallSamples()
    {
        int count = (int)Math.Ceiling(ScreenW / Step) + 1;
        var ceiling = new float[count];
        var floor = new float[count];
        for (int i = 0; i < count; i++)
        {
            float worldX = WorldOffset + i * Step;
            var (top, bottom) = GapAt(worldX);
            ceiling[i] = top;
            floor[i] = bottom;
        }

        return (ceiling, floor, count, 0);
    }

    private void AppendColumn(float worldX)
    {
        // 通道中心随机游走
        float drift = ((float)_random.NextDouble() - 0.5f) * 46f;
        _gapCenter += drift;
        _gapHeight = 220 + ((float)_random.NextDouble() - 0.5f) * 50f;

        float minTop = 24;
        float maxBottom = ScreenH - 24;
        float half = _gapHeight / 2;

        if (_gapCenter - half < minTop) _gapCenter = minTop + half;
        if (_gapCenter + half > maxBottom) _gapCenter = maxBottom - half;
        if (half * 2 > maxBottom - minTop) _gapHeight = maxBottom - minTop - 10;

        float top = _gapCenter - _gapHeight / 2;
        float bottom = _gapCenter + _gapHeight / 2;

        _columns.Add(new Column(worldX, top, bottom));
    }

    private sealed record Column(float WorldX, float Top, float Bottom);
}
