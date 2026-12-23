# 霓虹游戏桌面 · C# 11 + WebAssembly

七十八个**互相独立**的 Blazor WebAssembly 应用：一个仿手机桌面的启动器，加上七十七款各自可单独运行、单独部署的游戏。

| 项目 | 开发端口 | 作用 |
| --- | --- | --- |
| `src/NetGame.Desktop` | 5200 | 桌面启动器：状态栏、时钟、游戏图标，点击跳到对应游戏地址 |
| `src/NetGame.Snake` | 5201 | 霓虹贪吃蛇（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Tetris` | 5202 | 方块坠落（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Game2048` | 5203 | 数字合并（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Breakout` | 5205 | 霓虹打砖块（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Minesweeper` | 5206 | 霓虹扫雷（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Slicer` | 5207 | 霓虹切水果（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Bubble` | 5208 | 霓虹泡泡龙（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Galaxian` | 5209 | 霓虹小蜜蜂（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Flappy` | 5210 | 霓虹像素鸟（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Tank` | 5211 | 像素坦克大战（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Pong` | 5212 | 霓虹乒乓（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Sokoban` | 5213 | 霓虹推箱子（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Pac` | 5214 | 霓虹吃豆人（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Jumper` | 5215 | 霓虹跳跃者（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Puzzle` | 5216 | 霓虹数字华容道（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Memory` | 5217 | 霓虹记忆翻牌（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Match3` | 5218 | 霓虹三消（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Connect4` | 5219 | 霓虹四子棋（自带规则引擎、渲染脚本、样式，电脑带搜索 AI） |
| `src/NetGame.Whack` | 5220 | 霓虹打地鼠（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Racer` | 5221 | 霓虹赛车躲避（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Link` | 5222 | 霓虹连连看（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Maze` | 5223 | 霓虹迷宫（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Reversi` | 5224 | 霓虹黑白棋（自带规则引擎、渲染脚本、样式，电脑带搜索 AI） |
| `src/NetGame.Gomoku` | 5225 | 霓虹五子棋（自带规则引擎、渲染脚本、样式，电脑会封堵棋型） |
| `src/NetGame.Sudoku` | 5226 | 霓虹数独（自带规则引擎、渲染脚本、样式，唯一解出题与计时） |
| `src/NetGame.Peg` | 5227 | 霓虹孔明棋（自带规则引擎、渲染脚本、样式，支持撤销与最少纪录） |
| `src/NetGame.Checkers` | 5228 | 霓虹跳棋（自带规则引擎、渲染脚本、样式，电脑带 Alpha-Beta 搜索） |
| `src/NetGame.Lights` | 5229 | 霓虹点灯（自带规则引擎、渲染脚本、样式，GF(2) 求最少步数） |
| `src/NetGame.Nonogram` | 5230 | 霓虹数织（自带规则引擎、渲染脚本、样式，三档棋盘与计时） |
| `src/NetGame.Solitaire` | 5231 | 霓虹纸牌接龙（自带规则引擎、渲染脚本、样式，撤销与自动收牌） |
| `src/NetGame.Stack` | 5232 | 霓虹堆叠塔（自带规则引擎、渲染脚本、样式，裁切与完美叠合） |
| `src/NetGame.Hanoi` | 5233 | 霓虹汉诺塔（自带规则引擎、渲染脚本、样式，四档圆盘与撤销） |
| `src/NetGame.TicTacToe` | 5234 | 霓虹井字棋（自带规则引擎、渲染脚本、样式，Minimax 电脑与三档强度） |
| `src/NetGame.Simon` | 5235 | 霓虹西蒙记忆（自带规则引擎、渲染脚本、样式，逐轮加长与节奏加快） |
| `src/NetGame.Platformer` | 5236 | 霓虹平台跳跃（自带规则引擎、渲染脚本、样式，三关卷轴与踩怪） |
| `src/NetGame.Pipes` | 5237 | 霓虹水管（自带规则引擎、渲染脚本、样式，旋转接水与逐关加速） |
| `src/NetGame.Mastermind` | 5238 | 霓虹密码破译（自带规则引擎、渲染脚本、样式，四色六选与十次机会） |
| `src/NetGame.Pachinko` | 5239 | 霓虹弹珠台（自带规则引擎、渲染脚本、样式，重力反弹与十球一局） |
| `src/NetGame.WaterSort` | 5240 | 霓虹倒水排序（自带规则引擎、渲染脚本、样式，可解打乱与撤销） |
| `src/NetGame.Darts` | 5241 | 霓虹飞镖（自带规则引擎、渲染脚本、样式，力量摆动与靶面判定） |
| `src/NetGame.Wordle` | 5242 | 霓虹猜词（自带规则引擎、渲染脚本、样式，六次机会与字母反馈） |
| `src/NetGame.Reaction` | 5243 | 霓虹反应测试（自带规则引擎、渲染脚本、样式，等待、抢跑与五轮平均） |
| `src/NetGame.Blackjack` | 5244 | 霓虹二十一点（自带规则引擎、渲染脚本、样式，软硬 A 与庄家补牌） |
| `src/NetGame.Rps` | 5245 | 霓虹猜拳（自带规则引擎、渲染脚本、样式，先赢三局与回合历史） |
| `src/NetGame.Typing` | 5246 | 霓虹打字测试（自带规则引擎、渲染脚本、样式，三十秒计时与每分钟词数） |
| `src/NetGame.Guess` | 5247 | 霓虹猜数字（自带规则引擎、渲染脚本、样式，区间收窄与最少次数） |
| `src/NetGame.Math24` | 5248 | 霓虹24点（自带规则引擎、渲染脚本、样式，发牌保证可解与表达式判定） |
| `src/NetGame.Schulte` | 5249 | 霓虹舒尔特方格（自带规则引擎、渲染脚本、样式，5×5 按序点击计时） |
| `src/NetGame.Stroop` | 5250 | 霓虹Stroop色彩测试（自带规则引擎、渲染脚本、样式，色词干扰 20 题判反应） |
| `src/NetGame.KnifeHit` | 5251 | 霓虹见缝插针（自带规则引擎、渲染脚本、样式，旋转圆盘掷刀碰撞判定） |
| `src/NetGame.PopStar` | 5252 | 霓虹消灭星星（自带规则引擎、渲染脚本、样式，同色连通簇消除与下落收拢计分） |
| `src/NetGame.Helicopter` | 5253 | 霓虹直升机（自带规则引擎、渲染脚本、样式，卷轴通道里按住爬升躲岩壁） |
| `src/NetGame.PianoTiles` | 5254 | 霓虹钢琴块（自带规则引擎、渲染脚本、样式，点黑块躲白块漏点即结束） |
| `src/NetGame.Hangman` | 5255 | 霓虹吊死鬼（自带规则引擎、渲染脚本、样式，猜字母拼单词 6 命连对计分） |
| `src/NetGame.WordSearch` | 5256 | 霓虹找单词（自带规则引擎、渲染脚本、样式，字母网格拖选找词计时挑战） |
| `src/NetGame.Slots` | 5257 | 霓虹老虎机（自带规则引擎、渲染脚本、样式，三滚轮拉霸连线赔付，积分挑战） |
| `src/NetGame.Dodge` | 5258 | 霓虹躲避方块（自带规则引擎、渲染脚本、样式，左右移动躲下落方块，存活计分挑战） |
| `src/NetGame.Basketball` | 5259 | 霓虹投篮（自带规则引擎、渲染脚本、样式，充能松手抛物线进球，20 出手命中计分） |
| `src/NetGame.SnakesLadders` | 5260 | 霓虹蛇棋（自带规则引擎、渲染脚本、样式，掷骰走格梯子上蛇下，与电脑竞速到 100） |
| `src/NetGame.CoinCatch` | 5261 | 霓虹接金币（自带规则引擎、渲染脚本、样式，移动篮子接金币躲炸弹，3 命计分挑战） |
| `src/NetGame.DiceDuel` | 5262 | 霓虹骰子比大小（自带规则引擎、渲染脚本、样式，两把骰子比点数和，下注挑战最高筹码） |
| `src/NetGame.ShootingGallery` | 5263 | 霓虹打靶场（自带规则引擎、渲染脚本、样式，30 秒点击靶子计分，小靶高分挑战） |
| `src/NetGame.ClawMachine` | 5264 | 霓虹抓娃娃机（自带规则引擎、渲染脚本、样式，看准时机下爪抓奖品，5 次机会计分挑战） |
| `src/NetGame.JumpJump` | 5265 | 霓虹跳一跳（自带规则引擎、渲染脚本、样式，按住蓄力松开起跳，精确落点连跳计分） |
| `src/NetGame.Juggle` | 5266 | 霓虹颠球（自带规则引擎、渲染脚本、样式，点击把球颠起不落地，下半区命中计分） |
| `src/NetGame.Frogger` | 5267 | 霓虹青蛙过河（自带规则引擎、渲染脚本、样式，躲车流踩原木过河，抵达对岸计分） |
| `src/NetGame.Battleship` | 5268 | 霓虹海战棋（自带规则引擎、渲染脚本、样式，布阵开火击沉敌舰，电脑带追猎 AI） |
| `src/NetGame.Yahtzee` | 5269 | 霓虹游艇骰子（自带规则引擎、渲染脚本、样式，每回合三掷锁骰，13 类别计分） |
| `src/NetGame.Flood` | 5270 | 霓虹色彩泛滥（自带规则引擎、渲染脚本、样式，左上角泛洪染色，25 步染满全盘） |
| `src/NetGame.QuickMath` | 5271 | 霓虹速算（独立规则引擎、Blazor 界面，60 秒四选一心算，连对加分） |
| `src/NetGame.OddTile` | 5272 | 霓虹异色方块（独立规则引擎、Blazor 界面，限时找异色格，逐级扩大棋盘） |
| `src/NetGame.MiniGolf` | 5273 | 霓虹迷你高尔夫（自带规则引擎、渲染脚本、样式，三洞球场拖拽蓄力击球） |
| `src/NetGame.NeonBeat` | 5274 | 霓虹节拍（自带规则引擎、渲染脚本、样式，四轨音符节奏判定与连击） |
| `src/NetGame.LaserMaze` | 5275 | 霓虹激光（自带规则引擎、渲染脚本、样式，旋转镜子引导光束解谜） |
| `src/NetGame.VideoPoker` | 5276 | 霓虹视频扑克（独立规则引擎、Blazor 界面，Jacks or Better 五张抽牌与牌型赔付） |
| `src/NetGame.Asteroids` | 5277 | 霓虹小行星（自带规则引擎、渲染脚本、样式，旋转推进射击与分裂小行星） |
| `src/NetGame.DotsBoxes` | 5278 | 霓虹点格棋（自带规则引擎、渲染脚本、样式，5×5 点阵连线围格对电脑） |
| `src/NetGame.Shared` | — | 共享外壳：主题 CSS、顶部栏/浮层组件、存档与音效 JS 工具 |

所有游戏规则都用 **C# 11** 编写并编译成 WebAssembly 在浏览器里跑。原有游戏通过 Blazor JS 互操作绘制到 Canvas；新增八款中，速算、异色方块与视频扑克采用 Blazor 界面，其余使用 Canvas 渲染。七十七个引擎都不引用任何浏览器 API，可以脱离 WASM 在普通 .NET 里运行与测试。

## 解耦说明

- **共享外壳，不共享规则**：`NetGame.Shared` 是 Razor 类库，只提供主题样式、`GameHeader`/`GameOverlay` 组件和公共 JS（编号存档、滑音音效）。它不包含任何游戏逻辑，游戏项目引用它只为了少写重复的壳。
- **游戏之间互不引用**：七十七款游戏彼此没有 ProjectReference，各自拥有 `csproj`、`Program.cs`、`index.html`、`wwwroot` 与 `Game/`；原有游戏有独立渲染脚本，新增八款由 Blazor 组件承载界面，其中五款带独立渲染脚本。删掉任意一个不影响其余项目。
- **规则内聚**：每个游戏的引擎放在自己的 `Game/` 目录里，零浏览器依赖，可以脱离 WASM 在普通 .NET 里做断言测试。
- **桌面数据驱动**：游戏清单集中在 `GameCatalog.cs`（名称、标签、端口、图标键），图标由 `AppIcon` 组件按 key 渲染；接入新游戏需在清单中加一行并添加对应图标分支。
- **仍可独立发布**：共享库随项目一起编译，每个游戏依然能单独 `dotnet publish` 成静态站点。

## 快速开始

可分别启动桌面与七十七款游戏（已有 `.run/` 配置覆盖原有七十个项目；新增八款可用下方命令启动）：

```powershell
dotnet run --project src/NetGame.Desktop   # http://localhost:5200
dotnet run --project src/NetGame.Snake     # http://localhost:5201
dotnet run --project src/NetGame.Tetris    # http://localhost:5202
dotnet run --project src/NetGame.Game2048  # http://localhost:5203
dotnet run --project src/NetGame.Breakout  # http://localhost:5205
dotnet run --project src/NetGame.Minesweeper # http://localhost:5206
dotnet run --project src/NetGame.Slicer      # http://localhost:5207
dotnet run --project src/NetGame.Bubble      # http://localhost:5208
dotnet run --project src/NetGame.Galaxian    # http://localhost:5209
dotnet run --project src/NetGame.Flappy      # http://localhost:5210
dotnet run --project src/NetGame.Tank        # http://localhost:5211
dotnet run --project src/NetGame.Pong        # http://localhost:5212
dotnet run --project src/NetGame.Sokoban     # http://localhost:5213
dotnet run --project src/NetGame.Pac         # http://localhost:5214
dotnet run --project src/NetGame.Jumper      # http://localhost:5215
dotnet run --project src/NetGame.Puzzle      # http://localhost:5216
dotnet run --project src/NetGame.Memory      # http://localhost:5217
dotnet run --project src/NetGame.Match3      # http://localhost:5218
dotnet run --project src/NetGame.Connect4    # http://localhost:5219
dotnet run --project src/NetGame.Whack       # http://localhost:5220
dotnet run --project src/NetGame.Racer       # http://localhost:5221
dotnet run --project src/NetGame.Link        # http://localhost:5222
dotnet run --project src/NetGame.Maze        # http://localhost:5223
dotnet run --project src/NetGame.Reversi     # http://localhost:5224
dotnet run --project src/NetGame.Gomoku      # http://localhost:5225
dotnet run --project src/NetGame.Sudoku      # http://localhost:5226
dotnet run --project src/NetGame.Peg         # http://localhost:5227
dotnet run --project src/NetGame.Checkers    # http://localhost:5228
dotnet run --project src/NetGame.Lights      # http://localhost:5229
dotnet run --project src/NetGame.Nonogram    # http://localhost:5230
dotnet run --project src/NetGame.Solitaire   # http://localhost:5231
dotnet run --project src/NetGame.Stack       # http://localhost:5232
dotnet run --project src/NetGame.Hanoi       # http://localhost:5233
dotnet run --project src/NetGame.TicTacToe  # http://localhost:5234
dotnet run --project src/NetGame.Simon      # http://localhost:5235
dotnet run --project src/NetGame.Platformer # http://localhost:5236
dotnet run --project src/NetGame.Pipes      # http://localhost:5237
dotnet run --project src/NetGame.Mastermind # http://localhost:5238
dotnet run --project src/NetGame.Pachinko   # http://localhost:5239
dotnet run --project src/NetGame.WaterSort  # http://localhost:5240
dotnet run --project src/NetGame.Darts      # http://localhost:5241
dotnet run --project src/NetGame.Wordle     # http://localhost:5242
dotnet run --project src/NetGame.Reaction   # http://localhost:5243
dotnet run --project src/NetGame.Blackjack  # http://localhost:5244
dotnet run --project src/NetGame.Rps        # http://localhost:5245
dotnet run --project src/NetGame.Typing     # http://localhost:5246
dotnet run --project src/NetGame.Guess      # http://localhost:5247
dotnet run --project src/NetGame.Math24     # http://localhost:5248
dotnet run --project src/NetGame.Schulte    # http://localhost:5249
dotnet run --project src/NetGame.Stroop     # http://localhost:5250
dotnet run --project src/NetGame.KnifeHit   # http://localhost:5251
dotnet run --project src/NetGame.PopStar    # http://localhost:5252
dotnet run --project src/NetGame.Helicopter # http://localhost:5253
dotnet run --project src/NetGame.PianoTiles # http://localhost:5254
dotnet run --project src/NetGame.Hangman   # http://localhost:5255
dotnet run --project src/NetGame.WordSearch # http://localhost:5256
dotnet run --project src/NetGame.Slots     # http://localhost:5257
dotnet run --project src/NetGame.Dodge     # http://localhost:5258
dotnet run --project src/NetGame.Basketball # http://localhost:5259
dotnet run --project src/NetGame.SnakesLadders # http://localhost:5260
dotnet run --project src/NetGame.CoinCatch # http://localhost:5261
dotnet run --project src/NetGame.DiceDuel # http://localhost:5262
dotnet run --project src/NetGame.ShootingGallery # http://localhost:5263
dotnet run --project src/NetGame.ClawMachine # http://localhost:5264
dotnet run --project src/NetGame.JumpJump # http://localhost:5265
dotnet run --project src/NetGame.Juggle # http://localhost:5266
dotnet run --project src/NetGame.Frogger # http://localhost:5267
dotnet run --project src/NetGame.Battleship # http://localhost:5268
dotnet run --project src/NetGame.Yahtzee # http://localhost:5269
dotnet run --project src/NetGame.Flood # http://localhost:5270
dotnet run --project src/NetGame.QuickMath # http://localhost:5271
dotnet run --project src/NetGame.OddTile # http://localhost:5272
dotnet run --project src/NetGame.MiniGolf # http://localhost:5273
dotnet run --project src/NetGame.NeonBeat # http://localhost:5274
dotnet run --project src/NetGame.LaserMaze # http://localhost:5275
dotnet run --project src/NetGame.VideoPoker # http://localhost:5276
dotnet run --project src/NetGame.Asteroids # http://localhost:5277
dotnet run --project src/NetGame.DotsBoxes # http://localhost:5278
```

新增玩法：**霓虹速算（5271）** 在 60 秒内选择四个答案之一；连对加分，答错扣 2 秒，点击或聚焦题目区域后按 1–4 作答。**霓虹异色方块（5272）** 在 45 秒内点出异色格；每三关扩大棋盘，选错三次或超时结束。**霓虹迷你高尔夫（5273）** 三洞球场（标准杆 2/3/4），按住拖动瞄准、松开击球，撞墙反弹、进洞续洞，杆数越少越好。**霓虹节拍（5274）** 四轨音符落向判定线，按 D/F/J/K 或 1–4 击打对应轨道，判定分完美/优秀/不错，连击有加成。**霓虹激光（5275）** 点击镜子在 / 与 \ 之间旋转，引导激光照亮目标，共四关。**霓虹视频扑克（5276）** Jacks or Better 五张抽牌，每手 10 筹码，可保留任意张再摸牌，按牌型赔付。**霓虹小行星（5277）** 旋转、推进、开火，击碎会分裂的大中小三档小行星，清空一波进入下一波。**霓虹点格棋（5278）** 5×5 点阵轮流画线，围成方格得分并继续走，与电脑对战。八款均可点击「重新开始」。

单独只想玩某一款时，直接开对应端口即可，不依赖桌面应用。

整体构建（`.slnx` 是 .NET 11 默认的 XML 解决方案格式）：

```powershell
dotnet build net-game.slnx
```

要求 .NET 11 SDK。构建、运行 **不需要** 安装 `wasm-tools` workload（仅发布 AOT 版本时才需要）。

## 玩法与操作

### 霓虹贪吃蛇（5201）

24×20 棋盘，吃果实生长，撞墙与自撞判负；每 5 个果实升一级并加速（150ms → 60ms）。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 改变方向 |
| `空格` / `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 棋盘上滑动 / 点击 | 手机端转向 / 开始暂停 |

