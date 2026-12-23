namespace NetGame.Connect4.Game;

/// <summary>棋局状态。</summary>
public enum Connect4Status
{
    Ready,
    Running,
    Won,
    Lost,
    Draw
}

/// <summary>落子方。</summary>
public enum DiscKind
{
    Empty = 0,
    Player = 1,
    Ai = 2
}
