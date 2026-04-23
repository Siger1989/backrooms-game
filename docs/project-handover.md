# 后室 Level 0 项目交接文档

## 项目概览

- **项目名称**: 后室 (The Backrooms) Level 0
- **引擎**: Three.js (浏览器端 3D)
- **部署**: GitHub Pages
- **仓库**: https://github.com/Siger1989/backrooms-game
- **在线地址**: https://siger1989.github.io/backrooms-game/

---

## 核心机制

### 视角系统
- **类型**: 等距视角 (Isometric)
- **投影**: OrthographicCamera 正交投影
- **相机偏移**: `new THREE.Vector3(20, 20, 20)`
- **相机尺寸**: 10 (viewSize)

### 理智值系统 (取代血量)
- 范围: 0-100
- 衰减: 随时间自然下降
- 恢复: 在安全区域或特定道具处恢复
- 阈值效果:
  - < 70: 开始出现幻觉
  - < 50: 视野扭曲
  - < 30: 实体出现频率增加
  - 0: 昏厥，重生

### 实体系统 (3种)
1. **回声 (Echo)** - 1分钟后出现
2. **注视者 (Watcher)** - 2分钟后出现
3. **巡逻者 (Patroller)** - 3分钟后出现

---

## 技术架构

### 文件结构
```
backrooms/
├── index.html              # 主入口
├── js/
│   ├── main.js            # 游戏主类，系统协调
│   ├── level-generator.js # 关卡生成器
│   ├── player-controller.js # 玩家控制
│   ├── sanity-system.js   # 理智值系统
│   ├── entity-system.js   # 实体AI
│   ├── atmosphere-system.js # 氛围效果
│   ├── interaction-system.js # 交互系统
│   ├── narrative-system.js # 叙事系统
│   ├── hud.js            # UI界面
│   └── mobile-controls.js # 移动端控制
└── docs/
    ├── level0-design.md    # 关卡设计文档
    ├── gameplay-design.md  # 玩法设计文档
    ├── narrative-design.md # 叙事设计文档
    └── project-handover.md # 本文件
```

### 关键类关系
```
Game (main.js)
├── LevelGenerator    # 生成迷宫、放置锚点
├── PlayerController  # 移动、奔跑、手电筒
├── SanitySystem      # 理智值管理
├── EntitySystem      # 实体生成与AI
├── AtmosphereSystem  # 灯光、音效、雾效
├── InteractionSystem # 门、道具交互
├── NarrativeSystem   # 叙事节拍、笔记本
├── HUD              # UI显示
└── MobileControls   # 虚拟摇杆
```

---

## 关卡生成

### 网格规格
- **Tile 尺寸**: 4.6m × 4.6m
- **网格大小**: 32×32
- **墙高**: 2.8m

### 生成算法
1. **递归回溯迷宫** (步长2，确保走廊+墙交替)
2. **手工锚点** (30%区域预定义)
3. **环路打通** (8%墙壁移除，确保连通)
4. **起点**: 偶数坐标 (16, 16)

### Tile 类型
```javascript
TILE = {
    CORRIDOR: 0,    // 主走廊
    NARROW: 1,      // 窄走廊
    ROOM: 2,        // 标准房间
    HALL: 3,        // 大厅
    CLOSET: 4,      // 维修间
    WALL: 5,        // 墙块
    DEAD_END: 6,    // 死胡同
    INFINITE: 7,    // 无限走廊段
    HIDDEN: 8,      // 隐藏区域
    SPAWN: 9        // 入口
}
```

---

## 颜色规范

| 元素 | 颜色值 | 说明 |
|------|--------|------|
| 墙纸 | `#C4A747` | 标志性黄色 |
| 墙纸(暗) | `#9E8332` | 污渍/老化 |
| 地毯 | `#6B5D4A` | 潮湿棕色 |
| 地毯污渍 | `#4A3F32` | 深色斑块 |
| 天花板 | `#E8E0D0` | 白色吊顶 |
| 荧光灯(开) | `#FFF8E1` | 暖白光 |
| 荧光灯(关) | `#D0D0D0` | 灰色 |
| 门框 | `#5C4033` | 深木色 |

---

## 输入控制

### 键盘
| 按键 | 功能 |
|------|------|
| WASD | 移动 |
| Shift | 奔跑 |
| C | 蹲下 |
| E | 交互 |
| F | 手电筒开关 |
| Tab | 打开/关闭笔记本 |
| Space | 跳跃 |

### 移动端
- 左下角虚拟摇杆
- 右下角动作按钮 (跑/互动/灯)

---

## 已知问题与修复记录

### 2026-04-23: 黑屏修复
**问题**: 游戏启动后黑屏，只有开始界面

**根因**: 
- 所有游戏系统在构造函数中被设为 `null`
- `startGame()` 需点击才开始初始化
- `animate()` 在构造函数中启动，访问 `null` 对象

**修复**:
1. 在构造函数中立即初始化所有系统
2. 添加缺失的 `cameraOffset` 定义

**提交**: `7f5bf9a`

---

## Git 工作流

### 提交规范
```
feat: 新功能
fix: 修复bug
refactor: 重构
style: 样式调整
docs: 文档
chore: 杂项
```

### 推送命令 (Windows + 代理)
```powershell
$env:HTTPS_PROXY="http://127.0.0.1:7897"
git add .
git commit -m "type: 描述"
git push origin main
```

### GitHub Pages
- 推送后 1-2 分钟自动部署
- 缓存刷新: URL 加 `?v=日期` 或无痕窗口

---

## 调试技巧

### 本地测试
```bash
cd backrooms
python -m http.server 8080
# 访问 http://localhost:8080
```

### 浏览器控制台
- 按 F12 打开开发者工具
- Console 查看日志
- Network 检查资源加载

### 常见问题排查
1. **黑屏**: 检查 console 报错，确认所有模块正确导入
2. **实体不生成**: 检查 `entitySystem.gameTime` 计数
3. **相机不跟随**: 确认 `playerController.playerMesh` 已创建

---

## 后续开发计划

### 已完成
- [x] 基础等距视角系统
- [x] 迷宫生成算法
- [x] 玩家移动与控制
- [x] 理智值系统框架
- [x] 实体系统框架
- [x] 基础氛围效果

### 待完成
- [ ] 完整音效系统
- [ ] 更多叙事事件
- [ ] Level 1 过渡
- [ ] 存档系统
- [ ] 性能优化 (LOD、遮挡剔除)

---

## 参考文档

- `level0-design.md` - 关卡详细设计
- `gameplay-design.md` - 玩法机制设计
- `narrative-design.md` - 叙事与剧情设计

---

*文档更新: 2026-04-23*