### 方块坠落（5202）

10×20 标准棋盘，7 种方块 + 7-bag 随机、旋转踢墙、NEXT 预览、落点幽灵；消行计分（100/300/500/800 × 等级），每 10 行升级加速（800ms → 70ms）。

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 左右移动 |
| `↑` / `W` / `X` | 顺时针旋转 |
| `Z` | 逆时针旋转 |
| `↓` / `S` | 软降（+1 分/格） |
| `空格` | 硬降（+2 分/格） |
| `P` / `Esc` | 暂停 / 继续 |
| 棋盘上滑动 / 点击 | 移动、软降、硬降 / 旋转 |

### 数字合并（5203）

4×4 棋盘，滑动让相同数字相撞翻倍，一次有效滑动补一个新块（90% 为 2、10% 为 4）；合成 2048 触发达成提示并可继续挑战更高数字，棋盘补满且四周无处可并时结束。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 向该方向滑动 |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 棋盘上滑动 | 手机端滑向该方向 |

### 霓虹打砖块（5205）

320×480 竖版球场，挡板接球反弹、角度随落点变化，5 关砖块布局（满阵、棋盘、金字塔、硬砖立柱、不可破坏边框），清空进入下一关，球速随关卡提升；3 条命，掉球扣命。

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 移动挡板 |
| `空格` / `↑` / 点击球场 | 发射球 |
| 鼠标 / 手指拖动 | 直接移动挡板 |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |

### 霓虹扫雷（5206）

初级 9×9 / 10 雷、中级 16×16 / 40 雷；首次点开才布雷并避开点开格周围一圈，揭开空格自动连锁展开，右键或长按插旗，揭开全部安全格获胜；最佳用时分难度保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点击格子 | 揭开 |
| 右键 / 长按 | 插旗 / 取消插旗 |
| 底部「初级 / 中级」 | 切换难度并重开 |
| 底部「重开」 | 同难度重开 |

### 霓虹切水果（5207）

480×360 球场，水果从底部抛起后受重力下落，按住滑动挥砍；一刀切中多个有连击加分，漏掉三个水果结束，切到炸弹立即结束。

| 输入 | 行为 |
| --- | --- |
| 按住鼠标 / 手指滑动 | 挥砍（线段与水果相交判定） |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |

### 霓虹泡泡龙（5208）

384×512 的六边形网格，泡泡沿瞄准角飞行、撞墙反弹，黏住后同色三连爆破，悬空泡泡整片掉落；连续 8 发没爆破会压下一排，泡泡触底结束，清空全部泡泡进入下一关。

| 输入 | 行为 |
| --- | --- |
| 移动鼠标 / 手指 | 瞄准 |
| 点击 / 空格 | 发射 |
| `← →` / `A D` | 微调角度 |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |

### 霓虹小蜜蜂（5209）

4×8 的敌人编队左右漂移，随机脱离编队俯冲并边冲边射击；玩家左右移动、连续开火，被击中掉命，清空一波进入速度更快的下一波。

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 移动战机 |
| `空格` / `J` / `X` | 开火（可按住连射） |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |

### 霓虹像素鸟（5210）

288×512 竖版，小鸟只受重力与扇翅冲量影响，管道从右侧匀速推进、随机开缝；穿过一对得一分，撞管道或落地结束，速度随分数缓慢提升。

| 输入 | 行为 |
| --- | --- |
| 点击画面 / `空格` / `↑` / `W` | 扇翅 |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 重新开始 |

### 像素坦克大战（5211）

13×12 的格子地图，底部基地可挨三发；砖墙能打穿、钢墙挡弹；清光一波敌人进入下一波。敌人只在基本对准玩家或贴近基地时才开火。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 移动坦克 |
| `空格` / `J` | 开火（同时只允许一发在飞） |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |

### 霓虹乒乓（5212）

