using System.Reflection;
using NetGame.Asteroids.Game;
using NetGame.DotsBoxes.Game;
using NetGame.VideoPoker.Game;

static void Check(bool condition, string message)
{
    if (!condition) throw new Exception("断言失败: " + message);
}

static T Field<T>(object target, string name)
{
    FieldInfo? field = target.GetType().GetField(name, BindingFlags.Instance | BindingFlags.NonPublic);
    if (field is null) throw new Exception("未找到字段 " + name);
    return (T)field.GetValue(target)!;
}

static void SetField(object target, string name, object value)
{
    FieldInfo? field = target.GetType().GetField(name, BindingFlags.Instance | BindingFlags.NonPublic);
    if (field is null) throw new Exception("未找到字段 " + name);
    field.SetValue(target, value);
}

static void InvokePrivate(object target, string name)
{
    MethodInfo? method = target.GetType().GetMethod(name, BindingFlags.Instance | BindingFlags.NonPublic);
    if (method is null) throw new Exception("未找到方法 " + name);
    method.Invoke(target, null);
}

// ---------- 霓虹视频扑克 ----------
static PokerCard C(int rank, int suit) => new(rank, suit);

Check(VideoPokerGame.Evaluate(new[] { C(14, 0), C(13, 0), C(12, 0), C(11, 0), C(10, 0) }) == PokerHand.RoyalFlush, "皇家同花顺");
Check(VideoPokerGame.Evaluate(new[] { C(9, 1), C(8, 1), C(7, 1), C(6, 1), C(5, 1) }) == PokerHand.StraightFlush, "同花顺");
Check(VideoPokerGame.Evaluate(new[] { C(9, 0), C(9, 1), C(9, 2), C(9, 3), C(2, 0) }) == PokerHand.FourOfAKind, "四条");
Check(VideoPokerGame.Evaluate(new[] { C(9, 0), C(9, 1), C(9, 2), C(2, 3), C(2, 0) }) == PokerHand.FullHouse, "葫芦");
Check(VideoPokerGame.Evaluate(new[] { C(14, 2), C(11, 2), C(8, 2), C(5, 2), C(2, 2) }) == PokerHand.Flush, "同花");
Check(VideoPokerGame.Evaluate(new[] { C(5, 0), C(4, 1), C(3, 2), C(2, 3), C(14, 0) }) == PokerHand.Straight, "A2345 最小顺子");
Check(VideoPokerGame.Evaluate(new[] { C(10, 0), C(9, 1), C(8, 2), C(7, 3), C(6, 0) }) == PokerHand.Straight, "普通顺子");
Check(VideoPokerGame.Evaluate(new[] { C(7, 0), C(7, 1), C(7, 2), C(13, 3), C(2, 0) }) == PokerHand.ThreeOfAKind, "三条");
Check(VideoPokerGame.Evaluate(new[] { C(13, 0), C(13, 1), C(3, 2), C(3, 3), C(9, 0) }) == PokerHand.TwoPair, "两对");
Check(VideoPokerGame.Evaluate(new[] { C(11, 0), C(11, 1), C(5, 2), C(3, 3), C(2, 0) }) == PokerHand.JacksOrBetter, "一对 J");
Check(VideoPokerGame.Evaluate(new[] { C(14, 0), C(14, 1), C(2, 2), C(3, 3), C(4, 0) }) == PokerHand.JacksOrBetter, "一对 A");
Check(VideoPokerGame.Evaluate(new[] { C(10, 0), C(10, 1), C(14, 2), C(13, 3), C(2, 0) }) == PokerHand.HighCard, "一对 10 不入奖");
Check(VideoPokerGame.Evaluate(new[] { C(14, 0), C(13, 1), C(12, 2), C(11, 3), C(9, 0) }) == PokerHand.HighCard, "高牌");

Check(VideoPokerGame.GetPayout(PokerHand.RoyalFlush, 10) == 2500, "皇家赔付");
Check(VideoPokerGame.GetPayout(PokerHand.StraightFlush, 10) == 500, "同花顺赔付");
Check(VideoPokerGame.GetPayout(PokerHand.FourOfAKind, 10) == 250, "四条赔付");
Check(VideoPokerGame.GetPayout(PokerHand.FullHouse, 10) == 90, "葫芦赔付");
Check(VideoPokerGame.GetPayout(PokerHand.Flush, 10) == 60, "同花赔付");
Check(VideoPokerGame.GetPayout(PokerHand.Straight, 10) == 40, "顺子赔付");
Check(VideoPokerGame.GetPayout(PokerHand.ThreeOfAKind, 10) == 30, "三条赔付");
Check(VideoPokerGame.GetPayout(PokerHand.TwoPair, 10) == 20, "两对赔付");
Check(VideoPokerGame.GetPayout(PokerHand.JacksOrBetter, 10) == 10, "一对 J 赔付");
Check(VideoPokerGame.GetPayout(PokerHand.HighCard, 10) == 0, "高牌无赔付");

