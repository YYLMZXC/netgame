namespace NetGame.Sudoku.Game;

/// <summary>数独状态。</summary>
public enum SudokuStatus
{
    Ready,
    Running,
    Won
}

/// <summary>三档难度：决定挖空的格子数量。</summary>
public enum SudokuDifficulty
{
    Easy,
    Medium,
    Hard
}

/// <summary>填数反馈。</summary>
public enum FillOutcome
{
    Idle,
    Rejected,
    Cleared,
    Filled,
    Wrong,
    Solved
}