480×300 球场，玩家在左、电脑在右，先到 7 分获胜；挡板接球的位置决定反弹角度，每接一球球速加快 14（上限 640），最长回合数保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓` / `W S` | 移动挡板 |
| 鼠标 / 手指拖动 | 挡板直接跟随指针纵向位置 |
| `空格` / 点击浮层 | 开球 |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |

### 霓虹推箱子（5213）

六关内置关卡，把所有箱子推上发光目标点即过关；只能推不能拉，每一步都可撤销，每关最少步数独立记录在浏览器。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 移动 / 推动箱子 |
| `Z` / `U` / `Backspace` | 撤销一步 |
| `R` | 重开本关 |
| `N` | 过关后进入下一关 |
| 棋盘上滑动 | 手机端滑动同样可以移动 |

### 霓虹吃豆人（5214）

19×15 的霓虹迷宫，140 颗豆子吃光即过关；四只幽灵分别用「直追、前方四点、包抄、巡逻」四种策略，每 7 秒追猎后转入 6 秒回窝休整；吃掉能量豆进入 7 秒追猎反转，连吃幽灵 200/400/800/1600 分。3 条命，掉命后幽灵回角落重新开始。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 转向（到格子中心生效，反向可立即掉头） |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 棋盘上滑动 | 手机端滑动转向 |

### 霓虹跳跃者（5215）

320×480 竖版，主角踩板自动弹起、左右控制落点，镜头随高度上移；普通青色踏板、蓝色左右移动踏板、橙色一踩就碎的踏板，爬得越高间距越大、特殊踏板越多，掉出画面结束。

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 左右移动（可从屏幕一侧穿到另一侧） |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 按住屏幕左右两侧 | 手机端持续左右移动 |

### 霓虹数字华容道（5216）

3×3 / 4×4 / 5×5 三档，开局从完成状态随机走合法步生成乱序所以一定可解；把数字按顺序排好即完成，每档的最少步数独立记录在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点方块 | 与空格相邻的方块滑入空格 |
| `↑ ↓ ← →` / `W A S D` | 按方向把对应方块推进空格 |
| `R` / `Enter` | 重新打乱当前尺寸 |
| 底部「3×3 / 4×4 / 5×5」 | 切换尺寸并重新开局 |

### 霓虹记忆翻牌（5217）

4×3 / 4×4 / 5×4 三档，翻开两张相同的牌即消除，不同的牌 0.7 秒后自动盖回；步数与用时同时计时，三档最少步数分别记录在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点牌 | 翻开牌面 |
| `R` / `Enter` | 重新开始当前难度 |
| 底部「4×3 / 4×4 / 5×4」 | 切换难度并重新开局 |

### 霓虹三消（5218）

8×8 棋盘、6 种宝石，30 步内冲高分。点选或拖动交换相邻两颗宝石，三个及以上同色连成一线即消除；消除后上方宝石下落、顶部补新宝石，继续连成三连会形成连锁并按倍率追加分数。死锁时自动重排棋盘。

| 输入 | 行为 |
| --- | --- |
| 点两颗相邻宝石 | 交换，形不成三连则自动换回 |
| 直接拖动宝石 | 往四个方向中的任意一侧滑动交换 |
| `↑ ↓ ← →` | 以当前选中格朝该方向交换 |
| `R` | 重新开始 |
| 底部「重新开始」 | 重新开始 |

### 霓虹四子棋（5219）

7×6 棋盘对电脑，点击某一列把棋子丢到该列最底部，横、竖、斜任意方向先连成四子者胜。电脑用 Alpha-Beta 剪枝的极小化极大搜索选点，三档难度分别对应搜索深度 2 / 4 / 5 与不同的随机率；会主动补自己的四连，也会封堵玩家的三连。连胜纪录保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点某一列 | 把棋子丢进该列 |
| `← →` | 移动选列光标 |
| `空格` / `Enter` | 在光标所在列落子 |
| `R` | 重新开始 |
| 底部「简单 / 普通 / 困难」 | 切换难度并重新开局 |

### 霓虹打地鼠（5220）

3×3 九宫格，45 秒内敲尽可能多的地鼠。地鼠、金地鼠与炸弹随机冒头：地鼠 10 分起、金地鼠 30 分起，连击每层再加分；炸弹扣 25 分并断连击，敲空只断连击。出洞间隔从 0.78 秒逐渐压到 0.36 秒，地鼠停留时间也随时间缩短。

| 输入 | 行为 |
| --- | --- |
| 点地鼠 | 敲击该格 |
| 数字键 `1`–`9` | 敲击对应格（左上到右下） |
| `R` | 重新开始 |
| 底部「重新开始」 | 重新开始 |

### 霓虹赛车躲避（5221）

三车道无限公路，玩家固定在画面底部，靠在车道间切换躲开迎面而来的车。车速从 0.55 提到 1.15（画面高度/秒），出车间隔从 0.95 秒压到 0.5 秒，距离越远节奏越紧；分数由行驶距离换算，撞车立即结束。

| 输入 | 行为 |
| --- | --- |
| `←` / `A`、`→` / `D` | 向左 / 右变道 |
| 点左右半屏 | 向该侧变道 |
| 在画布上横向滑动 | 按滑动方向变道 |
| 底部「← / →」 | 手机端变道 |
| `R` | 重新开始 |

### 霓虹连连看（5222）

8×6 棋盘铺满 24 对图案，点两张相同图案即可消掉，前提是它们能用不超过两个拐点的折线连起来——折线可以绕出棋盘外的一圈通道。每消一对得 10 分并在 2.4 秒内连消叠连击（每层 +2，最多 +10），同时补 1.5 秒；提示扣 3 秒、打乱扣 5 秒；消到无可消会自动重排剩余图案。120 秒内清空全部图案即可通关，剩余秒数按 4 分/秒折算成奖励分。

| 输入 | 行为 |
| --- | --- |
| 点击两张相同图案 | 选中 / 消除 |
| `↑ ↓ ← →` | 移动键盘光标 |
| `空格` / `Enter` | 选中光标所在图案 |
| `H` | 提示一对可消图案（−3 秒） |
| `S` | 打乱剩余图案（−5 秒） |
| `R` | 重新开始 |
| 底部「提示 / 打乱 / 重新开始」 | 手机端同上 |

### 霓虹迷宫（5223）

每关用随机化深度优先搜索长出一座完美迷宫（任意两格有且只有一条通路），走遍全图捡齐宝石再回到右下角出口过关。第 1 关 9×7、3 颗宝石，之后逐关变大变多，四关之后固定在 15×11、6 颗宝石；时限 60 + 8×关卡 秒、封顶 130 秒。宝石每颗 25 分，过关奖励 80 + 剩余秒数×6，跨关累计。

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 向该方向走一格 |
| 画布上滑动 | 按滑动方向走一格 |
| `R` | 重新开始 |
| 底部「▲ ◀ ▼ ▶」 | 手机端移动 |

### 霓虹黑白棋（5224）

8×8 标准黑白棋，你执黑先行、电脑执白。落子必须在横、竖、斜八个方向里夹住至少一颗对方棋子，夹住的全部翻色；任一方无棋可下时自动跳过，双方都无棋可下即终局，按子数定胜负。电脑用深度 3 的 Alpha-Beta 搜索，评估里给角位高权重、星位负权重，并加上双方行动力差；获胜的净胜子数会记进纪录。

| 输入 | 行为 |
| --- | --- |
| 点亮点 | 在可落点落子 |
| `↑ ↓ ← →` | 移动键盘光标 |
| `空格` / `Enter` | 在光标处落子 |
| `R` | 重新开始 |
| 底部「重新开始」 | 重新开始 |

### 霓虹五子棋（5225）

15×15 五子棋，你执黑先行、电脑执白。电脑只考虑已有棋子两格内的空位，按「成五 / 活四 / 冲四 / 活三」的棋型给攻守两方向打分，防守权重略高于进攻，所以活三、冲四会被优先封堵，同时也会顺手做自己的连线。任意方向先连成五子即结束，连续获胜的场次记进纪录。

| 输入 | 行为 |
| --- | --- |
| 点击交叉点 | 落子 |
| `Enter` | 开始对局 |
| `R` | 重新开始 |
| 底部「重新开始」 | 重新开始 |

### 霓虹数独（5226）

标准 9×9 数独，三档难度对应不同的挖空数量。每局先用随机回溯填出完整解，再逐格挖空并用「解的个数」校验，保证谜面有且只有一个答案。点击格子选中后按 1–9 填数，填错会标红并累计错误；提示会直接填出一格正确答案。完成时按难度分别记录最佳用时。

| 输入 | 行为 |
| --- | --- |
| 点击格子 | 选中该格 |
| `1`–`9` | 填入数字 |
| `Backspace` / `Delete` / `0` | 清除当前格 |
| `↑ ↓ ← →` | 移动选中格 |
| `H` | 提示一格 |
| `R` | 重开一题 |
| 底部难度按钮 | 切换简单 / 中等 / 困难并重新出题 |

### 霓虹孔明棋（5227）

经典单人跳棋，7×7 十字棋盘摆满棋子、中心留空。棋子只能沿横竖方向跳过相邻的一枚棋子落进空格，被跳过的棋子随即拿走；点棋子选中，可落点会发光，走错还能一路撤销。无路可走时结算，剩余棋子越少越好，只剩中心一子即完美通关，最少剩余子数会记进纪录。

| 输入 | 行为 |
| --- | --- |
| 点击棋子 | 选中 |
| 点击发光空位 | 跳到该位置 |
| `U` / `Z` | 撤销上一跳 |
| `R` | 重开一局 |
| 底部「撤销」 | 撤销上一跳 |

### 霓虹跳棋（5228）

8×8 标准跳棋，只在深色格上走子，你执黑在下方先行、电脑执白在上方。只要有子可吃就必须吃，连吃要在同一回合一路走完，走到对面底线升王（王可以前后四个方向走与吃）；升王会立刻结束这一回合。对方棋子被吃光或无路可走即败，连续 40 回合没有吃子与升王判和。电脑用 Minimax + Alpha-Beta 搜索，评估子力、推进与边线安全，会主动换成连吃、也会躲开必被吃的格子。连胜纪录保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点击自己的棋子 | 选中，可落点会发光（可吃子的落点用红色高亮） |
| 点击发光格 | 走到该格；连吃时继续点下一个落点 |
| `R` | 重开一局 |
| 底部「重新开始」 | 重开一局 |

### 霓虹点灯（5229）

5×5 灯阵，点任意一格会和它上下左右四格一起翻转，把全部灯熄灭即通关。每局都是从「全灭」倒着随机按 7~11 次生成的，所以一定有解；每局还会在 GF(2) 上用高斯消元算出最少需要几步，正正好走完就是完美通关。开局按不同步数生成，亮灯数从十几盏到二十盏不等。完美通关次数保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点击格子 | 翻转该格与上下左右四格 |
| `R` / `Enter` | 换一局 |
| 底部「换一局」 | 换一局 |

### 霓虹数织（5230）

8×8 / 10×10 / 12×12 三档数织（Nonogram）。每行每列的数字是这一行里连续涂黑段的长度，段与段之间至少空一格；点格子涂黑、再点清除，右键或切到打叉模式标记确定为空。完成判定只看所有行与列是否都满足提示，所以有多个解时任意一个都算对；每列的提示数字由谜底算出，出题时还会校验没有空行空列。拖动可以连着涂一排，提示会直接改对一格，最佳用时按难度分别记录在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点击格子 | 按当前模式涂黑 / 打叉，再点同格则清除 |
| 按住并拖动 | 沿经过的格子连续涂同一状态 |
| 右键点击 | 直接打叉 |
| `M` | 切换涂色 / 打叉模式 |
| `H` | 提示，改对一格 |
| `R` / `Enter` | 重开一题 |
| 底部「8×8 / 10×10 / 12×12」 | 切换难度并重新出题 |

### 霓虹纸牌接龙（5231）

经典 Klondike 接龙：7 列牌从左到右分别发 1~7 张，每列只有最后一张亮出，牌堆剩 24 张。点牌堆抽一张到废牌堆，牌堆空了再点会把废牌堆整摞翻回来。列上按「点数小一、颜色相反」叠牌，整段亮牌可以一起搬走；空列只接受 K。四个收牌区从 A 起同花色往上收，凑满 52 张即通关。被搬走的牌如果露出背面会自动翻开，所有操作都能撤销，还可以一键把能收的牌全部收走。用时与步数（抽牌不计步）两项纪录分别保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点牌堆 | 抽一张；牌堆空时把废牌堆翻回来 |
| 点废牌堆顶 | 选中 / 取消选中 |
| 点列上的亮牌 | 选中该牌及其下面的整段牌 |
| 选中后点落点 | 移到目标列或收牌区 |
| 底部「撤销」 | 回退一步（抽牌与移动都可撤销） |
| 底部「自动收牌」 | 把能安全收进底牌区的牌一次收走 |
| `空格` / `F` | 抽牌 |
| `A` | 自动收牌 |
| `U` / `Z` / `Ctrl+Z` | 撤销 |
| `R` | 重新发牌 |

### 霓虹堆叠塔（5232）

一座塔从 40 单位宽的底座开始，方块在塔顶左右匀速往返，点一下让它落下。没对齐的部分会被直接裁掉，塔身因此越来越窄；误差足够小则算完美叠合，宽度完全保留并累计连击。落点完全错开即结束，高度就是分数；方块往返速度随高度从 30 提升到 78，越往上越考验节奏。完美时会有金色环与火花提示，镜头随塔身升高平滑上移，最佳高度保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点画面 / 点「放下」 | 放下正在移动的方块 |
| `空格` / `Enter` / `J` | 放下方块 |
| `R` | 重新开始 |
| 底部「重新开始」 | 重新开始 |

### 霓虹汉诺塔（5233）

3 / 4 / 5 / 6 盘四档。三根柱子起始时所有圆盘按从大到小叠在最左，目标是把整摞搬到最右：每次只能搬最上面一个，且大盘不能压在小盘上。点柱子拿起（圆盘会浮到柱顶高亮，可落的柱子底部会亮起），再点目标柱放下；点同一根柱子取消。步数与用时同时统计，每档的最少步数（2ⁿ−1）与最佳纪录分开保存，正好用最少步数搬完会显示完美通关；所有移动都能撤销。

| 输入 | 行为 |
| --- | --- |
| 点柱子 | 拿起顶部圆盘；再点同一柱取消 |
| 点另一根柱子 | 放下圆盘（大盘压小盘会被拒绝） |
| `1` / `2` / `3` | 拿起或放下对应柱子 |
| `U` / `Z` | 撤销一步 |
| `R` | 重开当前盘数 |
| 底部「3 盘 / 4 盘 / 5 盘 / 6 盘」 | 切换盘数并重新开局 |

### 霓虹井字棋（5234）

3×3 棋盘，玩家先手画 X、电脑画 O，横竖斜先连成三子者胜。简单档电脑纯随机、普通档七成走最优解、困难档用极小化极大搜索穷尽所有走法，等于不可战胜，能逼平就是好结果。玩家的 X 与电脑的 O 都有霓虹描边，落子有弹入动画，三连会亮起金色脉冲连线。胜 / 平 / 负与当前连胜记在顶部，最佳连胜单独保存；平局不中断连胜，输棋才清零。

| 输入 | 行为 |
| --- | --- |
| 点格子 | 在该格落子，电脑随后应手 |
| `1`–`9` | 键盘落子，对应九宫格左上到右下 |
| `R` | 重新开始 |
| `Enter` | 开始对局 |
| 底部「简单 / 普通 / 困难」 | 切换电脑强度并重新开局 |

### 霓虹西蒙记忆（5235）

四个灯键（红、青、黄、紫）按顺序轮流亮起并各带一个音高，记住顺序后照原样依次点回去。每过一轮序列加长一位，单步节奏从 0.62 秒逐渐压到 0.26 秒，越往后越考验记忆与节奏。播放期间输入无效，中央视窗显示当前序列长度与「请记住 / 请复现」提示；按错一个立即结束，按对最后一个灯键才算过关。最佳过关轮数保存在浏览器，刷新纪录时结算浮层会提示。

| 输入 | 行为 |
| --- | --- |
| 点灯键 | 输入该键（播放阶段无效） |
| `1` / `2` / `3` / `4` | 对应左上 / 右上 / 左下 / 右下四个灯键 |
| `R` | 重新开始 |
| `Enter` | 开始游戏 |
| 底部「重新开始」 | 重新开始 |

### 霓虹平台跳跃（5236）

三关横向卷轴跑酷，视角跟随主角平滑推进。重力、跳跃与地形碰撞都按帧计算，长按跳跃跳得更高、短按是小跳，落地前 0.09 秒内仍可起跳（土狼时间）。金币吃一个 10 分，巡逻小怪从头顶踩下可以消灭并弹起（50 分），侧面碰到则掉一条命并回到关卡起点；掉进坑里同样掉命，一共三条命。跑到终点旗过关，三关全部冲线结算总用时，最佳用时保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 左右移动 |
| `空格` / `↑` / `W` | 跳跃（长按更高，短按小跳） |
| `P` / `Esc` | 暂停 / 继续 |
| `R` | 重新开始 |
| `Enter` | 开始游戏 |
| 底部「← 左 / 跳 / 右 →」 | 手机端按住移动与跳跃 |

### 霓虹水管（5237）

8×6 网格，每格是一段直管或弯管，点一下顺时针旋转。左上入水口固定为「左 + 下」，右下出水口固定为「上 + 右」；布置好后按「通水」，水从入水口一格一格往前推进，每进入一格加 10 分。放水途中仍能转动没有水的管子来临时改道，但水不能倒流、不能回头，走进没有对应接口的死路就漏水结束。每关 40 秒，抵达出水口按剩余时间结算奖励并进入下一关，水流间隔逐关缩短（1.15 秒 → 最快 0.45 秒），最高分保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| 点格子 | 顺时针旋转该水管（固定件与已通水格不可转） |
| `空格` | 通水 |
| `R` | 重新开始 |
| `Enter` | 开始游戏 |
| 底部「通水 / 重新开始」 | 开始放水 / 重开一局 |

### 霓虹密码破译（5238）

四位密码由红、蓝、绿、黄、紫、青六种颜色组成，颜色可以重复。每次填满一行提交，右侧给出两列反馈：实心圆点表示「颜色和位置都对」，空心圆点表示「颜色对但位置不对」。十次机会内猜中即赢，最少猜中次数保存在浏览器。密码行在游戏进行中显示为问号，结算时才揭示。

| 输入 | 行为 |
| --- | --- |
| 点下方色块 | 把颜色填进当前行最左边的空格 |
| 点当前行的色块 | 取回该格颜色 |
| `1`–`6` | 选择对应颜色 |
| `Enter` | 提交当前行 / 开始游戏 |
| `Backspace` | 清空当前行 |
| `R` | 重新开始 |
| 底部「提交 / 清空 / 重新开始」 | 提交、清空当前行、重开一局 |

### 霓虹弹珠台（5239）

顶部发射器可以左右移动，按空格或点画面朝该处发射。弹珠受重力下落，撞到钉子会反射并带随机切向偏转，每撞一次钉子加 1 分（大钉子 3 分）；落进底部五个槽位，按 100 / 25 / 5 / 25 / 100 计分，两侧大奖最难进。十颗弹珠一局，命中钉子与落槽都有即时音效，最高分保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 移动发射器 |
| `空格` / `Enter` | 发射弹珠 |
| 点画面任意位置 | 把发射器移到该处并立刻发射 |
| `R` | 重新开始 |
| 底部「发射 / 重新开始」 | 发射 / 重开一局 |

### 霓虹倒水排序（5240）

四色 / 五色 / 六色三档，每瓶最多四格，另有两只空瓶。先点源瓶再点目标瓶，只能把顶部同色且连续的一段倒进空瓶或顶部同色的瓶子，受目标剩余空间限制会只倒一部分。把每瓶都倒成单色即过关，步数越少越好，三档最少步数分别保存在浏览器。打乱用的是「倒水的逆操作」，从每瓶单色的完成态反向拆分，所以每个局面都保证可解；倒错了可以一路撤销。

| 输入 | 行为 |
| --- | --- |
| 点瓶子 | 第一次选中源瓶，第二次点目标瓶倒水；再点源瓶取消 |
| `1`–`8` | 选中对应瓶子 |
| `U` | 撤销一步 |
| `R` | 重新开始当前档位 |
| 底部「4 色 / 5 色 / 6 色」 | 切换档位并重新打乱 |
| 底部「撤销 / 重新开始」 | 撤销一步 / 重开一局 |

### 霓虹飞镖（5241）

标准二十分区靶面，含三倍环、双倍环、外红心与红心。移动鼠标瞄准，右侧力量条在 0 与 100 之间来回摆动，越接近中间 55 的位置抖动越小；按空格或点画面投出，每轮三镖、共八轮，累计总分，最佳成绩保存在浏览器。画布上的青色虚线圈就是当前力量的预计散布，力量偏离甜点时圈会明显变大。

| 输入 | 行为 |
| --- | --- |
| 移动鼠标 / 点画面 | 瞄准 / 瞄准并投镖 |
| `空格` / `Enter` | 开始游戏 / 投镖 |
| `← → ↑ ↓` | 微调瞄准点 |
| `R` | 重新开始 |
| 底部「投镖 / 重新开始」 | 投出一镖 / 重开一局 |

### 霓虹猜词（5242）

六次机会猜一个五字母英文单词（答案来自内置的两百多个常用词）。每次提交后，每个字母按三色反馈：绿色是位置正确、黄色是字母存在但位置不对、灰色是单词里没有这个字母；重复字母按实际个数结算，不会因为猜了五个相同字母而多算命中。屏幕键盘会同步显示已经试过的字母，最佳次数保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `A`–`Z` | 输入字母（自动转大写，满五个后拒绝继续输入） |
| `Enter` | 提交当前单词 |
| `Backspace` | 删除最后一个字母 |
| `Esc` | 重新开始 |
| 点屏幕键盘 | 输入字母 / 提交 / 退格 |
| 底部「清空 / 重新开始」 | 清空当前输入 / 重开一局 |

### 霓虹反应测试（5243）

每轮先随机等待 1.2~3.0 秒，画面由红变绿的一瞬间点击（或按空格）测反应时间；红灯期间点击算抢跑，本轮成绩作废并重新等待。五轮结束后取平均毫秒数，越低越好，最佳平均保存在浏览器。等待阶段有呼吸圆点提示，变绿后色块会在中央实时显示当前毫秒数。

| 输入 | 行为 |
| --- | --- |
| 点画面 / 按 `空格` | 开始测试 / 到点点击 / 抢跑后重来 |
| `Esc` | 重新开始 |
| 底部「点击反应 / 重新开始」 | 手动点击 / 重开一局 |

### 霓虹二十一点（5244）

单副牌二十一点。开局玩家两张明牌、庄家一张明牌一张暗牌；要牌逼近 21 点但不能超过，停牌后庄家补到 17 点（含）以上再比大小。A 先按 11 算，爆点时自动降为 1，所以 A + 5 + 9 仍然是 15 点。赢一局连胜加一，平局保留连胜、输棋清零，最佳连胜保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `H` / 底部「要牌」 | 要一张牌 |
| `S` / `Enter` / 底部「停牌」 | 停牌并让庄家补牌 |
| `R` / `Esc` | 重新开始 |
| 点画面 | 开始发牌 / 再来一局 |

### 霓虹猜拳（5245）

石头剪刀布，先赢三局者胜，平局只计入平局数、不推进比分。电脑随机出手，画面两侧实时显示双方手势与三个比分点，下方保留最近十二回合的历史。玩家连胜与最佳连胜跨场次保留，最佳连胜保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `1` / 底部「石头」 | 出石头 |
| `2` / 底部「剪刀」 | 出剪刀 |
| `3` / 底部「布」 | 出布 |
| `Esc` / 底部「重新开始」 | 重新开始一场 |
| `Enter` / 点画面 | 开始 / 再来一场 |

### 霓虹打字测试（5246）

三十秒内尽快敲完屏幕上的英文单词。敲对一个字母就高亮一格，敲完最后一个字母自动换下一个词并加一分；敲错字母会断连击并计入错误，但不会卡住输入。顶部时间条会随剩余时间变色，底部实时显示词数、错误、连击与每分钟词数。最佳词数保存在浏览器。

| 输入 | 行为 |
| --- | --- |
| `A`–`Z` | 敲字母（不区分大小写） |
| `Backspace` | 退格 |
| `Esc` | 重新开始 |
| `Enter` / 点画面 | 开始测试 |
| 底部「重新开始」 | 重开一局 |

### 霓虹猜数字（5247）

随机一个 1~100 的整数，每次提交会告诉你是大了还是小了，并把剩余可能区间收窄显示在进度条上；用了几次就是成绩，最少次数保存在浏览器。画面下方保留最近十次的猜测与方向，猜中后直接揭晓答案。用二分法通常七次以内就能猜中。

| 输入 | 行为 |
| --- | --- |
| `0`–`9` | 输入数字（最多三位，前导零自动替换） |
| `Enter` / 底部「提交」 | 提交猜测 |
| `Backspace` | 退格 |
| `Esc` | 重新开始 |
| `Enter` / 点画面 | 开始新一局 |

四十六款游戏都有屏幕按钮，手机可直接玩；最高分与最佳成绩各自保存在浏览器 `localStorage`。

## 目录结构

```
net-game.slnx                     # 四十七个项目组成的解决方案
.run/
├── Desktop-Run.run.xml           # 运行桌面
├── Snake-Run.run.xml             # 运行贪吃蛇
├── Tetris-Run.run.xml            # 运行方块坠落
├── Game2048-Run.run.xml          # 运行数字合并
├── Breakout-Run.run.xml          # 运行打砖块
├── Minesweeper-Run.run.xml       # 运行扫雷
├── Slicer-Run.run.xml            # 运行切水果
├── Bubble-Run.run.xml            # 运行泡泡龙
├── Galaxian-Run.run.xml          # 运行小蜜蜂
├── Flappy-Run.run.xml            # 运行像素鸟
├── Tank-Run.run.xml              # 运行坦克大战
├── Pong-Run.run.xml              # 运行乒乓
├── Sokoban-Run.run.xml           # 运行推箱子
├── Pac-Run.run.xml               # 运行吃豆人
├── Jumper-Run.run.xml            # 运行跳跃者
├── Puzzle-Run.run.xml            # 运行华容道
├── Memory-Run.run.xml            # 运行记忆翻牌
├── Match3-Run.run.xml            # 运行三消
├── Connect4-Run.run.xml          # 运行四子棋
├── Whack-Run.run.xml             # 运行打地鼠
├── Racer-Run.run.xml             # 运行赛车躲避
├── Link-Run.run.xml              # 运行连连看
├── Maze-Run.run.xml              # 运行迷宫
├── Reversi-Run.run.xml           # 运行黑白棋
├── Gomoku-Run.run.xml            # 运行五子棋
├── Sudoku-Run.run.xml            # 运行数独
├── Peg-Run.run.xml               # 运行孔明棋
├── Checkers-Run.run.xml          # 运行跳棋
├── Lights-Run.run.xml            # 运行点灯
├── Nonogram-Run.run.xml          # 运行数织
├── Solitaire-Run.run.xml         # 运行纸牌接龙
├── Stack-Run.run.xml             # 运行堆叠塔
├── Hanoi-Run.run.xml             # 运行汉诺塔
├── TicTacToe-Run.run.xml         # 运行井字棋
├── Simon-Run.run.xml             # 运行西蒙记忆
├── Platformer-Run.run.xml        # 运行平台跳跃
├── Pipes-Run.run.xml             # 运行水管
├── Mastermind-Run.run.xml        # 运行密码破译
├── Pachinko-Run.run.xml          # 运行弹珠台
└── SnakeWasm-Build.run.xml       # 编译整个解决方案
src/
├── NetGame.Shared/               # 共享 Razor 类库（无游戏规则）
│   ├── Components/               # GameHeader（顶部栏 + 统计）、GameOverlay（浮层）
│   ├── Models/StatItem.cs        # 统计项
│   └── wwwroot/                  # 主题 app.css、公共 common.js（存档/音效）、图标
├── NetGame.Desktop/              # 桌面启动器
│   ├── GameCatalog.cs            # 游戏清单（名称/标签/端口/图标键）
│   ├── Components/AppIcon.razor  # 按 key 渲染图标
│   ├── Pages/Home.razor(.css)    # 图标网格、时钟
│   └── wwwroot/                  # index.html、主题样式、图标
├── NetGame.Snake/                # 贪吃蛇应用
│   ├── Game/                     # 纯 C# 规则引擎（无浏览器依赖）
│   │   ├── GamePrimitives.cs     # GameStatus / Direction / StepResult / Cell
│   │   └── SnakeGame.cs          # 移动、碰撞、食物、计分、加速
│   ├── Pages/Snake.razor(.css)   # 页面、HUD、覆盖层、触摸方向盘
│   └── wwwroot/js/snake.js       # 绘制、帧循环、输入、存档、音效
├── NetGame.Tetris/               # 方块坠落应用
│   ├── Game/                     # 纯 C# 规则引擎
│   │   ├── GameStatus.cs
│   │   ├── TetrisTypes.cs        # TetrominoType / TetrisAction
│   │   └── TetrisGame.cs         # 7-bag、旋转踢墙、消行、升级
│   ├── Pages/Tetris.razor(.css)  # 页面、HUD、NEXT 预览、覆盖层
│   └── wwwroot/js/tetris.js      # 绘制、帧循环、输入、存档、音效
├── NetGame.Game2048/             # 数字合并应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── GameTypes.cs          # GameStatus / SlideDirection / MoveOutcome
    │   └── Game2048.cs           # 滑动合并、计分、随机补块、胜负判定
    ├── Pages/Game2048Page.razor(.css)  # 页面、HUD、覆盖层、触摸方向键
    └── wwwroot/js/game2048.js    # 绘制、输入、存档、音效
