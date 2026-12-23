namespace NetGame.Battleship.Game;

/// <summary>霓虹海战棋：纯 C# 规则引擎，零浏览器依赖。8×8 海域，五艘战舰。</summary>
public sealed class BattleshipGame
{
    public enum BsPhase { Placement, Battle, Over }

    public enum BsEvent { None, Place, Rotate, Miss, Hit, Sunk, Win, Lose }

    public const int Size = 8;
    public const int Cells = Size * Size;
    public static readonly int[] ShipLengths = { 4, 3, 3, 2, 2 };

    private readonly Random _rng;
    private readonly List<Ship> _playerShips = new();
    private readonly List<Ship> _enemyShips = new();
    private readonly bool[] _playerShots = new bool[Cells];   // 玩家对敌方的射击记录
    private readonly bool[] _enemyShots = new bool[Cells];    // 电脑对我方的射击记录
    private readonly List<int> _aiHits = new();               // 电脑已命中但未击沉的格子

    private int _placeIndex;
    private bool _horizontal = true;

    public BsPhase Phase { get; private set; } = BsPhase.Placement;
    public bool Horizontal => _horizontal;
    public int CurrentShipLength => _placeIndex < ShipLengths.Length ? ShipLengths[_placeIndex] : 0;
    public int PlacedCount => _playerShips.Count;
    public int PlayerShotCount { get; private set; }
    public int EnemySunkCount { get; private set; }
    public int PlayerSunkCount { get; private set; }
    public int LastPlayerShot { get; private set; } = -1;
    public int LastAiShot { get; private set; } = -1;
    public bool PlayerWon { get; private set; }
    public int Score { get; private set; }
    public int Best { get; private set; }
    public bool IsNewBest { get; private set; }
    public BsEvent LastEvent { get; private set; } = BsEvent.None;
    public BsEvent AiLastEvent { get; private set; } = BsEvent.None;

    public BattleshipGame() : this(Environment.TickCount)
    {
    }

    public BattleshipGame(int seed)
    {
        _rng = new Random(seed);
    }

    public void SetBest(int best)
    {
        Best = best;
    }

    public void Restart()
    {
        Phase = BsPhase.Placement;
        _playerShips.Clear();
        _enemyShips.Clear();
        Array.Clear(_playerShots);
        Array.Clear(_enemyShots);
        _aiHits.Clear();
        _placeIndex = 0;
        _horizontal = true;
        PlayerShotCount = 0;
        EnemySunkCount = 0;
        PlayerSunkCount = 0;
        LastPlayerShot = -1;
        LastAiShot = -1;
        PlayerWon = false;
        Score = 0;
        IsNewBest = false;
        LastEvent = BsEvent.None;
        AiLastEvent = BsEvent.None;
    }

    public void Rotate()
    {
        if (Phase != BsPhase.Placement)
        {
            return;
        }

        _horizontal = !_horizontal;
        LastEvent = BsEvent.Rotate;
    }

    /// <summary>在指定格子放置当前战舰（左上锚点），返回是否成功。</summary>
    public bool PlaceAt(int index)
    {
        LastEvent = BsEvent.None;
        if (Phase != BsPhase.Placement || _placeIndex >= ShipLengths.Length || index < 0 || index >= Cells)
        {
            return false;
        }

        int col = index % Size;
        int row = index / Size;
        List<int>? cells = ShipCells(col, row, ShipLengths[_placeIndex], _horizontal);
        if (cells is null || Overlaps(cells, _playerShips))
        {
            return false;
        }

        _playerShips.Add(new Ship(cells));
        _placeIndex++;
        LastEvent = BsEvent.Place;
        if (_placeIndex >= ShipLengths.Length)
        {
            BeginBattle();
        }

        return true;
    }

    /// <summary>随机布阵并直接开战。</summary>
    public void Randomize()
    {
        if (Phase == BsPhase.Battle)
        {
            return;
        }

        if (Phase == BsPhase.Over)
        {
            Restart();
        }

        _playerShips.Clear();
        _placeIndex = 0;
        PlaceRandomFleet(_playerShips);
        _placeIndex = ShipLengths.Length;
        LastEvent = BsEvent.Place;
        BeginBattle();
    }

    /// <summary>玩家向敌方海域开火，电脑随即回击。</summary>
    public void Fire(int index)
    {
        LastEvent = BsEvent.None;
        AiLastEvent = BsEvent.None;
        if (Phase != BsPhase.Battle || index < 0 || index >= Cells || _playerShots[index])
        {
            return;
        }

        _playerShots[index] = true;
        PlayerShotCount++;
        LastPlayerShot = index;

        Ship? hit = FindShip(_enemyShips, index);
        if (hit is null)
        {
            LastEvent = BsEvent.Miss;
        }
        else
        {
            hit.Hits++;
            if (hit.IsSunk)
            {
                EnemySunkCount++;
                LastEvent = BsEvent.Sunk;
            }
            else
            {
                LastEvent = BsEvent.Hit;
            }
        }

        if (EnemySunkCount >= _enemyShips.Count)
        {
            Finish(true);
            return;
        }

        AiFire();
    }

    /// <summary>敌方视图：0 未知 / 1 未中 / 2 命中 / 3 击沉；终局揭示未命中的船位 4。</summary>
    public int[] EnemyView()
    {
        var view = new int[Cells];
        for (int i = 0; i < Cells; i++)
        {
            if (!_playerShots[i])
            {
                if (Phase == BsPhase.Over && FindShip(_enemyShips, i) is not null)
                {
                    view[i] = 4;
                }
                continue;
            }

            Ship? ship = FindShip(_enemyShips, i);
            view[i] = ship is null ? 1 : ship.IsSunk ? 3 : 2;
        }

        return view;
    }

