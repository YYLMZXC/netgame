using NetGame.MiniGolf.Game;
using NetGame.NeonBeat.Game;
using NetGame.LaserMaze.Game;

static void Check(bool condition, string message)
{
    if (!condition) throw new Exception("断言失败: " + message);
}

static void AdvanceTo(NeonBeatGame game, float target)
{
    int guard = 0;
    while (game.Time < target - 0.0001f && guard++ < 100000)
    {
        float dt = Math.Min(0.01f, target - game.Time);
        game.Update(dt);
    }
}

// ---------- 霓虹迷你高尔夫 ----------
var golf = new MiniGolfGame();
Check(golf.Status == MiniGolfStatus.Ready && golf.HoleIndex == 0 && golf.TotalHoles == 3, "高尔夫初始状态");
golf.Start();
Check(golf.Status == MiniGolfStatus.Playing && golf.Par == 2 && golf.HoleStrokes == 0 && golf.TotalStrokes == 0, "高尔夫开局");
Check(MathF.Abs(golf.BallX - 105f) < 0.01f && MathF.Abs(golf.BallY - 300f) < 0.01f, "第一洞摆球");
Check(golf.BeginAim(golf.BallX, golf.BallY), "开始瞄准");
Check(!golf.EndAim() && golf.HoleStrokes == 0, "零力度不出杆");
Check(golf.BeginAim(golf.HoleX, golf.HoleY), "朝球洞瞄准");
Check(golf.EndAim() && golf.HoleStrokes == 1 && golf.TotalStrokes == 1 && golf.IsMoving, "第一杆出杆");
Check(!golf.BeginAim(0, 0), "球滚动时不能再次瞄准");
int guard = 0;
while (golf.HoleIndex == 0 && guard++ < 600) golf.Update(1f / 60f);
Check(golf.HoleIndex == 1 && golf.TotalStrokes == 1 && golf.HoleStrokes == 0 && golf.Par == 3, "一杆进洞并进入第二洞");
Check(golf.Walls.Count == 2 && MathF.Abs(golf.BallX - 95f) < 0.01f, "第二洞摆位与障碍");
Check(golf.BeginAim(golf.BallX + 200f, golf.BallY) && golf.EndAim(), "第二洞向右击球");
Check(golf.IsMoving && golf.TotalStrokes == 2, "第二杆计数");
float maxX = golf.BallX;
for (int i = 0; i < 600; i++)
{
    golf.Update(1f / 60f);
    maxX = MathF.Max(maxX, golf.BallX);
    Check(golf.BallX >= MiniGolfGame.BallRadius - 0.01f && golf.BallX <= MiniGolfGame.BoardWidth - MiniGolfGame.BallRadius + 0.01f, "球不越界 X");
    Check(golf.BallY >= MiniGolfGame.BallRadius - 0.01f && golf.BallY <= MiniGolfGame.BoardHeight - MiniGolfGame.BallRadius + 0.01f, "球不越界 Y");
}
Check(maxX <= 255f - MiniGolfGame.BallRadius + 0.05f, $"撞墙反弹不穿透 maxX={maxX}");
Check(!golf.IsMoving, "摩擦后球会停下");
golf.Start();
Check(golf.HoleIndex == 0 && golf.TotalStrokes == 0 && golf.HoleStrokes == 0 && !golf.IsAiming, "高尔夫重开归零");

// ---------- 霓虹节拍 ----------
var beat = new NeonBeatGame(123);
beat.Start();
Check(beat.Status == NeonBeatStatus.Playing && beat.Notes.Count == NeonBeatGame.NoteCount && beat.TotalNotes == 64, "节拍开局谱面");
Check(beat.Duration > beat.Notes[^1].HitTime && beat.Notes[0].HitTime == NeonBeatGame.LeadIn, "节拍时长与起始音符");
for (int i = 1; i < beat.Notes.Count; i++)
{
    Check(MathF.Abs((beat.Notes[i].HitTime - beat.Notes[i - 1].HitTime) - NeonBeatGame.BeatInterval) < 0.001f, "音符等间隔");
}
Check(beat.Tap(0) == BeatJudge.Empty && beat.Combo == 0 && beat.JudgeSerial == 1, "过早空拍");
AdvanceTo(beat, beat.Notes[0].HitTime);
BeatJudge first = beat.Tap(beat.Notes[0].Lane);
Check(first == BeatJudge.Perfect && beat.PerfectCount == 1 && beat.Combo == 1 && beat.Score == 102, "第一个完美判定");
Check(beat.Notes[0].State == NoteState.Hit, "第一个音符标记命中");

AdvanceTo(beat, beat.Notes[1].HitTime);
int secondLane = beat.Notes[1].Lane;
Check(beat.Tap(secondLane) == BeatJudge.Perfect && beat.Combo == 2 && beat.Score == 206 && beat.MaxCombo == 2, "第二连击加分");
Check(beat.Tap((secondLane + 1) % NeonBeatGame.Lanes) == BeatJudge.Empty && beat.Combo == 0, "空拍断连击");