├── NetGame.Breakout/             # 打砖块应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── BreakoutTypes.cs      # GameStatus / PlayerInput / GameEvent / Particle
    │   └── BreakoutGame.cs       # 挡板、球反弹、砖块布局、关卡推进
    ├── Pages/BreakoutPage.razor(.css)  # 页面、HUD、覆盖层、触摸按钮
    └── wwwroot/js/breakout.js    # 绘制、帧循环、输入、存档、音效
├── NetGame.Minesweeper/          # 扫雷应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── MinesweeperTypes.cs   # GameStatus / Difficulty / CellView / RevealResult
    │   └── MinesweeperGame.cs    # 布雷、首点安全、连锁展开、插旗、计时
    ├── Pages/MinesweeperPage.razor(.css)  # 页面、HUD、覆盖层、难度切换
    └── wwwroot/js/minesweeper.js # 绘制、点击/长按、存档、音效
├── NetGame.Slicer/               # 切水果应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── SlicerTypes.cs        # GameStatus / FruitKind / Fruit / FruitHalf / Spark
    │   └── SlicerGame.cs         # 抛水果、重力、线段判定、连击、漏果与炸弹
    ├── Pages/SlicerPage.razor(.css)  # 页面、HUD、覆盖层、暂停/重开
    └── wwwroot/js/slicer.js      # 绘制、刀轨、挥砍输入、存档、音效
├── NetGame.Bubble/               # 泡泡龙应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── BubbleTypes.cs        # GameStatus / Projectile / Spark
    │   └── BubbleGame.cs         # 六边形网格、飞行反弹、黏附、爆破与压行
    ├── Pages/BubblePage.razor(.css)  # 页面、HUD、覆盖层、暂停/重开
    └── wwwroot/js/bubble.js      # 绘制、瞄准线、输入、存档、音效
├── NetGame.Galaxian/             # 小蜜蜂应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── GalaxianTypes.cs      # GameStatus / PlayerInput / Enemy / Bullet / Particle
    │   └── GalaxianGame.cs       # 编队漂移、俯冲、射击、碰撞与波次推进
    ├── Pages/GalaxianPage.razor(.css)  # 页面、HUD、覆盖层、触摸按钮
    └── wwwroot/js/galaxian.js    # 星空、绘制、输入、存档、音效
├── NetGame.Flappy/               # 像素鸟应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── FlappyTypes.cs        # GameStatus / Pipe
    │   └── FlappyGame.cs         # 重力与扇翅、管道生成、碰撞与计分
    ├── Pages/FlappyPage.razor(.css)  # 页面、HUD、覆盖层、扇翅按钮
    └── wwwroot/js/flappy.js      # 天空/云/管道/小鸟绘制、输入、存档、音效
├── NetGame.Tank/                 # 坦克大战应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── TankTypes.cs          # GameStatus / Direction / PlayerInput / Tank / Shell
    │   └── TankGame.cs           # 格子地图、砖墙钢墙、敌人 AI、炮弹与波次
    ├── Pages/TankPage.razor(.css)    # 页面、HUD、覆盖层、方向与开火按钮
    └── wwwroot/js/tank.js        # 砖墙/钢墙/基地/坦克绘制、输入、存档、音效
├── NetGame.Pong/                 # 乒乓应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── PongTypes.cs          # GameStatus
    │   └── PongGame.cs           # 挡板移动、球反弹与加速、电脑 AI、7 分制
    ├── Pages/PongPage.razor(.css)    # 页面、HUD、覆盖层、上下移动按钮
    └── wwwroot/js/pong.js        # 球场、球轨迹、比分绘制、指针瞄准、存档、音效
├── NetGame.Sokoban/              # 推箱子应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── SokobanTypes.cs       # GameStatus / MoveDirection / Cell
    │   └── SokobanGame.cs        # 六关地图、推动判定、撤销历史、最少步数
    ├── Pages/SokobanPage.razor(.css)  # 页面、HUD、覆盖层、方向按钮
    └── wwwroot/js/sokoban.js     # 格子/箱子/目标点绘制、键盘与滑动、存档、音效
├── NetGame.Pac/                  # 吃豆人应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── PacTypes.cs           # GameStatus / Direction / GhostKind / Actor / Ghost
    │   └── PacGame.cs            # 迷宫、吃豆、四种幽灵 AI、追猎模式、关卡推进
    ├── Pages/PacPage.razor(.css) # 页面、HUD、覆盖层、方向按钮
    └── wwwroot/js/pac.js         # 迷宫/豆子/幽灵绘制、键盘与滑动、存档、音效
├── NetGame.Jumper/               # 跳跃者应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── JumperTypes.cs        # GameStatus / PlatformKind / Platform
    │   └── JumperGame.cs         # 重力弹跳、踏板生成与清理、镜头、掉落判定
    ├── Pages/JumperPage.razor(.css)  # 页面、HUD、覆盖层、左右按钮
    └── wwwroot/js/jumper.js      # 星空/踏板/主角绘制、键盘与按住输入、存档、音效
├── NetGame.Puzzle/               # 数字华容道应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── PuzzleTypes.cs        # GameStatus / MoveDirection
    │   └── PuzzleGame.cs         # 三档棋盘、滑动判定、合法步打乱、最少步数
    ├── Pages/PuzzlePage.razor(.css)  # 页面、HUD、覆盖层、方向与尺寸按钮
    └── wwwroot/js/puzzle.js      # 方块绘制、点击命中、键盘、存档、音效
├── NetGame.Memory/               # 记忆翻牌应用
│   ├── Game/                     # 纯 C# 规则引擎
│   │   ├── MemoryTypes.cs        # GameStatus / CardState / MemoryCard
│   │   └── MemoryGame.cs         # 三档牌面、翻牌配对、盖回计时、最少步数
│   ├── Pages/MemoryPage.razor(.css)  # 页面、HUD、覆盖层、难度按钮
│   └── wwwroot/js/memory.js      # 牌面绘制、点击命中、倒计时提示、存档、音效
├── NetGame.Match3/               # 三消应用
│   ├── Game/                     # 纯 C# 规则引擎
│   │   ├── Match3Types.cs        # Match3Status / ResolvePhase / GemFall
│   │   └── Match3Game.cs         # 棋盘生成、交换判定、消除、下落补位、连锁计分、洗牌
│   ├── Pages/Match3Page.razor(.css)  # 页面、HUD、覆盖层、重新开始
│   └── wwwroot/js/match3.js      # 宝石绘制、交换/消除/下落插值、点击与拖动、存档、音效
└── NetGame.Link/                 # 连连看应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── LinkTypes.cs          # LinkStatus / PickOutcome / GridPoint
    │   └── LinkGame.cs           # 铺盘、通路判定、消除、计时、连击、提示与重排
    ├── Pages/LinkPage.razor(.css)  # 页面、HUD、覆盖层、提示/打乱/重开按钮
    └── wwwroot/js/link.js        # 图案绘制、连线特效、点击与键盘、存档、音效