var poker = new VideoPokerGame(123);
Check(poker.Status == VideoPokerStatus.Ready && poker.Credits == 100 && poker.BestCredits == 100 && poker.HandsPlayed == 0, "扑克初始状态");
poker.Start();
Check(poker.Status == VideoPokerStatus.Holding && poker.Credits == 90 && poker.HandsPlayed == 1 && poker.HeldCount == 0, "发牌扣筹码");
PokerCard[] initial = poker.Hand.ToArray();
Check(initial.Distinct().Count() == 5, "五张牌不重复");
PokerCard kept = initial[0];
Check(poker.ToggleHold(0) && poker.HeldCount == 1 && poker.IsHeld(0) && !poker.IsHeld(1), "保留第一张");
Check(poker.Draw() && poker.Status == VideoPokerStatus.Result, "摸牌结算");
Check(poker.Hand[0] == kept, "保留牌不变");
Check(poker.Hand.ToArray().Distinct().Count() == 5, "换牌后仍不重复");
for (int i = 1; i < 5; i++)
{
    Check(!poker.Hand.Contains(initial[i]), "未保留的旧牌已被替换");
}
Check(poker.LastHand == VideoPokerGame.Evaluate(poker.Hand), "最终牌型一致");
Check(poker.LastPayout == VideoPokerGame.GetPayout(poker.LastHand, VideoPokerGame.Bet), "赔付计算一致");
Check(poker.Credits == 90 + poker.LastPayout, "筹码入账");
Check(!poker.ToggleHold(0), "结算后不能改保留");
int beforeNext = poker.Credits;
Check(poker.NextHand() && poker.Status == VideoPokerStatus.Holding && poker.Credits == beforeNext - 10 && poker.HandsPlayed == 2 && poker.HeldCount == 0, "下一手扣筹码");
Check(poker.Draw() && poker.Status == VideoPokerStatus.Result, "第二手结算");
SetField(poker, "<Credits>k__BackingField", 5);
Check(!poker.NextHand() && poker.Status == VideoPokerStatus.Over, "筹码不足结束");
poker.SetBest(250);
Check(poker.BestCredits == 250, "设置最佳筹码");
poker.Start();
Check(poker.Credits == 90 && poker.BestCredits == 250 && !poker.IsNewBest && poker.Status == VideoPokerStatus.Holding, "重开保留最佳");

// ---------- 霓虹小行星 ----------
var ship = new AsteroidsGame(42);
Check(ship.Status == AsteroidsStatus.Ready && ship.Lives == 3 && ship.Level == 1, "小行星初始状态");
ship.Start();
Check(ship.Status == AsteroidsStatus.Playing && ship.Lives == 3 && ship.Level == 1 && ship.Asteroids.Count == 4, "开局四颗小行星");
Check(ship.Asteroids.All(a => a.Size == 2 && MathF.Abs(a.Radius - 32f) < 0.01f), "开局全为大型");
Check(MathF.Abs(ship.ShipX - 280f) < 0.01f && MathF.Abs(ship.ShipY - 210f) < 0.01f, "飞船初始位置");

float angle0 = ship.ShipAngle;
ship.SetRight(true);
ship.Update(0.05f);
ship.Update(0.05f);
ship.SetRight(false);
Check(ship.ShipAngle > angle0 + 0.3f, "右转");
float angle1 = ship.ShipAngle;
ship.SetLeft(true);
ship.Update(0.05f);
ship.Update(0.05f);
ship.SetLeft(false);
Check(ship.ShipAngle < angle1 - 0.3f, "左转");

float x0 = ship.ShipX;
float y0 = ship.ShipY;
ship.SetThrust(true);
ship.Update(0.2f);
Check(ship.ShipSpeed > 5f && (ship.ShipX != x0 || ship.ShipY != y0), "推进移动");
ship.SetThrust(false);
float speedAfter = ship.ShipSpeed;
ship.Update(0.5f);
Check(ship.ShipSpeed < speedAfter, "松键后减速");