AdvanceTo(beat, beat.Notes[2].HitTime + NeonBeatGame.GoodWindow + 0.05f);
Check(beat.Notes[2].State == NoteState.Missed && beat.MissedCount == 1, "漏掉音符判定");
while (beat.Status == NeonBeatStatus.Playing) beat.Update(0.05f);
Check(beat.Status == NeonBeatStatus.Over && beat.Best == beat.Score && beat.IsNewBest, "节拍结束并刷新最佳");
Check(beat.PerfectCount + beat.GreatCount + beat.GoodCount + beat.MissedCount == beat.TotalNotes, "所有音符最终结算");
beat.Start();
Check(beat.Status == NeonBeatStatus.Playing && beat.Score == 0 && beat.Combo == 0 && beat.Best > 0 && !beat.IsNewBest, "节拍重开保留最佳");

var beatGreat = new NeonBeatGame(7);
beatGreat.Start();
AdvanceTo(beatGreat, beatGreat.Notes[0].HitTime + 0.08f);
Check(beatGreat.Tap(beatGreat.Notes[0].Lane) == BeatJudge.Great && beatGreat.GreatCount == 1 && beatGreat.Combo == 1, "优秀判定窗口");
var beatGood = new NeonBeatGame(8);
beatGood.Start();
AdvanceTo(beatGood, beatGood.Notes[0].HitTime + 0.14f);
Check(beatGood.Tap(beatGood.Notes[0].Lane) == BeatJudge.Good && beatGood.GoodCount == 1 && beatGood.Combo == 1, "不错判定窗口");
var beatZero = new NeonBeatGame(99);
beatZero.Start();
while (beatZero.Status == NeonBeatStatus.Playing) beatZero.Update(0.05f);
Check(beatZero.Status == NeonBeatStatus.Over && beatZero.Score == 0 && beatZero.Best == 0 && !beatZero.IsNewBest, "零分不刷新纪录");

// ---------- 霓虹激光 ----------
var laser = new LaserMazeGame();
Check(laser.Status == LaserStatus.Ready && laser.LevelIndex == 0 && laser.TotalLevels == 4, "激光初始状态");
laser.Start();
Check(laser.Status == LaserStatus.Playing && laser.EmitterX == 0 && laser.EmitterY == 3 && laser.TargetX == 3 && laser.TargetY == 0, "第一关摆位");
Check(laser.Mirrors.Count == 1 && !laser.TargetHit && laser.Beam.Count > 1, "第一关初始光路未命中");
Check(!laser.ToggleMirror(0, 0) && laser.Moves == 0, "点击空格无效");
Check(laser.ToggleMirror(3, 3) && laser.Status == LaserStatus.LevelClear && laser.Moves == 1 && laser.TotalMoves == 1 && laser.TargetHit, "第一关解谜");
Check(laser.Beam[^1] == new CellPoint(3, 0), "第一关光束到达目标");
Check(!laser.ToggleMirror(3, 3) && laser.Moves == 1, "过关后锁定镜子");
Check(laser.NextLevel() && laser.Status == LaserStatus.Playing && laser.LevelIndex == 1 && laser.Moves == 0 && laser.TotalMoves == 1 && laser.Mirrors.Count == 2, "进入第二关");
Check(laser.ToggleMirror(3, 1) && laser.Status == LaserStatus.Playing && laser.Moves == 1 && !laser.TargetHit, "第二关只转一面镜未命中");
Check(laser.ToggleMirror(3, 4) && laser.Status == LaserStatus.LevelClear && laser.Moves == 2 && laser.TotalMoves == 3 && laser.TargetHit, "第二关解谜");
Check(laser.NextLevel() && laser.LevelIndex == 2 && laser.Moves == 0 && laser.TotalMoves == 3 && laser.Mirrors.Count == 3, "进入第三关");
Check(laser.ToggleMirror(2, 5) && laser.Status == LaserStatus.Playing, "第三关第一步");
Check(laser.ToggleMirror(2, 2) && laser.Status == LaserStatus.Playing, "第三关第二步仍未命中");
Check(laser.ToggleMirror(5, 2) && laser.Status == LaserStatus.LevelClear && laser.Moves == 3 && laser.TotalMoves == 6 && laser.TargetHit, "第三关解谜");
Check(laser.NextLevel() && laser.LevelIndex == 3 && laser.Moves == 0 && laser.TotalMoves == 6 && laser.Mirrors.Count == 4, "进入第四关");
Check(laser.ToggleMirror(3, 0) && laser.Status == LaserStatus.Playing, "第四关第一步");
Check(laser.ToggleMirror(3, 4) && laser.Status == LaserStatus.Playing, "第四关第二步");
Check(laser.ToggleMirror(1, 4) && laser.Status == LaserStatus.Playing, "第四关第三步仍未命中");
Check(laser.ToggleMirror(1, 2) && laser.Status == LaserStatus.Over && laser.Moves == 4 && laser.TotalMoves == 10 && laser.TargetHit, "第四关通关");
Check(laser.Best == 10 && laser.IsNewBest, "激光最佳步数记录");
Check(!laser.NextLevel(), "通关后不能再进入下一关");
laser.Start();
Check(laser.Status == LaserStatus.Playing && laser.LevelIndex == 0 && laser.TotalMoves == 0 && laser.Moves == 0 && laser.Best == 10 && !laser.IsNewBest, "激光重开并保留最佳");

Console.WriteLine("三款新游戏规则引擎检查通过：迷你高尔夫、霓虹节拍、霓虹激光");
