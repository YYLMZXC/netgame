# 霓虹游戏桌面 · C# 11 + WebAssembly

五个**互相独立**的 Blazor WebAssembly 应用：一个仿手机桌面的启动器，加上四款各自可单独运行、单独部署的游戏。

| 项目 | 开发端口 | 作用 |
| --- | --- | --- |
| `src/NetGame.Desktop` | 5200 | 桌面启动器：状态栏、时钟、游戏图标，点击跳到对应游戏地址 |
| `src/NetGame.Snake` | 5201 | 霓虹贪吃蛇（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Tetris` | 5202 | 方块坠落（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Game2048` | 5203 | 数字合并（自带规则引擎、渲染脚本、样式） |
| `src/NetGame.Breakout` | 5205 | 霓虹打砖块（自带规则引擎、渲染脚本、样式） |

所有游戏规则都用 **C# 11** 编写并编译成 WebAssembly 在浏览器里跑，画面通过 Blazor JS 互操作绘制到 Canvas。四个引擎都不引用任何浏览器 API，可以脱离 WASM 在普通 .NET 里运行与测试。

## 解耦说明

- **互不引用**：五个项目各自拥有 `csproj`、`Program.cs`、`index.html`、`wwwroot`，解决方案里的五个条目互相之间没有任何 ProjectReference。
- **规则内聚**：每个游戏的引擎放在自己的 `Game/` 目录里，零浏览器依赖；删掉任意一个游戏项目不影响其余项目。
- **桌面只做导航**：图标清单写在 `Home.razor` 的图标网格里（名称、标签、图标、跳转地址），换端口或换部署域名只改这一处。
- **不共享代码**：主题 CSS、渲染脚本、页面组件都各自一份。这是刻意选择——用少量重复换取真正可以单独发布的项目。

## 快速开始

五个终端分别启动（也可用 `.run/` 里的五个运行配置，JetBrains 系 IDE 会直接列出来）：

```powershell
dotnet run --project src/NetGame.Desktop   # http://localhost:5200
dotnet run --project src/NetGame.Snake     # http://localhost:5201
dotnet run --project src/NetGame.Tetris    # http://localhost:5202
dotnet run --project src/NetGame.Game2048  # http://localhost:5203
dotnet run --project src/NetGame.Breakout  # http://localhost:5205
```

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

四款游戏都有屏幕按钮，手机可直接玩；最高分各自保存在浏览器 `localStorage`。

## 目录结构

```
net-game.slnx                     # 五个项目组成的解决方案
.run/
├── Desktop-Run.run.xml           # 运行桌面
├── Snake-Run.run.xml             # 运行贪吃蛇
├── Tetris-Run.run.xml            # 运行方块坠落
├── Game2048-Run.run.xml          # 运行数字合并
├── Breakout-Run.run.xml          # 运行打砖块
└── SnakeWasm-Build.run.xml       # 编译整个解决方案
src/
├── NetGame.Desktop/              # 桌面启动器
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
└── NetGame.Breakout/             # 打砖块应用
    ├── Game/                     # 纯 C# 规则引擎
    │   ├── BreakoutTypes.cs      # GameStatus / PlayerInput / GameEvent / Particle
    │   └── BreakoutGame.cs       # 挡板、球反弹、砖块布局、关卡推进
    ├── Pages/BreakoutPage.razor(.css)  # 页面、HUD、覆盖层、触摸按钮
    └── wwwroot/js/breakout.js    # 绘制、帧循环、输入、存档、音效
```

## 架构要点

1. **规则与渲染分离**：`SnakeGame` / `TetrisGame` / `Game2048` / `BreakoutGame` 只暴露状态与命令（`Start`、`Step`、`MoveLeft`、`Rotate`、`Move`、`Launch`、`TogglePause` 等），不引用 JS、DOM 或 Blazor。
2. **单次互操作往返**：动作类游戏每帧给 JS 一份渲染数据，JS 调用 `OnFrame(timestamp)` 后直接用返回值绘制，避免每帧多次跨语言调用；方块坠落还复用同一帧数据画 NEXT 预览。数字合并没有计时循环，只在开局与每次滑动时往返一次。
3. **固定步长累加器**：贪吃蛇、方块坠落、打砖块以固定步长累加真实时间，单帧最多补偿 100~250ms，掉帧或切回页面时不会瞬移。
4. **输入与 UI 节流**：键盘/触摸在 JS 侧采集后转成命令字符串或按键位掩码交给 C#；HUD 只在分数、最高分、等级/生命、状态变化时 `StateHasChanged`，其余帧只画 Canvas。
5. **方块坠落的两处细节**：7-bag 保证每 7 个方块内出齐 7 种；旋转失败时依次尝试左右 ±1/±2 与上移一格踢墙，贴底旋转不卡死。
6. **数字合并的合并顺序**：每条线先压缩空格，再从左（或对应边缘）向右两两合并，每格每次滑动只会合并一次，因此 `2 2 2 2` 得到 `4 4` 而不是 `8`。
7. **打砖块不穿模**：球按速度拆成不超过 4px 的小步推进，砖块碰撞取最小穿透轴反弹；挡板命中点决定反弹角度，球速随关卡与接球次数递增并设上限。
8. **生命周期管理**：`DotNetObjectReference`、`ResizeObserver`、键盘/指针监听在 `DisposeAsync` 与 JS `dispose()` 中成对释放；页面隐藏时自动暂停。
9. **单页应用不带路由**：每个应用只有一个组件，`App.razor` 直接渲染页面组件，宿主 `index.html` 开启 SPA fallback 保证根路径可用。

## 构建与发布

五个应用独立发布，产出各自的静态站点：

```powershell
dotnet publish src/NetGame.Desktop -c Release -o publish/desktop
dotnet publish src/NetGame.Snake   -c Release -o publish/snake
dotnet publish src/NetGame.Tetris  -c Release -o publish/tetris
dotnet publish src/NetGame.Game2048 -c Release -o publish/game2048
dotnet publish src/NetGame.Breakout -c Release -o publish/breakout
```

每个 `publish/*/wwwroot` 都可以单独部署到任意静态托管；部署到不同域名时，记得同步修改 `Home.razor` 里的跳转地址与各游戏页的「← 桌面」链接。若需要更快的启动速度，可安装 `wasm-tools` workload 后加 `-p RunAOTCompilation=true`。

## 已验证内容

- **规则层**（临时校验工程，直接引用引擎源码）：贪吃蛇 27 项断言 + 方块坠落 37 项断言 + 数字合并 30 项断言 + 打砖块 31 项断言全部通过。打砖块覆盖挡板边界与键盘移动、发射与重复发射、砖块击碎计分、硬砖两击、铁砖不可破坏、挡板反弹角度、掉球扣命、三条命结束、清关进下一关与第五关通关、最高分保护等。
- **构建**：`dotnet build net-game.slnx` 0 警告 0 错误，五个应用均产出 `bin/Debug/net11.0/wwwroot`。
- **浏览器实测**：桌面（5200）图标分别跳到 5201/5202/5203/5205，游戏页「← 桌面」可返回；贪吃蛇开始后移动、吃果实计分，方块坠落 NEXT 预览、硬降堆叠与旋转正常；数字合并开局浮层、开始后 4×4 棋盘渲染、方向键滑动使步数与得分增长；打砖块开局浮层、砖墙与挡板渲染、空格发球、鼠标拖动挡板跟随、击中砖块加分，控制台均无报错。