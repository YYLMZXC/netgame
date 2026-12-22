# 霓虹游戏桌面 · C# 11 + WebAssembly

一个仿手机桌面的小游戏合集：打开页面先在桌面上选图标，点进去玩游戏，左上角「← 桌面」再回来选下一款。

所有游戏规则都用 **C# 11** 编写，编译成 **WebAssembly** 在浏览器里跑；画面由 Blazor JS 互操作绘制到 Canvas 上。两个引擎都不引用任何浏览器 API，可以脱离 WASM 直接在普通 .NET 里运行与测试。

## 游戏

| 游戏 | 路由 | 玩法要点 |
| --- | --- | --- |
| 霓虹贪吃蛇 | `/snake` | 24×20 棋盘，吃果实生长、撞墙与自撞判负，每 5 个果实升一级并加速（150ms → 60ms） |
| 方块坠落 | `/tetris` | 10×20 标准棋盘，7 种方块 + 7-bag 随机、旋转踢墙、NEXT 预览、落点幽灵，消行计分（100/300/500/800 × 等级），每 10 行升级加速（800ms → 70ms） |

桌面首页还有一些细节：状态栏、每分钟自动更新的时钟、图标悬停抬升、以及一块「更多游戏」占位图标。

## 技术栈

| 关注点 | 方案 |
| --- | --- |
| 运行时 | .NET 11 / Blazor WebAssembly（`net11.0`） |
| 语言版本 | C# 11（csproj 中显式 `<LangVersion>11</LangVersion>` 锁定） |
| 渲染 | Canvas 2D + JS 互操作 |
| 帧循环 | `requestAnimationFrame` 驱动 C# `OnFrame` |
| 路由 | Blazor Router：桌面 `/`、游戏 `/snake`、`/tetris` |
| 数据交换 | `System.Text.Json` 序列化的匿名对象，每帧一次往返 |
| 存档 | `localStorage`（两个游戏各自保存最高分） |

## 快速开始

```powershell
cd SnakeWasm
dotnet run
```

浏览器打开 <http://localhost:5032>。也可以自选端口：

```powershell
dotnet run --urls http://localhost:5199
```

在仓库根目录也可以用解决方案文件构建（`.slnx` 是 .NET 11 默认的 XML 解决方案格式）：

```powershell
dotnet build net-game.slnx
```

要求 .NET 11 SDK。构建、运行 **不需要** 安装 `wasm-tools` workload（仅发布 AOT 版本时才需要）。

`.run/` 下的两个配置（JetBrains 系 IDE 会直接列在运行配置下拉框里）分别对应「运行游戏」与「编译」两条命令，无需在 IDE 里另外配置。

## 操作

### 贪吃蛇

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 改变方向 |
| `空格` / `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 棋盘上滑动 | 手机端转向 |
| 点击棋盘 | 开始 / 暂停 / 继续 |

### 方块坠落

| 输入 | 行为 |
| --- | --- |
| `← →` / `A D` | 左右移动 |
| `↑` / `W` / `X` | 顺时针旋转 |
| `Z` | 逆时针旋转 |
| `↓` / `S` | 软降（每格 +1 分） |
| `空格` | 硬降（每格 +2 分） |
| `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 棋盘上滑动 | 左右移动 / 向下软降 / 向上硬降 |
| 点击棋盘 | 顺时针旋转 |

手机上两款游戏都提供屏幕按钮（贪吃蛇是方向盘，方块坠落是两排功能键）。

## 目录结构

```
net-game.slnx                 # 解决方案（XML 格式）
.run/
├── SnakeWasm-Run.run.xml     # 运行配置：dotnet run --project SnakeWasm
└── SnakeWasm-Build.run.xml   # 编译配置：dotnet build net-game.slnx
SnakeWasm/
├── Game/                     # 纯 C# 规则引擎，零浏览器依赖
│   ├── GamePrimitives.cs     # GameStatus / Direction / StepResult / Cell
│   ├── SnakeGame.cs          # 贪吃蛇：移动、碰撞、食物、计分、加速
│   ├── TetrisTypes.cs        # TetrominoType / TetrisAction
│   └── TetrisGame.cs         # 俄罗斯方块：旋转踢墙、7-bag、消行、升级
├── Pages/
│   ├── Home.razor(.css)      # 桌面首页：状态栏、时钟、图标网格
│   ├── Snake.razor(.css)     # 贪吃蛇页（/snake）
│   └── Tetris.razor(.css)    # 方块坠落页（/tetris）
├── Layout/MainLayout.razor   # 空布局，页面自带全屏布局
├── wwwroot/
│   ├── js/snake.js           # 贪吃蛇的绘制、帧循环、输入、存档、音效
│   ├── js/tetris.js          # 方块坠落的绘制、帧循环、输入、存档、音效
│   ├── css/app.css           # 全局主题 + 游戏页通用外壳
│   └── index.html            # 宿主页面
└── SnakeWasm.csproj
```

## 架构要点

1. **规则与渲染彻底分离**：`SnakeGame` / `TetrisGame` 只暴露状态与命令（`Start`、`Step`、`MoveLeft`、`Rotate`、`TogglePause` 等），不引用 JS、DOM 或 Blazor。
2. **单次互操作往返**：JS 每帧调用 `OnFrame(timestamp)`，C# 推进逻辑后 **返回** 本帧渲染数据（扁平坐标数组、颜色编号、状态、时间戳），JS 拿到结果直接绘制，避免每帧多次跨语言调用。方块坠落还复用同一帧数据绘制 NEXT 预览。
3. **固定步长累加器**：以 `TickIntervalMs` 为步长累加真实时间，单帧最多补偿 250ms，掉帧或切回页面时不会瞬移。
4. **输入与 UI 节流**：键盘/触摸在 JS 侧采集后转成命令字符串交给 C#；HUD 只在分数、最高分、等级、状态等变化时 `StateHasChanged`，其余帧只画 Canvas。
5. **方块坠落的两处细节**：7-bag 随机器保证每 7 个方块内出齐 7 种；旋转失败时依次尝试左右 ±2 与上移一格踢墙，贴底旋转不卡死。
6. **生命周期管理**：`DotNetObjectReference`、`ResizeObserver`、键盘/指针监听在 `DisposeAsync` 与 JS `dispose()` 中成对释放；离开页面时循环停止、监听解绑，页面隐藏时发送 `auto-pause`。

## 构建与发布

```powershell
dotnet build SnakeWasm
dotnet publish SnakeWasm -c Release -o publish
```

`publish/wwwroot` 是纯静态站点，可直接部署到任意静态托管。若需要更快的启动与执行速度，可安装 `wasm-tools` workload 后启用 AOT：

```powershell
dotnet workload install wasm-tools
dotnet publish SnakeWasm -c Release -p RunAOTCompilation=true -o publish-aot
```

## 已验证内容

- **规则层**（临时校验工程，直接引用 `Game/*.cs`）：贪吃蛇 27 项断言 + 方块坠落 37 项断言全部通过。方块坠落部分额外用反射构造满行，验证了单行/双行消除、上方方块下移、未满行不消除。
- **浏览器实测**：桌面首页时钟与图标正常；点图标进入 `/snake`，开始后蛇移动、吃果实计分、方向键转向正常；`/tetris` 中 NEXT 预览、硬降堆叠（54 分）、`←` 横向移动正常；棋盘、计分板、底部按键宽度对齐。
- `dotnet build net-game.slnx` 0 警告 0 错误。