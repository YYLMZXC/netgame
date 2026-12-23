namespace NetGame.Stack.Game;

/// <summary>一局堆叠塔的状态。</summary>
public enum StackStatus
{
    Ready,
    Running,
    Over
}

/// <summary>一次点击放块的反馈。</summary>
public enum DropOutcome
{
    Idle,
    Rejected,
    Placed,
    Perfect,
    Failed
}

/// <summary>一块塔砖：左下角横坐标与宽度，世界宽度固定 100。</summary>
public readonly record struct StackBlock(float X, float Width)
{
    public float Right => X + Width;
}

/// <summary>
/// 霓虹堆叠塔规则引擎：方块左右往复移动、点击落下、错位裁切、完美叠合与高度纪录都在这里，
/// 不引用任何浏览器 API，可以脱离 WASM 做断言测试。
/// </summary>
public sealed class StackGame
{
    public const float WorldWidth = 100f;
    public const float StartWidth = 40f;

    private readonly List<StackBlock> _blocks = new();

    private float _moveX;
    private float _moveWidth;
    private int _direction = 1;
    private float _flash;

    public StackStatus Status { get; private set; } = StackStatus.Ready;

    public int Score => Math.Max(0, _blocks.Count - 1);

    public int Best { get; private set; }

    public bool IsNewRecord { get; private set; }

    public int Combo { get; private set; }

    public int Perfects { get; private set; }

    public float PerfectFlash => _flash;

    public float MoveX => _moveX;

    public float MoveWidth => _moveWidth;

    public float MoveSpeed => 30f + Math.Min(48f, Score * 0.9f);

    public IReadOnlyList<StackBlock> Blocks => _blocks;

    public StackBlock Top => _blocks[^1];

    public void SetBest(int best)
    {
        Best = Math.Max(0, best);
    }

    public void Start()
    {
        _blocks.Clear();
        _blocks.Add(new StackBlock((WorldWidth - StartWidth) / 2f, StartWidth));

        _moveWidth = StartWidth;
        _moveX = 0;
        _direction = 1;
        _flash = 0;
        Combo = 0;
        Perfects = 0;
        IsNewRecord = false;
        Status = StackStatus.Running;
    }

    public void Update(double deltaSeconds)
    {
        if (deltaSeconds <= 0)
        {
            return;
        }

        if (_flash > 0)
        {
            _flash = Math.Max(0, _flash - (float)deltaSeconds * 2.4f);
        }

        if (Status != StackStatus.Running)
        {
            return;
        }

        float travel = MoveSpeed * (float)deltaSeconds;
        _moveX += _direction * travel;

        if (_moveX <= 0)
        {
            _moveX = 0;
            _direction = 1;
        }
        else if (_moveX + _moveWidth >= WorldWidth)
        {
            _moveX = WorldWidth - _moveWidth;
            _direction = -1;
        }
    }

    /// <summary>把正在移动的方块放下去。</summary>
    public DropOutcome Drop()
    {
        if (Status != StackStatus.Running)
        {
            return Status == StackStatus.Ready ? DropOutcome.Idle : DropOutcome.Rejected;
        }

        StackBlock top = Top;
        float left = Math.Max(_moveX, top.X);
        float right = Math.Min(_moveX + _moveWidth, top.Right);
        float overlap = right - left;

        if (overlap < 0.8f)
        {
            Status = StackStatus.Over;
            IsNewRecord = Score > Best;
            if (IsNewRecord)
            {
                Best = Score;
            }

            Combo = 0;
            return DropOutcome.Failed;
        }

        bool perfect = Math.Abs(_moveX - top.X) <= 1.2f && _moveWidth <= top.Width + 0.01f;
        DropOutcome outcome;

        if (perfect)
        {
            _blocks.Add(new StackBlock(top.X, _moveWidth));
            Combo++;
            Perfects++;
            _flash = 1;
            outcome = DropOutcome.Perfect;
        }
        else
        {
            _blocks.Add(new StackBlock(left, overlap));
            _moveWidth = overlap;
            Combo = 0;
            outcome = DropOutcome.Placed;
        }

        // 下一块从另一侧出发，宽度沿用刚放下的那一块。
        if (Score % 2 == 0)
        {
            _moveX = 0;
            _direction = 1;
        }
        else
        {
            _moveX = WorldWidth - _moveWidth;
            _direction = -1;
        }

        return outcome;
    }
}