SetField(ship, "<ShipX>k__BackingField", 559f);
SetField(ship, "<ShipVx>k__BackingField", 200f);
SetField(ship, "<ShipVy>k__BackingField", 0f);
ship.Update(0.1f);
Check(ship.ShipX >= 0f && ship.ShipX < 40f && ship.ShipX < AsteroidsGame.BoardWidth, "左右环绕");

var shooter = new AsteroidsGame(7);
shooter.Start();
var shooterAsteroids = Field<List<Asteroid>>(shooter, "_asteroids");
shooterAsteroids.Clear();
shooterAsteroids.Add(new Asteroid { X = 10f, Y = 10f, Radius = 32f, Size = 2, Vx = 0f, Vy = 0f });
shooter.SetFire(false);
Check(shooter.ShootNow() && shooter.Bullets.Count == 1, "立即开火");
Check(!shooter.ShootNow() && shooter.Bullets.Count == 1, "冷却期间不能连发");
for (int i = 0; i < 5; i++) shooter.Update(0.05f);
Check(shooter.ShootNow() && shooter.Bullets.Count == 2, "冷却后可再开火");
shooter.SetFire(false);

var splitter = new AsteroidsGame(42);
splitter.Start();
var splitAsteroids = Field<List<Asteroid>>(splitter, "_asteroids");
splitAsteroids.Clear();
splitAsteroids.Add(new Asteroid { X = 280f, Y = 130f, Radius = 32f, Size = 2, Vx = 0f, Vy = 0f });
splitter.SetFire(true);
int guard = 0;
while (splitter.Score == 0 && guard++ < 60) splitter.Update(0.02f);
splitter.SetFire(false);
Check(splitter.Score == 20, "击碎大型得 20 分");
Check(splitter.Asteroids.Count == 2 && splitter.Asteroids.All(a => a.Size == 1 && MathF.Abs(a.Radius - 20f) < 0.01f), "大型分裂为两颗中型");
Check(splitter.Bullets.Count == 0, "命中后子弹消失");

var clearer = new AsteroidsGame(5);
clearer.Start();
var clearAsteroids = Field<List<Asteroid>>(clearer, "_asteroids");
clearAsteroids.Clear();
clearAsteroids.Add(new Asteroid { X = 280f, Y = 130f, Radius = 12f, Size = 0, Vx = 0f, Vy = 0f });
clearer.SetFire(true);
guard = 0;
while (clearer.Level == 1 && guard++ < 80) clearer.Update(0.02f);
clearer.SetFire(false);
Check(clearer.Level == 2 && clearer.Score == 200, "清空波次加分并进入第二波");
Check(clearer.Asteroids.Count == 5 && clearer.Asteroids.All(a => a.Size == 2), "第二波数量与大小");

var crashing = new AsteroidsGame(9);
crashing.Start();
var crashAsteroids = Field<List<Asteroid>>(crashing, "_asteroids");
crashAsteroids.Clear();
crashAsteroids.Add(new Asteroid { X = 280f, Y = 210f, Radius = 32f, Size = 0, Vx = 0f, Vy = 0f });
SetField(crashing, "<Invulnerable>k__BackingField", 0f);
crashing.Update(0.01f);
Check(crashing.Lives == 2 && crashing.Invulnerable > 1f, "撞毁掉命并进入无敌");
crashing.Update(0.05f);
Check(crashing.Lives == 2, "无敌期间不再扣命");
SetField(crashing, "<Invulnerable>k__BackingField", 0f);
crashing.Update(0.01f);
Check(crashing.Lives == 1, "再次撞击继续掉命");
SetField(crashing, "<Score>k__BackingField", 45);
SetField(crashing, "<Invulnerable>k__BackingField", 0f);
crashing.Update(0.01f);
Check(crashing.Lives == 0 && crashing.Status == AsteroidsStatus.Over && crashing.Best == 45 && crashing.IsNewBest, "生命耗尽结束并记录最佳");
crashing.Start();
Check(crashing.Status == AsteroidsStatus.Playing && crashing.Lives == 3 && crashing.Score == 0 && crashing.Best == 45 && !crashing.IsNewBest, "小行星重开保留最佳");

var pausing = new AsteroidsGame(11);
pausing.Start();
float pausedX = pausing.ShipX;
pausing.SetThrust(true);
pausing.Update(0.1f);
pausing.Pause();
float pausedSpeed = pausing.ShipSpeed;
pausing.Update(0.5f);
Check(pausing.Status == AsteroidsStatus.Paused && pausing.ShipSpeed == pausedSpeed, "暂停冻结");
pausing.Resume();
Check(pausing.Status == AsteroidsStatus.Playing, "继续游戏");

