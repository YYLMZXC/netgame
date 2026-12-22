namespace NetGame.Memory.Game;

/// <summary>游戏进行状态。</summary>
public enum GameStatus
{
    Ready,
    Running,
    Solved
}

/// <summary>单张牌的状态。</summary>
public enum CardState
{
    Hidden,
    Revealed,
    Matched
}

/// <summary>一张牌。</summary>
public sealed class MemoryCard
{
    public int Value;
    public CardState State = CardState.Hidden;
}
