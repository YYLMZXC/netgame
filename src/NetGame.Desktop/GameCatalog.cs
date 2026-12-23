namespace NetGame.Desktop;

/// <summary>桌面上的一个游戏入口，新增游戏只需在这里加一行。</summary>
public sealed record GameApp(string Name, string Tag, int Port, string IconKey)
{
    public string Url => $"http://localhost:{Port}/";
}

/// <summary>桌面图标清单。</summary>
public static class GameCatalog
{
    public static IReadOnlyList<GameApp> Apps { get; } = new GameApp[]
    {
        new("霓虹贪吃蛇", "Snake", 5201, "snake"),
        new("方块坠落", "Tetris", 5202, "tetris"),
        new("数字合并", "2048", 5203, "2048"),
        new("霓虹打砖块", "Breakout", 5205, "breakout"),
        new("霓虹扫雷", "Minesweeper", 5206, "minesweeper"),
        new("霓虹切水果", "Slicer", 5207, "slicer"),
        new("霓虹泡泡龙", "Bubble", 5208, "bubble"),
        new("霓虹小蜜蜂", "Galaxian", 5209, "galaxian"),
        new("霓虹像素鸟", "Flappy", 5210, "flappy"),
        new("像素坦克大战", "Tank", 5211, "tank"),
        new("霓虹乒乓", "Pong", 5212, "pong"),
        new("霓虹推箱子", "Sokoban", 5213, "sokoban"),
        new("霓虹吃豆人", "Pac-Man", 5214, "pac"),
        new("霓虹跳跃者", "Jumper", 5215, "jumper"),
        new("霓虹华容道", "Puzzle", 5216, "puzzle"),
        new("霓虹记忆翻牌", "Memory", 5217, "memory"),
        new("霓虹三消", "Match-3", 5218, "match3"),
        new("霓虹四子棋", "Connect 4", 5219, "connect4"),
        new("霓虹打地鼠", "Whack", 5220, "whack"),
        new("霓虹赛车躲避", "Racer", 5221, "racer"),
        new("霓虹连连看", "Link", 5222, "link"),
        new("霓虹迷宫", "Maze", 5223, "maze"),
        new("霓虹黑白棋", "Reversi", 5224, "reversi"),
        new("霓虹五子棋", "Gomoku", 5225, "gomoku"),
        new("霓虹数独", "Sudoku", 5226, "sudoku"),
        new("霓虹孔明棋", "Peg Solitaire", 5227, "peg"),
        new("霓虹跳棋", "Checkers", 5228, "checkers"),
        new("霓虹点灯", "Lights Out", 5229, "lights"),
        new("霓虹数织", "Nonogram", 5230, "nonogram"),
        new("霓虹纸牌接龙", "Klondike", 5231, "solitaire"),
        new("霓虹堆叠塔", "Stack", 5232, "stack"),
        new("霓虹汉诺塔", "Hanoi", 5233, "hanoi"),
        new("霓虹井字棋", "Tic-Tac-Toe", 5234, "tictactoe"),
        new("霓虹西蒙记忆", "Simon", 5235, "simon"),
        new("霓虹平台跳跃", "Platformer", 5236, "platformer"),
        new("霓虹水管", "Pipes", 5237, "pipes"),
        new("霓虹密码破译", "Mastermind", 5238, "mastermind"),
        new("霓虹弹珠台", "Pachinko", 5239, "pachinko"),
        new("霓虹倒水排序", "Water Sort", 5240, "watersort"),
        new("霓虹飞镖", "Darts", 5241, "darts"),
        new("霓虹猜词", "Wordle", 5242, "wordle"),
        new("霓虹反应测试", "Reaction", 5243, "reaction"),
        new("霓虹二十一点", "Blackjack", 5244, "blackjack"),
        new("霓虹猜拳", "RPS", 5245, "rps"),
        new("霓虹打字测试", "Typing", 5246, "typing"),
        new("霓虹猜数字", "Guess", 5247, "guess"),
        new("霓虹24点", "24点", 5248, "math24"),
        new("霓虹舒尔特方格", "Schulte", 5249, "schulte"),
        new("霓虹Stroop色彩测试", "Stroop", 5250, "stroop"),
        new("霓虹见缝插针", "KnifeHit", 5251, "knifehit"),
        new("霓虹消灭星星", "PopStar", 5252, "popstar"),
        new("霓虹直升机", "Helicopter", 5253, "helicopter"),
        new("霓虹钢琴块", "PianoTiles", 5254, "pianotiles"),
        new("霓虹吊死鬼", "Hangman", 5255, "hangman"),
        new("霓虹找单词", "WordSearch", 5256, "wordsearch"),
        new("霓虹老虎机", "Slots", 5257, "slots"),
        new("霓虹躲避方块", "Dodge", 5258, "dodge"),
        new("霓虹投篮", "Basketball", 5259, "basketball"),
        new("霓虹蛇棋", "SnakesLadders", 5260, "snakes"),
        new("霓虹接金币", "CoinCatch", 5261, "coin"),
        new("霓虹骰子比大小", "DiceDuel", 5262, "dice"),
        new("霓虹打靶场", "ShootingGallery", 5263, "shoot"),
        new("霓虹抓娃娃机", "ClawMachine", 5264, "claw"),
        new("霓虹跳一跳", "JumpJump", 5265, "hop"),
    };
}
