namespace NetGame.MiniGolf.Game;

/// <summary>迷你高尔夫状态。</summary>
public enum MiniGolfStatus
{
    Ready,
    Playing,
    Over
}

/// <summary>球场里的一块矩形障碍墙。</summary>
public readonly record struct CourseWall(float X, float Y, float Width, float Height);

/// <summary>一洞的初始摆位与标准杆。</summary>
public sealed record HoleDefinition(
    float BallX,
    float BallY,
    float HoleX,
    float HoleY,
    int Par,
    IReadOnlyList<CourseWall> Walls);

/// <summary>
/// 霓虹迷你高尔夫规则引擎：按住拖动蓄力瞄准，松开击球；球受摩擦减速，
/// 撞到边界和障碍墙会反弹，进洞后进入下一洞，最后一洞进洞即结束。
/// 固定小步长推进，避免高速时穿过球洞；不含任何浏览器 API。
/// </summary>
public sealed class MiniGolfGame
{
    public const float BoardWidth = 560f;
    public const float BoardHeight = 400f;
    public const float BallRadius = 8f;
    public const float HoleRadius = 14f;
    public const float MaxPower = 700f;
    public const float MaxDrag = 200f;
    public const float Friction = 1.75f;
    public const float WallRestitution = 0.82f;
    public const float StopSpeed = 12f;
    public const float CaptureRadius = 10f;

    private const float StepSeconds = 1f / 120f;

    private static readonly HoleDefinition[] Course =
    {
        new(105f, 300f, 445f, 145f, 2, Array.Empty<CourseWall>()),
        new(95f, 95f, 470f, 295f, 3, new CourseWall[]
        {
            new(255f, 50f, 26f, 200f),
            new(395f, 150f, 26f, 195f)
        }),
        new(90f, 300f, 470f, 100f, 4, new CourseWall[]
        {
            new(160f, 70f, 24f, 210f),
            new(300f, 100f, 24f, 220f)
        })
    };

    private readonly List<CourseWall> _walls = new();
    private float _vx;
    private float _vy;
    private float _aimDirX;
    private float _aimDirY;
    private float _power;
    private bool _aiming;
    private float _accumulator;