└── NetGame.Maze/                 # 迷宫应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── MazeTypes.cs          # MazeStatus / MazeDirection
    │   └── MazeGame.cs           # 迷宫生成、移动插值、宝石、出口与关卡
    ├── Pages/MazePage.razor(.css)  # 页面、HUD、覆盖层、方向按钮
    └── wwwroot/js/maze.js        # 墙体/宝石/出口/玩家绘制、键盘与滑动、存档、音效
├── NetGame.Reversi/              # 黑白棋应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── ReversiTypes.cs       # Disc / ReversiStatus / ReversiResult / PlaceOutcome
    │   └── ReversiGame.cs        # 八向夹吃、跳过、Alpha-Beta 搜索、终局与纪录
    ├── Pages/ReversiPage.razor(.css)  # 页面、HUD、覆盖层、重新开始
    └── wwwroot/js/reversi.js     # 棋盘/棋子/可落点绘制、点击与键盘、存档、音效
└── NetGame.Gomoku/               # 五子棋应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── GomokuTypes.cs        # GomokuStatus / GomokuResult / MoveOutcome
    │   └── GomokuGame.cs         # 五连判定、棋型打分、电脑落子、连胜纪录
    ├── Pages/GomokuPage.razor(.css)  # 页面、HUD、覆盖层、重新开始
    └── wwwroot/js/gomoku.js      # 棋盘/棋子/胜利连线绘制、点击与键盘、存档、音效
└── NetGame.Sudoku/               # 数独应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── SudokuTypes.cs        # SudokuStatus / SudokuDifficulty / FillOutcome
    │   └── SudokuGame.cs         # 唯一解出题、填数校验、提示、计时与最佳成绩
    ├── Pages/SudokuPage.razor(.css)  # 页面、HUD、覆盖层、难度与提示按钮
    └── wwwroot/js/sudoku.js      # 盘面/数字/高亮绘制、点击与键盘、存档、音效
└── NetGame.Peg/                  # 孔明棋应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── PegTypes.cs           # PegStatus / TapOutcome
    │   └── PegGame.cs            # 十字棋盘、跳子判定、撤销、结算与最少纪录
    ├── Pages/PegPage.razor(.css) # 页面、HUD、覆盖层、撤销与重开按钮
    └── wwwroot/js/peg.js         # 棋盘/棋子/可落点绘制、点击与键盘、存档、音效
└── NetGame.Checkers/             # 跳棋应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── CheckersTypes.cs      # CheckersStatus / CheckersResult / TapOutcome
    │   └── CheckersGame.cs       # 强制吃子、连吃、升王、终局与 Alpha-Beta 电脑
    ├── Pages/CheckersPage.razor(.css)  # 页面、HUD、覆盖层、重新开始
    └── wwwroot/js/checkers.js    # 棋盘/棋子/王冠/可落点绘制、点击与键盘、存档、音效
└── NetGame.Lights/               # 点灯应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── LightsTypes.cs        # LightsStatus / ToggleOutcome
    │   └── LightsGame.cs         # 十字翻转、倒推生成、GF(2) 最少步数、完美判定
    ├── Pages/LightsPage.razor(.css)  # 页面、HUD、覆盖层、换一局按钮
    └── wwwroot/js/lights.js      # 方格灯/翻转脉冲绘制、点击与键盘、存档、音效
└── NetGame.Nonogram/             # 数织应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── NonogramTypes.cs      # NonogramStatus / NonogramDifficulty / SetOutcome
    │   └── NonogramGame.cs       # 随机出题、行列提示、涂格、提示、计时与最佳成绩
    ├── Pages/NonogramPage.razor(.css)  # 页面、HUD、覆盖层、模式/提示/难度按钮
    └── wwwroot/js/nonogram.js    # 提示数字/格子绘制、拖动涂色、存档、音效
└── NetGame.Solitaire/            # 纸牌接龙应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── SolitaireGame.cs      # 发牌、抽牌、列间移动、收牌区、撤销与纪录
    ├── Pages/SolitairePage.razor(.css)  # 页面、HUD、覆盖层、撤销/自动收牌/重开按钮
    └── wwwroot/js/solitaire.js   # 牌桌布局、发牌与堆叠绘制、点击命中、存档、音效
└── NetGame.Stack/                # 堆叠塔应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── StackGame.cs          # 方块往返、落下裁切、完美叠合、速度曲线与纪录
    ├── Pages/StackPage.razor(.css)  # 页面、HUD、覆盖层、放下/重开按钮
    └── wwwroot/js/stack.js       # 镜头跟随、方块与完美特效绘制、点击与空格、存档、音效
└── NetGame.Hanoi/                # 汉诺塔应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── HanoiGame.cs          # 拿放校验、步数、撤销、最少步数与每档纪录
    ├── Pages/HanoiPage.razor(.css)  # 页面、HUD、覆盖层、盘数/撤销/重开按钮
    └── wwwroot/js/hanoi.js       # 三柱布局、圆盘与可落点绘制、点击与键盘、存档、音效
└── NetGame.TicTacToe/            # 井字棋应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── TicTacToeGame.cs      # 落子、三连判定、Minimax 电脑、战绩与连胜
    ├── Pages/TicTacToePage.razor(.css)  # 页面、HUD、覆盖层、难度/重开按钮
    └── wwwroot/js/tictactoe.js   # 棋盘与 X/O 绘制、悬停高亮、点击与键盘、存档、音效
└── NetGame.Simon/                # 西蒙记忆应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── SimonGame.cs          # 序列生成、播放计时、输入校验与最佳轮数
    ├── Pages/SimonPage.razor(.css)  # 页面、HUD、覆盖层、重开按钮
    └── wwwroot/js/simon.js       # 四灯键绘制与发光、点击与键盘、存档、音效
└── NetGame.Platformer/           # 平台跳跃应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── PlatformerTypes.cs    # 地形、金币、小怪与关卡定义
    │   └── PlatformerGame.cs     # 重力跳跃、碰撞、金币、踩怪、命数与三关推进
    ├── Pages/PlatformerPage.razor(.css)  # 页面、HUD、覆盖层、左右/跳按钮
    └── wwwroot/js/platformer.js  # 视差背景、地形与角色绘制、键盘/触摸、存档、音效
└── NetGame.Pipes/                # 水管应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── PipesGame.cs          # 网格生成、旋转、水流推进、过关与计时
    ├── Pages/PipesPage.razor(.css)  # 页面、HUD、覆盖层、通水/重开按钮
    └── wwwroot/js/pipes.js       # 网格与管件绘制、水头发光、点击与键盘、存档、音效
└── NetGame.Mastermind/           # 密码破译应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── MastermindGame.cs     # 密码生成、填色、判定、十次机会与最少次数纪录
    ├── Pages/MastermindPage.razor(.css)  # 页面、HUD、覆盖层、提交/清空/重开按钮
    └── wwwroot/js/mastermind.js  # 密码行与历史行绘制、色板、点击与键盘、存档、音效
└── NetGame.Pachinko/             # 弹珠台应用
    ├── Game/                     # 纯 C# 规则引擎
    │   └── PachinkoGame.cs       # 重力、钉子反弹、槽位结算、球数与最高分
    ├── Pages/PachinkoPage.razor(.css)  # 页面、HUD、覆盖层、发射/重开按钮
    └── wwwroot/js/pachinko.js    # 台面与弹珠绘制、瞄准线、落槽闪光、点击与键盘、存档、音效
