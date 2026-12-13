# 可游历小说 · 可复用架构

> 三部作品共用一套约 700 行的引擎（`engine/`），以及一条离线制作管线（`tools/`）。本文说明各层如何解耦，以及如何用它做下一部作品。

## 1. 总览

| 层 | 文件 | 职责 |
|---|---|---|
| **作品层** `works/<name>/` | `content.js` | 全部文字：id → [说话人, 中文, 英文] |
| | `logic.js` | 世界规则：初始状态、动作、结局、编年规则 |
| | `scenes.js` | 画面：Canvas 剪影 / Three.js / DOM |
| | `main.js` | 导演：模式、转场、输入、演出 |
| **引擎层** `engine/`（作品只依赖这些接口） | `state.js` | World（事实日志 + 状态快照 + 存档）· Executor（动作 = 前置条件 + 结果） |
| | `intent.js` | LocalIntentParser（中英词典解析）· RemoteIntentProvider（AI，可缺席） |
| | `chronicle.js` | ChronicleComposer（事实 → 预写片段 → 章节）· verifyAgainstFacts |
| | `voice.js` | VoiceService（预烘焙 → 远程 TTS → 浏览器朗读 → 静默计时）· 字幕揭示 |
| | `audio.js` | AudioDirector：环境声 / 生成式配乐 / 音效 / 人声闪避，全部程序合成 |
| **服务层**（可选）`server/server.mjs` | | `/api/intent` `/api/chronicle` `/api/tts` `/api/health`；Claude / Qwen / mock；**密钥只在这里** |
| **制作管线**（离线）`tools/` | | `extract_lines.mjs` → `bake_tts.py`（Kokoro → mp3 + manifest）· `en_lexicon_extra.py` · `subset_fonts.py` · `render_docs.py` |

**原则：基础体验不依赖任何在线服务。** 没有服务器时，三部作品全部可玩、全程有高品质配音，结局与个人章节也照常生成。AI 与实时 TTS 是增强层。

## 2. 世界状态与「AI 不能改写事实」

`engine/state.js`

- `World.log` 是只追加的**事实日志**（`{type, t, at, ...}`），例如 `{type:'remember', npc:'lin', t:1432}`。
- `World.s` 是由动作推进的**状态快照**：时间、地点、物品、人物（信任、认知 `knows`、是否想起 `rem`、位置）、旗标、承诺。
- `Executor.define(verb, {can, run})`：所有改变只能经由已注册的动作发生。`run` 返回一段**演出序列** `seq`（说一句、走到某处、获得物品、特效、选择、结局……）和时间花费 `cost`。
- 存档 = `{s, log}` 的 JSON；分享 = 精简后的 `log` 经 base64url 编码放进链接 `#c=`，接收方本地重新组合同一章。

AI 的位置被严格限定：

| 能做 | 不能做 |
|---|---|
| 把自由输入翻译成 **一个** 已知动作（动词与实体都必须在白名单里） | 发明新动作、新物品、新人物 |
| 以人物口吻说一两句话（仅限 talk/unknown，且只给出人物此刻「知道」的状态） | 宣布动作的结果——成败由规则引擎判定 |
| 根据事实日志重写章节的文风 | 增加事实；`verifyAgainstFacts` 发现提到未经历的实体即整段拒收 |

服务器和浏览器**各校验一次**白名单（`server.mjs` 的 `intent()` 与 `RemoteIntentProvider.parse()`）。

## 3. 自由输入（没有 AI 时也成立）

`LocalIntentParser` 是一个中英双语的「动词 + 实体」词典解析器，带优先级、强制模式（如「请 X 去找 Y」→ help）、代词消解（他/她/你 → 在场或正在交谈的人）、在场/不在场判断（不在场的人名变成话题 topic）。在雾港里，它能处理：

- 「我想说服老周今晚别敲钟」→ `persuade zhou`
- 「请林婆去找老周」→ `help lin`
- 「你认识沈知微吗」（面对阿澈）→ `ask che, topic=wei`
- 「I don't believe you」→ `doubt <当前对象>`
- 「我要留下来」→ `stay`（灯室里才有效，并需二次确认）

解析不了的输入不会报错，而是转为 `unknown`，由人物以符合当前认知的话回应，并在「念头」里给出提示。

## 4. 从游戏回到小说：ChronicleComposer

`engine/chronicle.js` + 各作品 `logic.js` 里的 `makeComposer()`

1. 作者为每类事实预写**片段**（`C.c_*`），每段都有中英文与预烘焙配音。
2. 规则 `{when(ev, ctx) | whenState(s, log), frag, para, once}` 扫描事实日志，按真实发生顺序挑选片段；`interludes` 在时间跨过整点时插入「过了午夜，雾更重了」这样的呼吸。
3. 结局段落由 `endingSequence()` 根据状态决定（谁想起了、钟是否响、灯是否亮）。
4. 输出 = 段落 × 片段 id → 渲染为书页；「聆听这一章」按 id 播放预烘焙音频，并按 `SCENE_FOR` 把画面切回对应场景（**小说的再演出**）。

因为每一句都是预写的，生成的章节**不会捏造事实**，又有成品级配音。实测一条完整路线能拼出 28–29 段、约 1,500 字的连贯章节；同一夜晚的四种结局、加上「谁想起了」「是偷还是被给予」「先去哪里」等变量，组合出明显不同的文本。可选的 AI 改写在此之上增加文风变化，但必须通过事实校验。