    public MiniGolfStatus Status { get; private set; } = MiniGolfStatus.Ready;
    public int HoleIndex { get; private set; }
    public int TotalHoles => Course.Length;
    public int Par { get; private set; }
    public int HoleStrokes { get; private set; }
    public int TotalStrokes { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public int LastHoleStrokes { get; private set; }
    public float BallX { get; private set; }
    public float BallY { get; private set; }
    public float HoleX { get; private set; }
    public float HoleY { get; private set; }
    public bool IsAiming => _aiming;
    public float Power => _power;
    public float AimDirX => _aimDirX;
    public float AimDirY => _aimDirY;
    public string Feedback { get; private set; } = "按住拖动瞄准，松开击球";
    public IReadOnlyList<CourseWall> Walls => _walls;

    public bool IsMoving => _vx * _vx + _vy * _vy > StopSpeed * StopSpeed;

    public void SetBest(int best) => Best = Math.Max(0, best);

    public void Start()
    {
        HoleIndex = 0;
        TotalStrokes = 0;
        LastHoleStrokes = 0;
        IsNewBest = false;
        Status = MiniGolfStatus.Playing;
        LoadHole();
        Feedback = "按住拖动瞄准，松开击球";
    }

    /// <summary>开始瞄准；球还在滚动或不在对局中时忽略。</summary>
    public bool BeginAim(float x, float y)
    {
        if (Status != MiniGolfStatus.Playing || IsMoving)
        {
            return false;
        }

        _aiming = true;
        _power = 0f;
        _aimDirX = 0f;
        _aimDirY = 0f;
        UpdateAim(x, y);
        return true;
    }

    public void UpdateAim(float x, float y)
    {
        if (!_aiming)
        {
            return;
        }

        float dx = x - BallX;
        float dy = y - BallY;
        float distance = MathF.Sqrt(dx * dx + dy * dy);
        if (distance < 0.001f)
        {
            _power = 0f;
            _aimDirX = 0f;
            _aimDirY = 0f;
            return;
        }

        _aimDirX = dx / distance;
        _aimDirY = dy / distance;
        _power = Math.Clamp(distance / MaxDrag, 0f, 1f);
    }

    /// <summary>松开击球，返回是否真的打出一杆。</summary>
    public bool EndAim()
    {
        if (Status != MiniGolfStatus.Playing || !_aiming)
        {
            return false;
        }

        _aiming = false;
        if (_power < 0.05f)
        {
            _power = 0f;
            return false;
        }

        float speed = MaxPower * _power;
        _vx = _aimDirX * speed;
        _vy = _aimDirY * speed;
        _power = 0f;
        HoleStrokes++;
        TotalStrokes++;
        _accumulator = 0f;
        Feedback = "击球！";
        return true;
    }

    public void Update(float dt)
    {
        if (Status != MiniGolfStatus.Playing || dt <= 0f)
        {
            return;
        }

        _accumulator += Math.Min(dt, 0.1f);
        int guard = 0;
        while (_accumulator >= StepSeconds && guard < 12)
        {
            Step(StepSeconds);
            _accumulator -= StepSeconds;
            guard++;
            if (Status != MiniGolfStatus.Playing)
            {
                _accumulator = 0f;
                return;
            }
        }
    }

    private void Step(float dt)
    {
        if (_aiming)
        {
            return;
        }

        if (_vx == 0f && _vy == 0f)
        {
            return;
        }

        BallX += _vx * dt;
        BallY += _vy * dt;

        float damp = MathF.Exp(-Friction * dt);
        _vx *= damp;
        _vy *= damp;

        ResolveBounds();
        ResolveWalls();

        float dx = BallX - HoleX;
        float dy = BallY - HoleY;
        if (dx * dx + dy * dy <= CaptureRadius * CaptureRadius)
        {
            OnHole();
            return;
        }

        if (_vx * _vx + _vy * _vy <= StopSpeed * StopSpeed)
        {
            _vx = 0f;
            _vy = 0f;
            _accumulator = 0f;
            if (HoleStrokes > 0)
            {
                Feedback = "球停了，继续推杆";
            }
        }
    }

    private void ResolveBounds()
    {
        if (BallX < BallRadius)
        {
            BallX = BallRadius;
            if (_vx < 0f) _vx = -_vx * WallRestitution;
        }
        else if (BallX > BoardWidth - BallRadius)
        {
            BallX = BoardWidth - BallRadius;
            if (_vx > 0f) _vx = -_vx * WallRestitution;
        }

        if (BallY < BallRadius)
        {
            BallY = BallRadius;
            if (_vy < 0f) _vy = -_vy * WallRestitution;
        }
        else if (BallY > BoardHeight - BallRadius)
        {
            BallY = BoardHeight - BallRadius;
            if (_vy > 0f) _vy = -_vy * WallRestitution;
        }
    }

    private void ResolveWalls()
    {
        foreach (CourseWall wall in _walls)
        {
            float closestX = Math.Clamp(BallX, wall.X, wall.X + wall.Width);
            float closestY = Math.Clamp(BallY, wall.Y, wall.Y + wall.Height);
            float dx = BallX - closestX;
            float dy = BallY - closestY;
            float distanceSq = dx * dx + dy * dy;
            if (distanceSq >= BallRadius * BallRadius)
            {
                continue;
            }

            float nx;
            float ny;
            float penetration;
            if (distanceSq > 0.000001f)
            {
                float distance = MathF.Sqrt(distanceSq);
                nx = dx / distance;
                ny = dy / distance;
                penetration = BallRadius - distance;
            }
            else
            {
                float left = BallX - wall.X;
                float right = wall.X + wall.Width - BallX;
                float top = BallY - wall.Y;
                float bottom = wall.Y + wall.Height - BallY;
                float min = MathF.Min(MathF.Min(left, right), MathF.Min(top, bottom));
                if (min == left) { nx = -1f; ny = 0f; penetration = left + BallRadius; }
                else if (min == right) { nx = 1f; ny = 0f; penetration = right + BallRadius; }
                else if (min == top) { nx = 0f; ny = -1f; penetration = top + BallRadius; }
                else { nx = 0f; ny = 1f; penetration = bottom + BallRadius; }
            }

            BallX += nx * penetration;
            BallY += ny * penetration;

            float vn = _vx * nx + _vy * ny;
            if (vn < 0f)
            {
                _vx -= (1f + WallRestitution) * vn * nx;
                _vy -= (1f + WallRestitution) * vn * ny;
            }
        }
    }

    private void OnHole()
    {
        _vx = 0f;
        _vy = 0f;
        _aiming = false;
        _power = 0f;
        _accumulator = 0f;
        LastHoleStrokes = HoleStrokes;

        int completed = HoleIndex + 1;
        if (HoleIndex >= Course.Length - 1)
        {
            Status = MiniGolfStatus.Over;
            LastHoleStrokes = HoleStrokes;
            Feedback = "球场完成！";
            if (Best == 0 || TotalStrokes < Best)
            {
                Best = TotalStrokes;
                IsNewBest = true;
            }

            return;
        }

        HoleIndex++;
        LoadHole();
        Feedback = $"第 {completed} 洞进洞！";
    }

    private void LoadHole()
    {
        HoleDefinition hole = Course[HoleIndex];
        BallX = hole.BallX;
        BallY = hole.BallY;
        HoleX = hole.HoleX;
        HoleY = hole.HoleY;
        Par = hole.Par;
        HoleStrokes = 0;
        _vx = 0f;
        _vy = 0f;
        _aiming = false;
        _power = 0f;
        _accumulator = 0f;
        _walls.Clear();
        _walls.AddRange(hole.Walls);
    }

    public static int TotalPar => Course.Sum(h => h.Par);
}
