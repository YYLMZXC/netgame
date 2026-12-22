# 霓虹贪吃蛇 · C# 11 + WebAssembly

一个完全用 **C# 11** 编写游戏规则、编译为 **WebAssembly** 在浏览器中运行的贪吃蛇游戏。逻辑跑在 .NET 运行时里，画面通过 Blazor JS 互操作绘制到 HTML Canvas 上。

`SnakeGame` 引擎不依赖任何浏览器 API，可以脱离 WASM 直接在普通 .NET 控制台或单元测试里跑。

## 功能

- 纯 C# 规则：移动、生长、撞墙与自撞判定、食物生成、计分
- 等级系统：每吃到 5 个食物升一级，越快越难（单步间隔 150ms 递减到 60ms）
- 最高分保存在浏览器 `localStorage`，刷新页面不丢失
- 四种操作方式：方向键、WASD、棋盘滑动、屏幕方向键
- 暂停 / 继续、切到后台自动暂停、一键重开
- 霓虹风格 Canvas 渲染：蛇身渐变发光、脉动食物、棋盘网格
- WebAudio 音效：吃到食物与死亡各一种

## 技术栈

| 关注点 | 方案 |
| --- | --- |
| 运行时 | .NET 11 / Blazor WebAssembly（`net11.0`） |
| 语言版本 | C# 11（csproj 中显式 `<LangVersion>11</LangVersion>` 锁定） |
| 渲染 | Canvas 2D + JS 互操作 |
| 帧循环 | `requestAnimationFrame` 驱动 C# `OnFrame` |
| 数据交换 | `System.Text.Json` 序列化的匿名对象，每帧一次往返 |

## 快速开始

```powershell
cd SnakeWasm
dotnet run
```

浏览器打开 <http://localhost:5032>。也可以自选端口：

```powershell
dotnet run --urls http://localhost:5199
```

要求 .NET 11 SDK。构建、运行 **不需要** 安装 `wasm-tools` workload（仅发布 AOT 版本时才需要）。

## 操作

| 输入 | 行为 |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | 改变方向 |
| `空格` / `P` / `Esc` | 暂停 / 继续 |
| `Enter` / `R` | 开始或重新开始 |
| 在棋盘上滑动 | 手机端转向 |
| 点击棋盘 | 开始 / 暂停 / 继续 |

## 目录结构

```
SnakeWasm/
├── Game/
│   ├── GamePrimitives.cs     # GameStatus / Direction / StepResult / Cell
│   └── SnakeGame.cs          # 规则引擎：移动、碰撞、食物、计分、加速、暂停
├── Pages/
│   ├── Play.razor            # 游戏页面：HUD、覆盖层、触摸方向键、互操作逻辑
│   └── Play.razor.css        # 页面样式（Blazor 作用域 CSS）
├── Layout/MainLayout.razor   # 空布局，页面自带全屏布局
├── wwwroot/
│   ├── js/snake.js           # Canvas 绘制、帧循环、输入采集、存档、音效
│   ├── css/app.css           # 全局主题与加载动画
│   └── index.html            # 宿主页面
└── SnakeWasm.csproj
```

## 架构要点

1. **规则与渲染彻底分离**：`SnakeGame` 只暴露 `Start` / `Step` / `QueueDirection` / `TogglePause` 等方法与只读状态，不引用 JS、DOM 或 Blazor。
2. **单次互操作往返**：JS 每帧调用 `OnFrame(timestamp)`，C# 推进逻辑后 **返回** 本帧渲染数据（蛇身扁平坐标数组、食物、方向、状态、时间戳），JS 拿到结果直接绘制，避免 C# 每帧多次调用绘制指令。
3. **固定步长累加器**：以 `TickIntervalMs` 为步长累加真实时间，单帧最多补偿 250ms，掉帧或切回页面时不会瞬移穿过食物。
4. **转向指令队列**：最多缓存 2 个转向，拒绝反向与重复指令，快速连按不会丢输入。
5. **UI 刷新节流**：只有分数、最高分、等级、长度、状态变化时才 `StateHasChanged`，其余帧只画 Canvas。
6. **生命周期管理**：`DotNetObjectReference`、`ResizeObserver`、键盘/指针监听在 `DisposeAsync` 与 JS `dispose()` 中成对释放；页面隐藏时发送 `auto-pause`。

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

- **规则层**：27 项断言全部通过，覆盖初始状态、单步移动、反向指令拒绝、撞墙判负、吃食加分加长、速度随分数提升、暂停/恢复、食物永远不落在蛇身上、重开后分数归零且最高分保留。
- **浏览器实测**：页面加载、点击开始、蛇自动移动、吃食物后计分（60 分 / Lv.2 / 长度 9）、方向键即时转向均正常。
- `dotnet build` 0 警告 0 错误。