同一机制以更小的形式出现在另两部作品里：《死信处理局》的「值班记录」（含玩家亲手写的回信原文），《瓶中岛》里「内尔的日记」（猫找了几次、信是否赶上中午、学会了哪些词）。

## 5. 声音

`engine/voice.js` · `engine/audio.js`

**VoiceService 的回退链**（每一级都报告 0..1 进度，字幕逐字/逐词与之同步）：

1. 预烘焙语音：**最终品质**。逐句 mp3 被打成约 400 KB 的语音包（`assets/audio/<work>/<lang>-NN.mp3`），`manifest.json` 记录每句所在的包、偏移和长度；播放时用 Range 请求只取那一句，主机不支持 Range 时整包取回、缓存、切片。按台词顺序打包，所以同一场景的句子大多在同一个包里
2. 远程 `/api/tts`：用于 AI 生成的动态台词（DashScope qwen-tts；未在本环境实测）
3. 浏览器 `speechSynthesis`：**临时品质**，仅作兜底
4. 静默计时揭示：永远可用（微信内置浏览器里的语音事件不可靠时自动降级到这里）

**AudioDirector** 一张 WebAudio 图：人声总线（立体声定位 + 少量混响）、音乐总线（毛毡钢琴式的生成式配乐，按场景切换调式与密度）、环境总线（海、风、雨、火、钟、室内底噪，全部由噪声与滤波实时合成，**零音频文件**）、音效总线（脚步分地面材质、门、纸、钟、猫……）。人声出现时自动压低音乐与环境（ducking）；进入室内时环境声经低通滤波变闷；《瓶中岛》全程低通，因为「声音在玻璃瓶里」。

**探索中的旁白不会停止**：进入地点触发旁白、物件有自己的故事、整点有时间旁白；人物说话时旁白让位。

## 6. 画面

三种不同的实现，各自服务于自己的故事：

| 作品 | 技术 | 为什么 |
|---|---|---|
| 雾港来信 | Canvas 2D 程序化剪影：多层视差、雾精灵、灯光 `lighter` 叠加、湿地反光、灯塔光束、夜→黎明调色板插值；一抹红只留给被遗忘的人 | 「被遗忘」是关于看不清的故事；剪影 + 雾比粗糙 3D 更统一、更电影、更轻（首屏无图片资源） |
| 死信处理局 | DOM + CSS 3D：信封翻面、信纸展开、透光水印、SVG 地图路线动画、橡皮章 | 物件剧场：网页本身就是那张桌子，「可游历」的是物件而不是空间 |
| 瓶中岛 | Three.js（按需打包的 148 KB gz）：玻璃菲涅尔着色器、瓶内天空、阴影、灯塔光束射出瓶外 | 「把世界拿在手里转动」只有 3D 能做；风格化低多边形 + 柔光避免塑料感 |

## 7. 中文与英文

- **一份内容表，两种语言**：每一句都是 `[说话人, 中文, 英文]`；UI 字符串同样成对。切换语言不需要第二套逻辑。
- **两种语言都完整配音**：中文用 Kokoro v1.1-zh（103 个音色），英文用 Kokoro v1.0（54 个音色）；每个角色在两种语言里各有一条声线（`tools/extract_lines.mjs` 的 CAST）。
- **意图解析双语**：词典同时收录中英别名；英文输入在中文界面下也能被理解。
- **字幕节奏**：中文逐字揭示，英文逐词揭示；排版分别设置行高与字距。
- **语言学习**：《瓶中岛》以英文为第一语言，字幕中的关键词可点按（音标 + 释义 + 慢速发音），物件也可以点按学词，词进入「词罐」，结尾的日记会提到它们；「中文 ✓」开关显示对照行。中文模式下反过来，对照行是可点的英文。
- **字体**：Noto Serif SC + 霞鹜文楷按实际用字子集化（约 1,000 字，约 200 KB），EB Garamond 用于西文；全部自托管，不依赖 Google Fonts（大陆可访问）。

## 8. 性能与移动端 / 微信

- 无构建步骤的原生 ES Modules；每部作品只加载自己的代码。Three.js 只在《瓶中岛》加载。
- 音频按场景/章节预取（`voice.prefetch(ids)`，每次最多 24 条），解码后缓存。645 句配音打成 65 个包：请求数少，也适合限制文件数的托管平台。
- 所有音频在首次点击时解锁（iOS / 微信要求）。
- Canvas 按 `min(h/720, w/560)` 缩放，竖屏手机可读；DPR 上限 2；Three.js 阴影贴图 1024。
- 存档自动写入 `localStorage`（读写都有 try/catch，在受限环境里静默降级）。

## 9. 做下一部作品

1. `works/<new>/content.js`：写台词表 `L`（与可选的编年片段 `C`）。
2. `logic.js`：`INITIAL` 状态 + `LEXICON`（动词/实体中英别名）+ `makeExecutor()` 动作 + `endingSequence()` + `makeComposer()` 规则。
3. 选一种画面实现（或复用 `scenes.js` 的剪影画家）。
4. 在 `tools/extract_lines.mjs` 里登记作品与角色声线，运行：
   ```bash
   node tools/extract_lines.mjs > lines.json
   python3 tools/en_lexicon_extra.py lines.json <models>/kokoro-multi-lang-v1_0/lexicon-us-en.txt > tools/en-lexicon-extra.txt
   python3 tools/bake_tts.py lines.json --models <models> --only <new>
   python3 tools/pack_audio.py
   python3 tools/subset_fonts.py <font-src-dir>
   ```
   烘焙按「文本 + 声线 + 语速」哈希缓存：改一句只重烘一句。