    /// <summary>我方视图：0 空 / 1 船 / 2 敌方未中 / 3 命中 / 4 击沉。</summary>
    public int[] PlayerView()
    {
        var view = new int[Cells];
        for (int i = 0; i < Cells; i++)
        {
            Ship? ship = FindShip(_playerShips, i);
            if (_enemyShots[i])
            {
                view[i] = ship is null ? 2 : ship.IsSunk ? 4 : 3;
            }
            else
            {
                view[i] = ship is null ? 0 : 1;
            }
        }

        return view;
    }

    /// <summary>布阵阶段当前战舰的预览格（越界/重叠返回空）。</summary>
    public int[] PreviewCells(int index)
    {
        if (Phase != BsPhase.Placement || _placeIndex >= ShipLengths.Length || index < 0 || index >= Cells)
        {
            return Array.Empty<int>();
        }

        List<int>? cells = ShipCells(index % Size, index / Size, ShipLengths[_placeIndex], _horizontal);
        if (cells is null || Overlaps(cells, _playerShips))
        {
            return Array.Empty<int>();
        }

        return cells.ToArray();
    }

    private void BeginBattle()
    {
        _enemyShips.Clear();
        PlaceRandomFleet(_enemyShips);
        Phase = BsPhase.Battle;
    }

    private void AiFire()
    {
        int index = PickAiTarget();
        _enemyShots[index] = true;
        LastAiShot = index;

        Ship? hit = FindShip(_playerShips, index);
        if (hit is null)
        {
            AiLastEvent = BsEvent.Miss;
            return;
        }

        hit.Hits++;
        _aiHits.Add(index);
        if (hit.IsSunk)
        {
            PlayerSunkCount++;
            AiLastEvent = BsEvent.Sunk;
            foreach (int cell in hit.Cells)
            {
                _aiHits.Remove(cell);
            }

            if (PlayerSunkCount >= _playerShips.Count)
            {
                Finish(false);
            }
        }
        else
        {
            AiLastEvent = BsEvent.Hit;
        }
    }

    private int PickAiTarget()
    {
        // 优先攻击已命中船只的相邻格。
        var candidates = new List<int>();
        foreach (int hit in _aiHits)
        {
            foreach (int neighbor in Neighbors(hit))
            {
                if (!_enemyShots[neighbor] && !candidates.Contains(neighbor))
                {
                    candidates.Add(neighbor);
                }
            }
        }

        if (candidates.Count > 0)
        {
            return candidates[_rng.Next(candidates.Count)];
        }

        // 搜索模式：棋盘格抽样，提高命中效率。
        var pool = new List<int>();
        for (int i = 0; i < Cells; i++)
        {
            if (!_enemyShots[i] && (i % Size + i / Size) % 2 == 0)
            {
                pool.Add(i);
            }
        }

        if (pool.Count == 0)
        {
            for (int i = 0; i < Cells; i++)
            {
                if (!_enemyShots[i])
                {
                    pool.Add(i);
                }
            }
        }

        return pool[_rng.Next(pool.Count)];
    }

    private void Finish(bool won)
    {
        Phase = BsPhase.Over;
        PlayerWon = won;
        LastEvent = won ? BsEvent.Win : BsEvent.Lose;
        Score = won
            ? 120 + Math.Max(0, Cells - PlayerShotCount) * 3
            : EnemySunkCount * 15;
        if (Score > Best)
        {
            Best = Score;
            IsNewBest = true;
        }
    }

    private void PlaceRandomFleet(List<Ship> fleet)
    {
        foreach (int length in ShipLengths)
        {
            for (int attempt = 0; attempt < 400; attempt++)
            {
                bool horizontal = _rng.Next(2) == 0;
                int col = _rng.Next(Size);
                int row = _rng.Next(Size);
                List<int>? cells = ShipCells(col, row, length, horizontal);
                if (cells is not null && !Overlaps(cells, fleet))
                {
                    fleet.Add(new Ship(cells));
                    break;
                }
            }
        }
    }

    private static List<int>? ShipCells(int col, int row, int length, bool horizontal)
    {
        if (col < 0 || row < 0 || col >= Size || row >= Size || (horizontal ? col + length > Size : row + length > Size))
        {
            return null;
        }

        var cells = new List<int>(length);
        for (int i = 0; i < length; i++)
        {
            cells.Add(horizontal ? row * Size + col + i : (row + i) * Size + col);
        }

        return cells;
    }

    private static bool Overlaps(List<int> cells, List<Ship> fleet)
    {
        foreach (Ship ship in fleet)
        {
            foreach (int cell in cells)
            {
                if (ship.Cells.Contains(cell))
                {
                    return true;
                }
            }
        }

        return false;
    }

    private static Ship? FindShip(List<Ship> fleet, int index)
    {
        foreach (Ship ship in fleet)
        {
            if (ship.Cells.Contains(index))
            {
                return ship;
            }
        }

        return null;
    }

    private static IEnumerable<int> Neighbors(int index)
    {
        int col = index % Size;
        int row = index / Size;
        if (col > 0) yield return index - 1;
        if (col < Size - 1) yield return index + 1;
        if (row > 0) yield return index - Size;
        if (row < Size - 1) yield return index + Size;
    }

    private sealed class Ship
    {
        public Ship(List<int> cells)
        {
            Cells = cells;
        }

        public List<int> Cells { get; }
        public int Hits { get; set; }
        public bool IsSunk => Hits >= Cells.Count;
    }
}