// ---------- 霓虹点格棋 ----------
var dots = new DotsBoxesGame(42);
Check(dots.Status == DotsStatus.Ready && dots.Turn == 0 && dots.BoxesLeft == 16, "点格棋初始状态");
dots.Start();
Check(dots.Status == DotsStatus.Playing && dots.Edges.All(e => e == -1) && dots.Boxes.All(b => b == -1), "棋盘清空");
Check(dots.ClaimEdge(-1) is null && dots.ClaimEdge(40) is null, "越界边无效");
Check(dots.ClaimEdge(0) == 0 && dots.Edges[0] == 0 && dots.Turn == 1, "玩家画线后轮到电脑");
Check(dots.ClaimEdge(1) is null && dots.Turn == 1, "电脑回合玩家不能落线");
DotsMove? aiFirst = dots.ComputerMove();
Check(aiFirst.HasValue && aiFirst.Value.EdgeId >= 0 && dots.Edges[aiFirst.Value.EdgeId] == 1, "电脑画出合法边");
Check(dots.Turn == 0, "电脑未围格则轮到玩家");

var oneBox = new DotsBoxesGame(7);
oneBox.Start();
int[] e1 = Field<int[]>(oneBox, "_edges");
e1[0] = 0;
e1[4] = 0;
e1[20] = 0;
Check(oneBox.ClaimEdge(21) == 1 && oneBox.PlayerScore == 1 && oneBox.Turn == 0 && oneBox.Boxes[0] == 0 && oneBox.BoxesLeft == 15, "围成一格并继续走");

var twoBoxes = new DotsBoxesGame(7);
twoBoxes.Start();
int[] e2 = Field<int[]>(twoBoxes, "_edges");
e2[0] = 0;
e2[4] = 0;
e2[20] = 0;
e2[1] = 0;
e2[5] = 0;
e2[22] = 0;
Check(twoBoxes.ClaimEdge(21) == 2 && twoBoxes.PlayerScore == 2 && twoBoxes.Turn == 0 && twoBoxes.Boxes[0] == 0 && twoBoxes.Boxes[1] == 0, "一条边围成两格");

var ai = new DotsBoxesGame(9);
ai.Start();
int[] e3 = Field<int[]>(ai, "_edges");
e3[0] = 1;
e3[4] = 1;
e3[20] = 1;
SetField(ai, "_turn", 1);
DotsMove? aiBox = ai.ComputerMove();
Check(aiBox.HasValue && aiBox.Value.Boxes == 1 && ai.ComputerScore == 1 && ai.Turn == 1 && ai.Edges[21] == 1, "电脑优先围格并连走");

var sim = new DotsBoxesGame(123);
sim.Start();
int moves = 0;
while (sim.Status == DotsStatus.Playing && moves++ < 200)
{
    if (sim.Turn == 0)
    {
        int edge = -1;
        for (int e = 0; e < 40; e++)
        {
            if (sim.Edges[e] == -1) { edge = e; break; }
        }

        Check(edge >= 0 && sim.ClaimEdge(edge).HasValue, "玩家落子有效");
    }
    else
    {
        DotsMove? mv = sim.ComputerMove();
        Check(mv.HasValue && sim.Edges[mv.Value.EdgeId] == 1, "电脑落子有效");
    }
}

Check(sim.Status == DotsStatus.Over && sim.PlayerScore + sim.ComputerScore == 16 && sim.BoxesLeft == 0, "整局结束分数完整");
Check(sim.Edges.Count(e => e != -1) == 40, "四十条边全部画完");

var streak = new DotsBoxesGame(5);
streak.Start();
SetField(streak, "<PlayerScore>k__BackingField", 9);
SetField(streak, "<ComputerScore>k__BackingField", 7);
InvokePrivate(streak, "EndGame");
Check(streak.Status == DotsStatus.Over && streak.Wins == 1 && streak.BestWins == 1 && streak.IsNewBest, "玩家获胜计入连胜与最佳");
streak.Start();
SetField(streak, "<PlayerScore>k__BackingField", 7);
SetField(streak, "<ComputerScore>k__BackingField", 9);
InvokePrivate(streak, "EndGame");
Check(streak.Status == DotsStatus.Over && streak.Wins == 0 && streak.BestWins == 1 && !streak.IsNewBest, "落败清零连胜并保留最佳");

Console.WriteLine("三款新游戏规则引擎检查通过：视频扑克、霓虹小行星、霓虹点格棋");