```

> 四子棋应用结构同上：`NetGame.Connect4/Game/`（`Connect4Types.cs`、`Connect4Game.cs`）、`Pages/Connect4Page.razor(.css)`、`wwwroot/js/connect4.js`；打地鼠是 `NetGame.Whack/Game/`（`WhackTypes.cs`、`Hole.cs`、`WhackGame.cs`）、`Pages/WhackPage.razor(.css)`、`wwwroot/js/whack.js`；赛车躲避是 `NetGame.Racer/Game/`（`RacerTypes.cs`、`RacerGame.cs`）、`Pages/RacerPage.razor(.css)`、`wwwroot/js/racer.js`；连连看是 `NetGame.Link/Game/`（`LinkTypes.cs`、`LinkGame.cs`）、`Pages/LinkPage.razor(.css)`、`wwwroot/js/link.js`；迷宫是 `NetGame.Maze/Game/`（`MazeTypes.cs`、`MazeGame.cs`）、`Pages/MazePage.razor(.css)`、`wwwroot/js/maze.js`；黑白棋是 `NetGame.Reversi/Game/`（`ReversiTypes.cs`、`ReversiGame.cs`）、`Pages/ReversiPage.razor(.css)`、`wwwroot/js/reversi.js`；五子棋是 `NetGame.Gomoku/Game/`（`GomokuTypes.cs`、`GomokuGame.cs`）、`Pages/GomokuPage.razor(.css)`、`wwwroot/js/gomoku.js`；数独是 `NetGame.Sudoku/Game/`（`SudokuTypes.cs`、`SudokuGame.cs`）、`Pages/SudokuPage.razor(.css)`、`wwwroot/js/sudoku.js`；孔明棋是 `NetGame.Peg/Game/`（`PegTypes.cs`、`PegGame.cs`）、`Pages/PegPage.razor(.css)`、`wwwroot/js/peg.js`；跳棋是 `NetGame.Checkers/Game/`（`CheckersTypes.cs`、`CheckersGame.cs`）、`Pages/CheckersPage.razor(.css)`、`wwwroot/js/checkers.js`；点灯是 `NetGame.Lights/Game/`（`LightsTypes.cs`、`LightsGame.cs`）、`Pages/LightsPage.razor(.css)`、`wwwroot/js/lights.js`；数织是 `NetGame.Nonogram/Game/`（`NonogramTypes.cs`、`NonogramGame.cs`）、`Pages/NonogramPage.razor(.css)`、`wwwroot/js/nonogram.js`；纸牌接龙是 `NetGame.Solitaire/Game/`（`SolitaireGame.cs`）、`Pages/SolitairePage.razor(.css)`、`wwwroot/js/solitaire.js`；堆叠塔是 `NetGame.Stack/Game/`（`StackGame.cs`）、`Pages/StackPage.razor(.css)`、`wwwroot/js/stack.js`；汉诺塔是 `NetGame.Hanoi/Game/`（`HanoiGame.cs`）、`Pages/HanoiPage.razor(.css)`、`wwwroot/js/hanoi.js`；井字棋是 `NetGame.TicTacToe/Game/`（`TicTacToeGame.cs`）、`Pages/TicTacToePage.razor(.css)`、`wwwroot/js/tictactoe.js`；西蒙记忆是 `NetGame.Simon/Game/`（`SimonGame.cs`）、`Pages/SimonPage.razor(.css)`、`wwwroot/js/simon.js`；平台跳跃是 `NetGame.Platformer/Game/`（`PlatformerTypes.cs`、`PlatformerGame.cs`）、`Pages/PlatformerPage.razor(.css)`、`wwwroot/js/platformer.js`；水管是 `NetGame.Pipes/Game/`（`PipesGame.cs`）、`Pages/PipesPage.razor(.css)`、`wwwroot/js/pipes.js`；密码破译是 `NetGame.Mastermind/Game/`（`MastermindGame.cs`）、`Pages/MastermindPage.razor(.css)`、`wwwroot/js/mastermind.js`；弹珠台是 `NetGame.Pachinko/Game/`（`PachinkoGame.cs`）、`Pages/PachinkoPage.razor(.css)`、`wwwroot/js/pachinko.js`。

## 架构要点

1. **规则与渲染分离**：`SnakeGame` / `TetrisGame` / `Game2048` / `BreakoutGame` / `MinesweeperGame` / `SlicerGame` / `BubbleGame` / `GalaxianGame` / `FlappyGame` / `TankGame` / `PongGame` / `SokobanGame` / `PacGame` / `JumperGame` / `PuzzleGame` / `MemoryGame` / `Match3Game` / `Connect4Game` / `WhackGame` / `RacerGame` / `LinkGame` / `MazeGame` / `ReversiGame` / `GomokuGame` / `SudokuGame` / `PegGame` / `CheckersGame` / `LightsGame` / `NonogramGame` / `SolitaireGame` / `StackGame` / `HanoiGame` / `TicTacToeGame` / `SimonGame` / `PlatformerGame` / `PipesGame` / `MastermindGame` / `PachinkoGame` 只暴露状态与命令（`Start`、`Step`、`MoveLeft`、`Rotate`、`Move`、`Launch`、`Reveal`、`Slice`、`Shoot`、`Flap`、`TogglePause`、`Pick`、`Hint` 等），不引用 JS、DOM 或 Blazor。
2. **单次互操作往返**：动作类游戏每帧给 JS 一份渲染数据，JS 调用 `OnFrame(timestamp)` 后直接用返回值绘制，避免每帧多次跨语言调用；方块坠落还复用同一帧数据画 NEXT 预览。数字合并没有计时循环，只在开局与每次滑动时往返一次。
3. **固定步长累加器**：贪吃蛇、方块坠落、打砖块以固定步长累加真实时间，单帧最多补偿 100~250ms，掉帧或切回页面时不会瞬移。
4. **输入与 UI 节流**：键盘/触摸在 JS 侧采集后转成命令字符串或按键位掩码交给 C#；HUD 只在分数、最高分、等级/生命、状态变化时 `StateHasChanged`，其余帧只画 Canvas。
5. **方块坠落的两处细节**：7-bag 保证每 7 个方块内出齐 7 种；旋转失败时依次尝试左右 ±1/±2 与上移一格踢墙，贴底旋转不卡死。
6. **数字合并的合并顺序**：每条线先压缩空格，再从左（或对应边缘）向右两两合并，每格每次滑动只会合并一次，因此 `2 2 2 2` 得到 `4 4` 而不是 `8`。
7. **打砖块不穿模**：球按速度拆成不超过 4px 的小步推进，砖块碰撞取最小穿透轴反弹；挡板命中点决定反弹角度，球速随关卡与接球次数递增并设上限。
8. **扫雷首点安全**：布雷推迟到第一次揭开，并排除点开格周围 3×3；空格用显式栈做八方向连锁展开，踩雷后统一标记爆炸雷、其余雷与插错的旗。
9. **切水果按线段判定**：JS 只把每一小段挥砍轨迹交给 C#，引擎用点到线段的距离与水果半径比较，一刀扫过多个水果时按个数追加连击分；炸弹不产生半果、漏掉也不扣命。
10. **泡泡龙的六边形网格**：奇数行右移半个泡泡，邻接关系按行奇偶两组偏移计算；黏附时先按落点取格，被占用则在全部空格里挑离落点最近的合法格，保证贴着已有泡泡或顶行。
11. **泡泡龙的连锁结算**：同色连通块 ≥3 消掉并计分，随后从顶行做一次连通性搜索，未被连到的泡泡整片掉落并追加分数；连续 8 发没爆破时整体下移一行并从顶部补一行。
12. **小蜜蜂的俯冲与波次**：编队整体做正弦漂移，随机挑选编队敌人脱离并沿目标横坐标插值俯冲、边冲边瞄准射击；飞出屏幕后回到编队格，清空一波后提速重排。
13. **像素鸟的手感参数**：重力 1120、扇翅冲量 340、缝隙 138，扇翅间隔约 0.3 秒即可维持高度；准备状态下小鸟悬停起伏，第一次扇翅才开始下落，撞顶只夹住位置、不判负。
14. **坦克的格子判定**：坦克按轴对齐移动，落位前把 26px 方形覆盖到的格子全部检查一遍，砖墙可被炮弹打穿、钢墙只挡弹；基地有 3 点防护，基地被摧毁或生命耗尽即结束；敌人只在基本对准玩家、贴近基地或偶发盲射时开火，避免开局乱轰。
15. **乒乓的反弹与瞄准**：球按 5px 一步拆分推进防穿模，撞板时用「落点相对挡板中心」的偏移换算反弹角，每接一球提速并封顶；鼠标瞄准映射成挡板目标位，键盘上下键直接给方向，两种输入都由引擎按最大速度限速。电脑挡板每球带随机误差，速度低于球速上限，所以多拍之后必然出现空档。
16. **推箱子的一次交互**：移动、推动、撤销全部由引擎的历史栈驱动，撤销同时回退步数与推动次数；过关判定只看箱子是否全部踩在目标点上，箱子的「就位」状态由目标点集合推导，不额外存状态。内置六关在提交前用广度优先搜索离线验证过都有解，最短分别 5 / 11 / 14 / 13 / 22 / 18 步。
17. **吃豆人的格子推进**：角色位置存成「所在格 + 前进方向的进度」，转向只在格子中心生效，反向则在当帧把进度翻成 `1 - p` 实现立即掉头，因此既不会卡进墙里也不会瞬移。幽灵每到一个格子就用「不回头 + 距离目标最近」挑方向，四种目标分别是玩家格、玩家前方四点、以玩家为轴心的镜像点、巡逻角落；每 7 秒追猎后自动切到 6 秒散步，避免四只幽灵一直贴着玩家。豆子集合只在数量变化时同步给 JS，逐帧只传动态坐标。
18. **跳跃者的受力与生成**：只有重力和踩板冲量两个力，落地判定用「上一帧脚底在板面上方、这一帧穿到板面下方」再叠加水平重叠，避免高速下落穿过踏板；踏板在镜头之外持续生成并在掉出视野后清理，间距与特殊踏板概率随爬升提高；视觉底部的平台不保留，掉下去即判负。
19. **华容道的可解性**：打乱不是随机排列，而是从完成状态随机走 `n² × 24` 步合法滑动（并避免立即走回头路），从源头保证每一种乱序都可解；完成判定只比较「1…n²−1 顺序 + 空格在末尾」，完成后锁盘并结算最少步数。
20. **记忆翻牌的两个计时**：翻错牌后不是立刻盖回，而是给规则层一个 0.7 秒的翻回倒计时，倒计时内拒绝一切翻牌输入，避免玩家趁盖回前连点第三张；用时只在 `Running` 状态累加，暂停/结束自然停止。
21. **生命周期管理**：`DotNetObjectReference`、`ResizeObserver`、键盘/指针监听在 `DisposeAsync` 与 JS `dispose()` 中成对释放；页面隐藏时自动暂停。
22. **单页应用不带路由**：每个应用只有一个组件，`App.razor` 直接渲染页面组件，宿主 `index.html` 开启 SPA fallback 保证根路径可用。
23. **共享外壳的边界**：主题样式、顶部栏、浮层、编号存档与滑音封装进 `NetGame.Shared`，游戏只保留自己的引擎、Canvas 渲染与关卡手感；共享库升级一次，四十六款游戏同步生效。页面脚本通过 `/_content/NetGame.Shared/js/common.js` 引入公共工具，主题样式同样走 `_content` 静态资源，不再各自复制一份。
24. **三消的阶段化结算**：交换、消除、下落三段各有计时，规则层用 `ResolvePhase` 暴露当前阶段和进度，JS 只按进度做插值（交换时两颗宝石互换位置、消除时缩小淡出、下落时按 `GemFall` 的起止行滑落），所以一次连锁的每一步都能看清。交换后先检测三连再决定是否扣步，扣步只发生在真正成立的交换上；消除后从底部往上压实并补新宝石，新宝石的起始行取负值，看起来就是从棋盘外落进来。死锁检测对每一对相邻格做一次「假交换 + 匹配扫描 + 换回」，发现没有可消除的交换就重排现有宝石。
25. **四子棋的搜索**：胜利只可能由刚落下的一枚棋子造成，所以判定用「新棋子向四个方向延伸计数」而不是全盘扫描，搜索里也在落子后立刻检查，省掉大量重复扫描。Alpha-Beta 剪枝按「中列优先」的顺序展开，更容易早剪；叶子用四格窗口打分（三连 60、二连 10、单子 1，双方混杂记 0），再给中列一点偏好。胜局分数带上剩余深度，因此同等必胜时会选更快的路线。三档难度只改深度与随机率，规则层不带任何计时器，测试里可以直接反复调用。
26. **打地鼠的出洞节奏**：出洞是「一个全局计时器 + 每个洞自己的计时」两层结构，全局间隔从 0.78 秒线性压到 0.36 秒，每个洞只管自己的停留时长与冷却，所以同一时刻可以有两三只同时冒头，也不会出现同一个洞连续刷。命中后洞立刻置空并留 0.18 秒冷却，避免连点重复得分；点空的判定同样留下冲击闪光，玩家能分清「打偏了」和「没打中地鼠」。
27. **赛车躲避的坐标约定**：棋盘用一个归一化坐标系——横向以车道为单位（0.5 / 1.5 / 2.5），纵向 0 在画面顶端、1 在底端，玩家固定在 0.82。碰撞就退化成两个轴上的距离比较（纵向 ≤ 0.075、横向 < 0.62），既不依赖像素也不受画布尺寸影响；变道只改目标车道，实际车头以 6.5 车道/秒逼近，所以穿行途中会真的经过两车之间。出车时先统计「车道上沿 0.3 以内已有车」的车道并排除，保证任何时刻至少留一条空车道；后半程偶尔一次刷两辆也不会封死。
28. **连连看的通路判定**：坐标允许取 −1 与列/行数，把棋盘外那一圈当成永远可走的通道，于是「绕出去再绕回来」是合法走法。判定按拐点数分层：先试同行同列的直线（0 拐），再试两个候选拐角（1 拐），最后沿四个方向逐格直走到任意空格 r、再用 1 拐接到终点（2 拐），因此最多只放行两个拐点；折线只保留真正的拐点，渲染时直接连线。消除后若已无可消的一对，会把剩余图案重新撒到整块棋盘（而不是只交换原有格子），被围死的牌也能打散，不会出现怎么打乱都无解。
29. **迷宫的生成与移动**：用随机化深度优先（迭代栈）拆墙，长出来的是一棵生成树，所以任意两格之间恰好一条通路，出口一定可达，测试里再用一次广度优先复核全图连通、并检查「右墙 == 邻格左墙」的对称性。宝石优先放在死路、再按离起点的步数从远到近挑，保证藏在最绕的角落；起点与出口不参与。玩家不是瞬移，而是在两格之间按 0.13 秒做线性插值（`PlayerX/PlayerY` 是浮点），撞墙或正在移动时拒绝新指令，过关瞬间停表，所以结算用的剩余时间与画面显示一致。
30. **黑白棋的夹吃与电脑**：落子合法性由「八个方向逐格扫到对手棋子、再撞到自己的棋子」判定，翻子列表在判定时就收集好，`CountFlips` 只算不改，所以提示、行动力统计和真正的落子共用同一套逻辑。玩家落子后电脑立即在同一帧内应对；若玩家无棋可下，`RunAiTurns` 会连续替电脑走完这一串回合，不会出现「轮到电脑但没人动」的死锁。搜索按「角位 120 / 星位 −40 / 边 20」的权重评估，再乘上双方行动力差，深度 3 加 Alpha-Beta 剪枝；终局按子数差返回极大/极小值，所以电脑会主动追求大胜而不是勉强赢一子。
31. **五子棋的棋型打分**：电脑只遍历已有棋子两格内的空位，每个点按四个方向统计「落子后连子数 + 开放端数」，映射成成五、活四、冲四、活三、眠三等等级分；进攻分直接累加，防守分乘 1.18，因此对手的活三与冲四会被优先封堵，同时自己的四连也能抢先成五。胜负判定与胜利连线共用同一组方向偏移，赢棋后直接把整条连子交给渲染层高亮。
32. **数独的唯一解出题**：先用随机化的回溯填满完整解，再按打乱后的顺序逐格尝试挖空，每挖一格都用「最多数到 2 个解」的求解器复核，只有仍然唯一才真正留空，因此谜面从生成时就保证唯一解。填数只与内部解比较，错数记住并标红、不改棋盘结构；提示直接写入正确值并推进选中格，完成判定要求全盘既填满又全部正确；三档难度只改目标挖空数（38 / 46 / 52），最佳用时按难度分别保存。
33. **孔明棋的十字棋盘与撤销**：格子有效性由「中间三行或中间三列」直接推导，四角天然不可用；一次跳子要求起点有子、终点为空、横竖相距恰好两格且中点是棋子，跳完把三格同时改写。历史栈记录每次的起点、终点与中点，撤销按逆序还原三格并回退步数；结算只在跳完后检查「还有没有合法跳法」，所以不会出现还有棋可走却被判结束的情况，只剩中心一子时额外标记完美通关。
34. **跳棋的回合生成与强制吃子**：合法性不按单步判定，而是先把一整回合（含连吃）枚举出来——递归收集所有吃子链，只要有吃子链就丢弃全部安静走法，所以「必须吃」和「连吃不能断」是同一条规则的两种表现。玩家的连吃由 `_chainFrom` 记录中途停留的棋子，每落一步都重新只收集吃子落点，没有后续吃子才算回合结束；升王在链中被单独拦下，立刻结束这一回合。电脑复用同一套回合生成做 Minimax + Alpha-Beta 搜索，评估按子力、推进行数与边线安全加权，无路可走按「剩余深度越浅越快输」返回极值，因此会主动走能赢的路线而不是拖时间。40 回合无吃子与升王判和，避免双方王在棋盘上无限绕圈。
35. **点灯的生成与最优步数**：关卡不是手写，而是从「全灭」倒着按 7~11 次随机生成的，所以每一局都必然有解，也不会出现开局就通关。最少步数用 GF(2) 上的高斯消元求解：把 25 个格子写成 25 元一次方程组（每按一格的四个邻格系数为 1），消元后取特解再枚举自由变量的组合，选出按下次数最少的解——5×5 的零空间维数是 2，最多只需比较 4 种组合。玩家走完时如果步数正好等于这个最优值，就计一次完美通关。开局与求解都只依赖棋盘本身，测试里可以直接用求解器把每一局走通来验证。
36. **数织的出题与完成判定**：出题不是查表，而是按行随机撒 1~2 段连续黑格（段长 1~4、段间至少空一格），再根据整块棋盘反算列提示；随后校验黑格占比在 34%~66% 之间、且每一行每一列都至少有一段，不合条件就重撒，保证玩家打开就能看到有用的提示而不是大片空白。完成判定不比对某一份「标准答案」，而是把当前涂黑状态按行按列重新求连续段，逐个与提示比较——数织本来允许多解，这样才不会把另一个合法解误判成错。提示直接找第一处与出题答案不同的格子改对，所以既不会给出无意义的格子，也不会破坏提示的自洽性。
37. **纸牌接龙的撤销与自动翻牌**：每一步操作前把牌堆、废牌堆、四摞收牌区、七列牌与每列亮牌数量整体快照进历史栈（上限 160 步），撤销就是整体还原，所以「抽牌、翻回、搬整段牌、上收牌区、自动收牌」都能一步退回。搬走整段牌后如果这一列还剩背面牌，会立刻自动翻开，省掉一次点击；收牌区只允许同花色按 A→K 递增，空列只允许 K，这两条和叠牌规则共用同一组判定函数。自动收牌只收「收牌区顶正好差一张」的牌，反复扫描直到没有可收的牌，因此在还有牌没翻开时也能安全使用；通关后仍可撤销继续，纪录只在首次通关时结算。
38. **堆叠塔的裁切与完美判定**：世界宽度固定为 100，所有判断都是浮点区间比较——重叠段取两块区间的交集，交集小于 0.8 就算完全错开；落点误差在 1.2 以内且不比下层宽则算完美，宽度原样保留。方块到达左右边界时直接夹紧并反向，因此不会因为在边缘多按一帧而卡出画面。下一块固定从另一侧出发（按已叠高度奇偶决定），玩家始终有完整的穿屏时间；速度只由高度决定（30 + 高度 × 0.9，封顶 78），规则层不读时间也不依赖帧率。完美闪光是一个 0→1→0 的衰减值，渲染层据此画金环、射线与连击文字，不需要额外的动画状态。
39. **汉诺塔的拿放与撤销**：选择状态只是一根柱子的下标，第一次点击暂存、第二次点击才真正落子；落子前统一比较「源柱顶」与「目标柱顶」，目标为空或顶盘更大才允许，非法落点只拒绝不改选择，方便玩家直接改点另一根柱子。历史栈记录每一步的起止柱，撤销就是把目标柱顶搬回源柱并回退步数，不需要重建整局。最少步数用 2ⁿ−1 直接算，通关时同时比较「步数更少」和「用时更短」两条纪录，但只有前者与最优值相等才标记完美；四档盘数的纪录各自独立存放在数组里，切档不会丢。
40. **井字棋的必不败搜索**：困难档在 9 格棋盘上直接做完整的极小化极大搜索，叶子按「电脑胜 10−深度 / 玩家胜 深度−10 / 平局 0」计分，因此同等必胜时会挑最快结束、必败时会拖最久。搜索顺序固定为「中心 → 四角 → 四边」，既让开局自然，也让剪枝前就撞上最好的点。简单档只随机挑空格，普通档 30% 概率随机、其余走搜索；玩家落子与电脑应手在同一个 `TapCell` 调用里同步完成，规则层不需要「等待电脑」的中间状态。连胜只在玩家获胜时累加，平局保留、输棋清零，最佳连胜单独保存。
41. **西蒙记忆的播放时钟**：一整轮播放由「预滚 −0.45 秒 + 每步固定时长」推算，`Update` 只累加一个计时器，灯键下标与「亮 / 暗」都由计时器除以步长直接得出，规则层不需要为每个灯键单独开计时器或状态机。步长随轮次缩短（0.62 − 0.025 × (轮−1)，封底 0.26），亮灯时长取步长的 62%，所以不管节奏多快都留得住暗场间隔。过关在按下最后一个灯键的同一帧内完成：先记过关数、刷新最佳，再追加一个新灯键并把计时器打回预滚，因此下一轮播放与上一轮的掌声不会重叠。播放阶段输入直接拒绝，玩家不会因为抢拍而误判失败。
42. **平台跳跃的轴向分离碰撞**：先按速度推水平位置，再逐个地形块把越界的那一侧夹回去；垂直方向同理，落下时夹到块顶并标记着地，上升时夹到块底。两个轴分开处理，角色贴墙跑时不会因为斜向判定被卡住，也不会在下落穿过平台时出现「贴边抖动」。起跳不直接改速度，而是先记 0.11 秒的跳跃缓冲，落地或土狼时间内再兑现，因此连点跳跃键不会丢输入；松开跳跃键时把上升速度减半，长按与短按自然形成高跳与小跳。踩怪判定要求「正在下落且脚底离怪头顶不超过 16 像素」，否则算侧面受伤，避免从旁边擦过去就误杀。
43. **水管的接口位与推进**：每个格子只存一个四方向位掩码，直管与弯管都恰好两位，旋转就是把每一位顺时针挪一格，所以「四次旋转回到原样」是位运算的自然结果。水流每次推进都先检查「当前格朝这个方向开口」与「下一格朝反方向开口」，两边都成立才进入下一格；进入后从下一格里扣掉入口位，剩下的那一位就是新的前进方向，因此弯管转向不需要额外的形状判断。入水口固定「左 + 下」，出水口固定「上 + 右」，水到达出水口即过关；时间、水流间隔与分数都由同一个 `Update` 推进，不存在定时器泄漏。
44. **密码破译的判定**：判定分两步，先数「位置与颜色都相同」的个数，把这些格子从两边的颜色计数里排除，再对每种颜色取「密码里剩余个数」与「猜测里剩余个数」的较小值求和，得到「颜色对但位置不对」的个数。这样重复颜色也不会被重复计数——密码四个红、猜测两个红时只会得到两个位置命中，不会多算错位命中。当前行用 -1 表示空位，填色找最左空位，提交时先检查有没有空位，未填满直接拒绝而不是判负，避免误触手滑。
45. **弹珠台的小步物理**：`Update` 把一帧切成最多 8 个 1/120 秒子步，每步先加重力再积分位置，随后处理左右墙、逐颗钉子、落槽与超时兜底。钉子碰撞按圆心距离推出、沿法线反射、再叠加一个与法线垂直的随机切向速度，所以同样的落点也会滚出不同结果；大钉子扰动更大、给 3 分。球速上限 560，防止连续碰撞后数值爆炸；球超过 7 秒还没落下就强制给一个向下的速度，避免卡在钉阵间来回弹。
46. **倒水排序的可解打乱**：常规倒水只会把同色倒到同色上，从完成态正向乱倒根本出不了混合瓶，所以打乱走的是「倒水的逆操作」——把某瓶顶部的一段液体挪到另一瓶顶部，允许落在不同颜色上；只接受「源瓶挪走后顶部仍是同色」或「源瓶被挪空」的挪法，保证正向倒回去时目标顶色与空间都成立，于是随机出来的每一局都能按逆序解开。撤销栈记录每次的源瓶、目标瓶与倒了几格，撤销就是把这几格原样搬回；过关判定只看每只非空瓶是否都装满四格同色。
47. **飞镖的角度与环带**：落点只存以靶心为原点的浮点坐标，判定先算半径决定环带（红心 / 外红心 / 三倍 / 双倍 / 单倍 / 脱靶），再用 `atan2(x, y)` 得到的角度换算分区——因为 `atan2` 的 0 度正好朝上、顺时针为正，所以「20 在上、顺时针递减」的排布只需要把角度加 9 度再除以 18 度取整，查表得到分区数字。力量摆动与落点抖动都在引擎里：`Update` 让力量在 0~1 之间往返，投镖时按「与 0.55 的距离」算出散布半径，因此测试可以直接固定力量比较甜点与最差力量的落点距离，不需要任何计时器或随机种子之外的外部状态。
48. **猜词的两遍判定**：第一遍只标绿并把这些位置在答案里占掉，第二遍再拿剩下的字母扫剩余位置标黄，这样「猜了五个相同字母、答案里只有两个」只会得到两个命中，不会把灰算成黄。键盘状态按「绿 > 黄 > 灰」合并，因此后面猜中的位置会覆盖之前的位置不对；输入、退格、提交都在引擎里，页面只做键位映射，测试可以直接用字符串驱动整局。
49. **反应测试的三个计时**：等待、计时、抢跑都由同一个 `Update(dt)` 推进——等待阶段只递减随机延迟，到点后清零并切到变绿，变绿后只累加反应时间；抢跑把状态改成「太早」，此时时间推进被忽略，玩家再点一次才重置延迟重新等待。因此「抢跑不推进轮次、不写成绩」「变绿的一瞬间计时从 0 开始」都是引擎里的硬约束，页面只负责按状态换色。
50. **二十一点的软硬 A**：点数先按 A=11 全部相加，再在超过 21 时逐个把 A 从 11 降到 1，直到不爆或没有 A 可降，因此同一副手牌只需要一次遍历加一次回退，不需要为「软/硬」维护两份状态。庄家补牌是停牌瞬间在引擎里同步跑完的循环（`while (DealerTotal < 17) 发牌`），因此结算只有一个时刻，页面不必等待动画；暗牌在结算前只暴露第一张，画面上的庄家点数也就自然只剩明牌。
51. **猜拳的回合历史**：规则只有九种组合，直接用模式匹配的元组写死「石头赢剪刀、剪刀赢布、布赢石头」，其余不是平局就是输，避免用数字比大小绕弯。每一回合都写进历史列表并同时更新比分、连胜与最佳连胜，因此渲染层只读一份历史就能画出手势与结果，测试也能逐条用同一个判定函数复核历史，保证显示与规则不会跑偏。
52. **打字测试的逐字母校验**：输入不缓存整行再比对，而是每敲一个字母就与当前单词的同位置字符比较——对了才追加，错了只计错误并断开连击，因此玩家不会因为按错一个键就必须整词重打。完成判定就是「输入长度等于单词长度」，同一时刻自动换词并清空输入；计时只由一个 `Remaining` 递减驱动，归零时才结算并写纪录，所以速度换算与最佳词数都不依赖页面上的任何计时器。
53. **猜数字的区间收窄**：每次猜测都同时更新 `Low` 与 `High`——猜小了下界抬到「猜测值 + 1」，猜大了上界压到「猜测值 - 1」，界面上的进度条与「还剩 a ~ b」都直接读这两个字段，因此提示与实际可行范围永远一致。猜中判定只看相等，随即写最佳次数；越界输入在提交前就被拒绝、不计次数，所以测试可以用二分策略在七步内稳定通关。

## 构建与发布

四十七个应用独立发布，产出各自的静态站点：

```powershell
dotnet publish src/NetGame.Desktop -c Release -o publish/desktop
dotnet publish src/NetGame.Snake   -c Release -o publish/snake
dotnet publish src/NetGame.Tetris  -c Release -o publish/tetris
dotnet publish src/NetGame.Game2048 -c Release -o publish/game2048
dotnet publish src/NetGame.Breakout -c Release -o publish/breakout
dotnet publish src/NetGame.Minesweeper -c Release -o publish/minesweeper
dotnet publish src/NetGame.Slicer  -c Release -o publish/slicer
dotnet publish src/NetGame.Bubble  -c Release -o publish/bubble
dotnet publish src/NetGame.Galaxian -c Release -o publish/galaxian
dotnet publish src/NetGame.Flappy  -c Release -o publish/flappy
dotnet publish src/NetGame.Tank    -c Release -o publish/tank
dotnet publish src/NetGame.Pong    -c Release -o publish/pong
dotnet publish src/NetGame.Sokoban -c Release -o publish/sokoban
dotnet publish src/NetGame.Pac     -c Release -o publish/pac
dotnet publish src/NetGame.Jumper  -c Release -o publish/jumper
dotnet publish src/NetGame.Puzzle  -c Release -o publish/puzzle
dotnet publish src/NetGame.Memory  -c Release -o publish/memory
dotnet publish src/NetGame.Match3  -c Release -o publish/match3
dotnet publish src/NetGame.Connect4 -c Release -o publish/connect4
dotnet publish src/NetGame.Whack   -c Release -o publish/whack
dotnet publish src/NetGame.Racer   -c Release -o publish/racer
dotnet publish src/NetGame.Link    -c Release -o publish/link
dotnet publish src/NetGame.Maze    -c Release -o publish/maze
dotnet publish src/NetGame.Reversi -c Release -o publish/reversi
dotnet publish src/NetGame.Gomoku  -c Release -o publish/gomoku
dotnet publish src/NetGame.Sudoku  -c Release -o publish/sudoku
dotnet publish src/NetGame.Peg     -c Release -o publish/peg
dotnet publish src/NetGame.Checkers -c Release -o publish/checkers
dotnet publish src/NetGame.Lights -c Release -o publish/lights
dotnet publish src/NetGame.Nonogram -c Release -o publish/nonogram
dotnet publish src/NetGame.Solitaire -c Release -o publish/solitaire
dotnet publish src/NetGame.Stack -c Release -o publish/stack
dotnet publish src/NetGame.Hanoi -c Release -o publish/hanoi
dotnet publish src/NetGame.TicTacToe -c Release -o publish/tictactoe
dotnet publish src/NetGame.Simon -c Release -o publish/simon
dotnet publish src/NetGame.Platformer -c Release -o publish/platformer
dotnet publish src/NetGame.Pipes -c Release -o publish/pipes
dotnet publish src/NetGame.Mastermind -c Release -o publish/mastermind
dotnet publish src/NetGame.Pachinko -c Release -o publish/pachinko
dotnet publish src/NetGame.WaterSort -c Release -o publish/watersort
dotnet publish src/NetGame.Darts -c Release -o publish/darts
dotnet publish src/NetGame.Wordle -c Release -o publish/wordle
dotnet publish src/NetGame.Reaction -c Release -o publish/reaction
dotnet publish src/NetGame.Blackjack -c Release -o publish/blackjack
dotnet publish src/NetGame.Rps -c Release -o publish/rps
dotnet publish src/NetGame.Typing -c Release -o publish/typing
dotnet publish src/NetGame.Guess -c Release -o publish/guess
```

每个 `publish/*/wwwroot` 都可以单独部署到任意静态托管；部署到不同域名时，记得同步修改 `Home.razor` 里的跳转地址与各游戏页的「← 桌面」链接。若需要更快的启动速度，可安装 `wasm-tools` workload 后加 `-p RunAOTCompilation=true`。

## 已验证内容

- **规则层**（临时校验工程，直接引用引擎源码）：贪吃蛇 27 + 方块坠落 37 + 数字合并 30 + 打砖块 31 + 扫雷 29 + 切水果 27 + 泡泡龙 29 + 小蜜蜂 27 + 像素鸟 23 + 坦克大战 27 + 乒乓 28 + 推箱子 75 + 吃豆人 34 + 跳跃者 28 + 华容道 36 + 记忆翻牌 40 + 三消 27 + 四子棋 34 + 打地鼠 32 + 赛车躲避 29 + 连连看 51 + 迷宫 42 + 黑白棋 40 + 五子棋 31 + 数独 38 + 孔明棋 46 + 跳棋 53 + 点灯 32 + 数织 37 + 纸牌接龙 59 + 堆叠塔 36 + 汉诺塔 42 + 井字棋 57 + 西蒙记忆 55 + 平台跳跃 119 + 水管 215 + 密码破译 65 + 弹珠台 64 + 倒水排序 3130 + 飞镖 432 + 猜词 1419 + 反应测试 197 + 二十一点 190 + 猜拳 363 + 打字测试 6675 + 猜数字 414 项断言全部通过。乒乓覆盖开球蓄力、挡板上限夹紧、指针瞄准靠拢、接球反弹与提速、球不出上下边界、失分归属、7 分制结束与胜负标记、暂停冻结、纪录只升不降、重开归零；推箱子用广度优先搜索逐关验证有解并比对最短步数，另覆盖撞墙、箱子顶墙、撤销回退、过关判定、关卡推进与纪录规则；吃豆人覆盖格子推进、撞墙停步、反向掉头、吃豆计分、能量豆触发追猎、幽灵追击与掉命复活、暂停冻结、吃光豆子过关、过关进下一关与最高分保护；跳跃者覆盖重力与最大下落速度、踩板弹起、左右移动与穿屏、镜头跟随、踏板持续生成与清理、脆踏板被踩碎、自动爬升得分、掉落判负与最高分保护；华容道用广度优先搜索求出 3×3 打乱局面的最短解并回放验证完成判定，另覆盖非相邻不可滑、方向语义、三档棋盘的可解性、纪录独立与重开；记忆翻牌覆盖翻牌配对、错配停留期内拒绝输入、自动盖回、计时只在游戏中累加、三档难度与纪录独立、重开归零；三消覆盖 25 副随机棋盘无初始三连且必有可用交换、无三连交换被拒绝且棋盘/步数/分数不变、非相邻与同格交换被拒绝、成功交换扣步、动画阶段拒绝输入、四连额外计分、重力补位形成连锁、结算后棋盘补满无残留三连、步数用尽结算并刷新最高分、死锁棋盘洗牌后可玩、最高分只升不降；四子棋覆盖重力落子、回合交替与越权拒绝、横/竖/两种斜线四连判定、满列拒绝、满盘无四连判平局、电脑补成自己的四连、电脑封堵玩家唯一胜点、三档难度都落在合法列、胜场/连胜/最高连胜计数；打地鼠覆盖开局清空、普通/金地鼠/炸弹三种敲击结果与分值、连击加成与封顶、敲空与炸弹断连击、炸弹不扣成负分、超时缩回、自动出洞、出洞间隔随时间变快、时间到结算并锁定输入、清空残余地鼠、越界忽略、最高分只升不降；赛车躲避覆盖开局车道、变道边界、车头平滑靠拢、距离与分数换算、障碍车生成与驶出清理、同车道撞车、异车道不误判、撞车后锁定变道与距离、纪录刷新、车速与出车间隔的时间曲线、非法车道拒绝；连连看覆盖开局铺满且成对、必有可消的一对、直连/一拐/两拐三种通路、中间被挡与四周封死时不可连、图案不同与同一张不可连、二次点选取消、不同图案改选、点空格忽略、消除清零与基础计分、连击加成与窗口超时清零、每对补时与 120 秒上限、计时递减与耗尽结算、清空全部的时间奖励、提示扣时且给出的必可连、死局提示与打乱、打乱扣时并保持成对与有解、重开归零、棋盘长度与时间夹紧；迷宫覆盖第 1~4 关全图连通与墙体对称、宝石不在起点/出口且数量随关卡、边界与墙前拒绝移动、移动插值到一半、到达后吸附格子、宝石自动拾取与加分、未集齐时踩出口只算撞门、集齐后回出口过关与奖励公式、过关锁输入、进入下一关尺寸与宝石同步提高、时间耗尽结算与纪录、重开归零、墙数组长度校验与各项上限；黑白棋覆盖开局摆位与四个合法点、八向夹吃的翻子数与夹不住时不翻、只判定不改棋盘、非法点与非法回合被拒、电脑同一回合内应对、终局胜负判定、净胜纪录只升不降、重开后棋子与轮次复位、连续只用第一个合法点也能走到终局；五子棋覆盖准备/对局/结束状态切换、玩家落子后电脑立即应对且落在附近、重复点与越界拒绝、横向五连判胜并生成胜利连线、成五结束并累加胜场与连胜、首次纪录标记、电脑补成自己的五连、电脑封堵活三、最佳连胜只升不降且重开保留、非玩家回合拒绝落子；数独覆盖准备状态与未开始不计时、三档开局挖空数量与谜面合法性、每副谜面唯一解、给定格不可修改、填错标红并累计错误、清除后取消标记、零散选中越界忽略、提示填在空格且不计错误并减少空格、进行中累计用时、全盘填对后完成、完成后冻结计时与拒绝输入、首次完成刷新纪录、最佳用时按难度独立且只取更快；孔明棋覆盖十字棋盘 33 格与 32 枚开局棋子、四角不可用、准备/对局/结束状态、点角落与非法落点被拒、选中改选、可落点与跨两格判定、目标有子不可跳、跳子后三格改写与步数记录、撤销还原三格、空历史不能撤销、只剩中心一子判定完美通关并写纪录、普通结算也写纪录但不算完美、结束可撤销继续、最少纪录只降不升、零分忽略、重开摆满棋盘；跳棋覆盖深色格判定与越界、初始双方各 12 子、准备状态点击无效、选中改选与浅色格拒绝、走子后电脑应招与回合计数、别处有吃子时只能走能吃子的子、跳吃移除被跳棋子、连吃保持选中并走完两子、升王与「升王即结束回合」、王能上下两向走子与吃子、电脑趁机吃子、40 回合无吃子判和、对手无路可走判玩家胜、最后一子被吃判电脑胜、纪录只升不降与重开复位、连续六回合对局稳定；点灯覆盖准备状态不亮灯与点击无效、开局必然有亮灯且步数归零、亮灯数与棋盘一致、角落三格 / 中心五格 / 上边缘四格的十字翻转、同格再点复原并通关、通关后锁定输入、按最优步数走完记为完美、多走一步不算完美、完美次数只升不降、全灭最优 0 步与单点十字最优 1 步、40 局随机开局都能按求解器给出的最少步数走通且全部计入完美、重开复位与越界点击忽略；数织覆盖准备状态拒绝涂格、三档棋盘边长与提示数量、12 局的行列提示都由谜底算出且没有空行空列、涂黑/清除/打叉的计数与重复设置被忽略、涂完一行后该行判定完成、按谜底涂完即通关并锁定输入、提示落在与答案不同的格子且一路提示可通关、计时只在游戏中累加且单帧增量封顶、首次完成写入最佳且更慢的一次不刷新、最佳用时按难度独立且只取更快、重开复位、不同种子出不同谜面。
- **纸牌接龙规则**：59 项断言覆盖 30 个种子的发牌不变量（七列共 28 张 + 牌堆 24 张、52 张不重复）、抽牌与空堆翻回的先后顺序、列间搬整段牌与源列自动翻牌、同色 / 跳点 / 空列非 K 被拒、收牌区从 A 起同花色递增、自动收牌只收合法牌且可撤销、撤销还原牌面与步数、52 张收齐判胜并分别结算时间与步数纪录、负时间忽略，以及 40 局随机操作后牌数不变量仍然成立。
- **堆叠塔规则**：36 项断言覆盖开局底座与移动方块位置、按时间匀速移动与两端夹紧反向、对齐落下判完美且宽度不变、错位裁切取交集、完全错开判负并锁输入、完美连击与闪光衰减、下一块从另一侧出发、速度随高度提升并封顶、纪录只在新高度时刷新、重开保留纪录，以及 30 局随机操作后每块都留在世界范围内。
- **汉诺塔规则**：42 项断言覆盖开局摆放与最优步数公式、拿起/取消/改点、大盘压小盘被拒且保留选中、撤销还原圆盘与步数、3~6 盘都能按 2ⁿ−1 步走通并判完美、每档纪录独立、时间与步数两条纪录分别判定、计时累计与负时间忽略、盘数上下夹紧，以及通关后拒绝继续操作。
- **井字棋规则**：57 项断言覆盖开局空盘与状态切换、越界/重复落子被拒、玩家落子后电脑立刻应手、玩家补成三连判胜并累加胜场与连胜、困难档电脑封堵玩家唯一胜点、电脑优先补成自己的三连、满盘无三连判平局且不中断连胜、输棋清零连胜、载入战绩与最佳连胜、两次连胜才刷新纪录，以及 300 局随机对局中困难档电脑一局未输。
- **西蒙记忆规则**：55 项断言覆盖未开局拒绝输入、开局序列长度与取值、预滚期间不亮灯、按节奏亮灯与进入输入阶段、按对唯一灯键过关并推进序列、连续过关后序列长度与最佳轮数、按错立即结束且不改变已过关数、重开保留最佳但清零过关数、越界按键被拒、闪光 0.3 秒内衰减、步进间隔随轮次缩短并封底、亮灯时长不超过单步间隔、同种子序列一致、最佳纪录夹取与负时间忽略。
- **平台跳跃规则**：119 项断言覆盖开局站稳、按住方向键移动与松键即停、满跳顶点高度、短按跳跃明显更矮、头顶撞平台被挡住、吃金币计分、从上方踩死小怪并弹起、侧面撞怪掉命且回到起点并进入无敌、掉坑掉命、碰到终点旗进入下一关、连过三关判胜并记录最佳用时、生命耗尽判负、暂停冻结和平移输入夹紧与用时累计，以及三关的终点落地、金币范围与小怪巡逻范围。
- **水管规则**：215 项断言覆盖网格每格恰好两个接口、入水口与出水口方向固定、旋转一次改变方向且四次回到原状、固定件与越界格拒绝旋转、未开局不能通水、通水后湿格不可旋转而干格仍可、水头从入水口出发、按设计通路走满 12 格抵达出水口过关并进入更快一关且记录最佳分、接口不匹配即漏水、计时递减与超时结束、非正时间不扣时、低分不覆盖最佳分、负分夹取，以及 40 个随机种子的网格合法与入水口下方保底「上」接口。
- **密码破译规则**：65 项断言覆盖密码四位与颜色范围、填色从最左空位开始、填满后拒绝放色、单格取回与整行清空、未填满提交被拒、完全命中即获胜并记录最佳次数、颜色对但位置错与位置和颜色混合两种判定、重复密码的命中不重复计数、十次机会用尽判负、低分不覆盖最佳、重开保留最佳并清空进度、同种子密码一致与颜色名称映射。
- **弹珠台规则**：64 项断言覆盖开局十球、瞄准阶段可发射、飞行阶段拒绝再次发射、发射器左右移动与边界夹紧、直接瞄准同样夹紧、一颗球在二十秒内落槽并扣球计分、连续十球后结束并记录最佳、低分不覆盖最佳、重开保留最佳并清空进度、非正时间不移动球、同种子同时间步轨迹一致，以及钉子与槽位的布局合法性。
- **构建**：`dotnet build net-game.slnx` 0 警告 0 错误，四十七个应用均产出 `bin/Debug/net11.0/wwwroot`，共享资源位于 `_content/NetGame.Shared/`。
- **青蛙过河 / 海战棋 / 游艇骰子 / 色彩泛滥验证**：四个引擎共 2823 项断言通过（含巢位间距、车辆碰撞、原木载运与循环边界、布阵越界/重叠与随机整局、13 类计分与上区奖励、泛洪连通块大小独立 BFS 复核及 25 步胜率统计）；四个游戏及桌面 69 图标经无头 Chrome 实测操作通过、控制台无报错，且均可 `dotnet publish` 独立发布。同时修复了 19 个项目 `index.html` 误引用 `blazor.web.js`（应为 `blazor.webassembly#[.{fingerprint}].js`）导致无法启动的问题，其中 15 个已提交旧游戏逐一浏览器冒烟通过。
- **浏览器实测**：桌面（5200）图标分别跳到 5201/5202/5203/5205/5206/5207/5208/5209/5210/5211/5212/5213/5214/5215/5216/5217/5218/5219/5220/5221/5222/5223/5224/5225/5226/5227/5228/5229/5230/5231/5232/5233/5234/5235/5236/5237/5238/5239/5240/5241/5242/5243/5244/5245/5246/5247，图标由 `GameCatalog` + `AppIcon` 渲染，46 个都正常；重构后再验证贪吃蛇、打砖块、切水果、坦克大战：顶部栏统计、开始浮层按钮、点击进入对局都正常，控制台无报错；游戏页「← 桌面」可返回；扫雷 9×9 棋盘、右键插旗、切中级；切水果挥砍计分；泡泡龙瞄准发射；小蜜蜂移动开火；像素鸟扇翅穿管；乒乓开球与挡板跟随；推箱子格子渲染与方向键移动；吃豆人迷宫渲染、方向键移动与吃豆计分；跳跃者踏板渲染、方向键移动、分数增长与掉落结束；华容道 4×4 方块渲染、点击滑动与步数统计；记忆翻牌牌面渲染、点击翻开与步数统计；三消 8×8 宝石渲染、点击相邻格交换后步数从 30 降到 27 且分数增长到 135；四子棋 7×6 棋盘渲染、按列落子后电脑自动应对（红蓝棋子各 4 枚）；打地鼠九宫格渲染、连点 30 次后分数 52 并被结算为刷新纪录；赛车躲避三车道渲染、开局计分与方向键变道后撞车结算；连连看 8×6 图案渲染、开始浮层、提示扣 3 秒与打乱扣 5 秒、按提示连线消掉一对后分数 10 且剩余 23 对；迷宫 9×7 迷宫渲染、开始浮层、方向键移动玩家并持续倒计时；黑白棋 8×8 棋盘与四颗起始棋子渲染、开始浮层、点击合法点后棋盘变为 6 颗（黑 2 白 4，电脑立即应对）；五子棋 15×15 棋盘与开始浮层渲染、点击开始后浮层消失、点击交叉点出现黑子且电脑立即回以白子；数独 9×9 盘面与预填数字渲染、点击开始后剩余从 81 变为 38、点击空格按 5 后该格标红且「剩余」变为 37、「错误」变为 1；孔明棋十字棋盘与 32 颗棋子渲染、中心为空、点击中心右侧棋子后该子高亮、点击中心空位后棋子跳到中心且「剩余棋」32→31、「步数」0→1；跳棋 8×8 深浅格与双方各 12 颗棋子渲染、开始浮层、点击青色棋子出现高亮落点与虚线指示、落子后棋子位移且电脑立即应对；点灯 5×5 灯阵渲染、「开始点灯」后亮起 13 盏且「本局最少」显示 8、点击一格后棋盘翻转且步数 0→1；数织 8×8 网格与行列提示数字渲染、开始后计时走动、点击一格后该格涂黑且「已涂」0→1；纸牌接龙 7 列牌与牌堆 24 张渲染、「发牌开始」后覆盖层消失并开始计时、点击牌堆后废牌堆出现正面牌且牌堆剩余 23 张、点击列上亮牌出现金色选中描边、再次点击取消选中；堆叠塔底座与移动方块渲染、「开始堆叠」后连续落下 3 块后高度从 0 变为 3 且塔身出现多层彩色方块；汉诺塔三根柱子与 3 个圆盘渲染、「开始移动」后点最左柱圆盘浮起高亮、再点最右柱后圆盘落下且步数 0→1；井字棋九宫格与霓虹 X/O 渲染、「开始对局」后浮层消失、按键 5 后 X 落在正中间且电脑 O 立刻占角、鼠标点左上格后 X 正确落在左上角且电脑 O 占中、切「简单」后棋盘清空；西蒙记忆四个灯键与中央视窗渲染、「开始游戏」后进入播放并依次点亮灯键、播放结束后点灯键可正确过关并让序列从 1 变成 2、按错后结算浮层出现；平台跳跃关卡与视差背景渲染、「开始跑酷」后浮层消失、按住右方向键角色向右移动并吃金币、空格跳跃能离地并落回、按 P 暂停后浮层出现；水管 8×6 网格与发光管件渲染、「开始接管」后浮层消失、按 Enter 旋转光标所在管件（连续两次方向不同）、按空格通水后左上角出现青色通水格且分数从 0 涨到 30、顶部剩余时间递减、按 R 重开后网格重置；密码破译密码行与十行历史渲染、「开始破译」后浮层消失、按键 1–4 填满当前行、按 Enter 提交后历史第一行出现四个色块与反馈点、按 Backspace 可清空、再按 R 后历史清空；弹珠台钉子阵、五个分值槽与发射器渲染、「开始投珠」后浮层消失、按空格发射后弹珠下落并撞钉（球数 10→9、分数增加）、按 R 后球数与分数重置；倒水排序六只瓶子与分层液体渲染、「开始倒水」后浮层消失、点瓶 1 再点空瓶后液体转移且步数 0→1、按 U 撤销后布局复原且步数回到 0、切「5 色」后瓶子从 6 只变为 7 只；飞镖靶面与力量条渲染、「开始投镖」后浮层消失、移动鼠标瞄准后按空格投镖（本轮 0→1、总分随命中增加、力量条持续摆动）、按 R 后总分与轮次重置；猜词六行五列格子与屏幕键盘渲染、「开始猜词」后浮层消失、按键 1–5 无效而字母可填入、按 Enter 提交后历史行出现灰黄绿反馈、按 Backspace 可删除、按 Esc 重开后棋盘清空；反应测试红色等待色块与五轮成绩条渲染、「开始测试」后进入红屏等待、约两三秒后变绿并可点击、点击后成绩写入第一条、按 Esc 重开后成绩清空；二十一点牌面与暗牌渲染、「开始发牌」后浮层消失、按 H 要牌后手牌与点数变化、按 S 停牌后暗牌翻开并结算胜负、按 R 重开后重新发两张牌；猜拳双方面板与比分点渲染、「开始猜拳」后浮层消失、按 1 出石头后电脑手势出现且历史新增一格、按 2/3 可出剪刀与布、比分点随胜利点亮；打字测试单词高亮与时间条渲染、「开始测试」后计时从 30 秒递减、敲对字母后已输入部分变青色、敲完整词后词数 0→1 并自动换词、按 Esc 重开后词数归零；猜数字大号输入框与区间条渲染、「开始猜数」后浮层消失、输入 50 按 Enter 后历史出现一格且提示大了或小了、区间条随之收窄、按 Esc 重开后次数归零，控制台均无报错。
- **迷你高尔夫 / 霓虹节拍 / 霓虹激光验证**：三款规则引擎的独立断言检查通过（高尔夫一杆进洞、拖动蓄力、撞墙反弹与停球；节拍四轨判定、完美/优秀/不错窗口、连击加分、漏拍与零分不刷新纪录；激光四关的镜子转向、光路命中、过关锁定与最少步数记录）。整体 `dotnet build net-game.slnx` 0 警告 0 错误；浏览器实测高尔夫拖拽进洞进入下一洞、节拍开始/按键/进度与结算、激光四关依次通关并写入最佳 10 步，桌面新增三枚图标与端口 5273/5274/5275 均正常，控制台无报错。
- **视频扑克 / 霓虹小行星 / 霓虹点格棋验证**：三款规则引擎的独立断言检查通过（扑克十种牌型与赔付、保留换牌不重复、筹码扣减与重开；小行星旋转/推进/环绕/冷却/击碎分裂/清波加分/无敌与掉命/暂停；点格棋单格与双格围成计分、电脑优先围格、整局 40 条边与 16 格完整结算、连胜记录）。整体构建 0 警告 0 错误；浏览器实测视频扑克保留与换牌结算及下一手、霓虹小行星旋转推进开火与暂停继续、点格棋玩家落线与电脑应手，桌面三枚新图标与端口 5276/5277/5278 均正常，控制台无报错。