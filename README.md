# 可游历小说 · Explorable Novel

> 「刚才我还在听一个故事，但不知不觉，我已经走进了那个世界。」

一组网页作品，用来探索有声书、文学叙事、网页视觉、可探索世界、AI 人物和「把你的经历写回小说」能不能融合成一种新媒介。

| 作品 | 一句话 | 入口 |
|---|---|---|
| **上元夜** 新编（纯中文，10–20 分钟） | 茶馆里一段说了四十年的书：开元年间的上元夜，书生在长安灯轮底下等了一夜。醒木一响，你进了书；说书人在台上替你报更、插话、当场改词，结局之后你的这一夜被写成一回竖排话本。 | `works/changan/` |
| **雾港来信** VOL. I（主作品，15–25 分钟） | 一封寄给不存在之人的信，把你带进一座忘记了她的港口。走进去，和人说话，让他们想起来；天亮之前，故事会变成一章只属于你的有声小说。 | `works/fog-harbor/` |
| **死信处理局** PROLOGUE（6–8 分钟） | 在一张深夜的办公桌上拆三封无法投递的信：对着灯看水印、在地图上追邮路、替一个孩子回信。 | `works/dead-letters/` |
| **瓶中岛** ASIDE（6–10 分钟） | 一座装在瓶子里的小岛。转动瓶子，就是转动一天的时间。英文有声书 + 点词学习。 | `works/bottle-island/` |

建议戴耳机。《上元夜》为纯中文作品，其余三部中英双语，全程配音与字幕，支持手机与桌面。

## 文档

1. [`docs/01-research.md`](docs/01-research.md)：创意与媒介研究：9 个差异化构想、逐项评估、选择理由、设计原则
2. [`docs/02-architecture.md`](docs/02-architecture.md)：可复用架构：世界状态 / 意图 / 编年 / 声音 / 画面；中英文方案；如何做下一部作品
3. [`docs/03-findings.md`](docs/03-findings.md)：实测结果、未验证部分、原型对比、推翻的想法、后续方向、已知问题
4. [`docs/04-changan.md`](docs/04-changan.md)：《上元夜》：为什么选说书、六种结局、新的表现手法、测试与不足

## 运行

### 1. 基础模式（无需任何 key，完整可玩）

纯静态文件，没有构建步骤。任何静态服务器都可以：

```bash
python3 -m http.server 8080
```

打开 <http://localhost:8080/>。（需要 http 服务器，直接双击 `index.html` 时 ES Modules 无法加载。）

URL 参数：`?lang=zh|en` 指定语言；`?api=/api` 连接 AI 服务器（见下）。

### 2. AI 增强模式（可选）

```bash
cd server && npm install          # 只为 Anthropic 服务商安装 @anthropic-ai/sdk；其他服务商零依赖
cd ..
ANTHROPIC_API_KEY=... node server/server.mjs              # Claude
DASHSCOPE_API_KEY=... node server/server.mjs              # 通义千问（大陆可直连），同时启用 qwen-tts 实时语音
LLM_PROVIDER=mock node server/server.mjs                  # 不调用任何模型，只测试管线
```

服务器同时提供静态文件，打开 <http://localhost:8787/works/fog-harbor/?api=/api>。

| 环境变量 | 说明 |
|---|---|
| `LLM_PROVIDER` | `anthropic` / `dashscope` / `mock`；不设时按存在的 key 自动选择 |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | 默认模型 `claude-opus-5-5` |
| `DASHSCOPE_API_KEY`, `QWEN_MODEL` | 默认 `qwen-plus`；有此 key 时 `/api/tts` 可用 |
| `PORT` | 默认 8787 |
| `ALLOW_ORIGIN` | 前端与服务器分开部署时设置 CORS 来源 |

key 只存在于服务器进程的环境变量里，前端永远看不到。AI 只能从白名单里提议动作，成败由规则引擎判定（见架构文档 §2）。

> ⚠️ 本环境没有可用的模型 key：`anthropic` 与 `dashscope` 适配器未经端到端测试，只有 `mock` 跑通了完整管线。

### 3. 重新生成配音与字体（只有修改台词时需要）

依赖：Node 18+，Python 3.10+，`pip install sherpa-onnx soundfile numpy fonttools brotli`，ffmpeg；Kokoro 模型从 [k2-fsa/sherpa-onnx releases](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) 下载 `kokoro-multi-lang-v1_1`（中文）与 `kokoro-multi-lang-v1_0`（英文）。

```bash
node tools/extract_lines.mjs > lines.json
```

```bash
python3 tools/en_lexicon_extra.py lines.json <models>/kokoro-multi-lang-v1_0/lexicon-us-en.txt > tools/en-lexicon-extra.txt
```

```bash
python3 tools/bake_tts.py lines.json --models <models>            # 可加 --only fog-harbor --lang zh
```

```bash
python3 tools/pack_audio.py                                       # 把逐句音频打成约 400 KB 的语音包
```

```bash
python3 tools/subset_fonts.py <font-src-dir>                      # 任何新增汉字之后都要重跑
```

```bash
python3 tools/render_docs.py                                      # docs/*.md → docs/*.html（需 pip install markdown）
```

烘焙按「文本 + 声线 + 语速」哈希缓存，改一句只会重烘那一句。逐句 mp3（`assets/audio/<作品>/<语言>/`）是本地缓存，不进 git；真正发布的是语音包 `assets/audio/<作品>/<语言>-NN.mp3`。新克隆的仓库重烘时会全部重新生成。

## 部署

整个仓库（除 `server/`、`tools/`、`docs/*.md`）就是站点：约 100 个文件、27 MB，其中 25 MB 是 65 个语音包。首屏约 1 MB，语音按场景懒加载：服务器支持 HTTP Range（nginx、OSS、COS、CDN 都支持）时只取需要的那一句；不支持时整包取回并缓存。

- **中国大陆**：推荐阿里云 OSS + CDN（或腾讯云 COS），全部资源自托管、无境外 CDN、无 Google Fonts。AI 服务器可部署在阿里云函数计算或 ECS 上，配 `DASHSCOPE_API_KEY`，前端加 `?api=https://<你的域名>/api`。微信内打开需要已备案域名。
- **海外**：GitHub Pages / Cloudflare Pages / Netlify 直接托管静态文件即可。

## 目录

```
index.html              目录页
engine/                 共用引擎：state · intent · chronicle · voice · audio
works/<name>/           每部作品：content（台词）· logic（规则）· scenes · main（导演）
assets/audio/<name>/    预烘焙语音包（<lang>-NN.mp3）+ manifest.json
assets/fonts/           子集化字体（OFL）
vendor/three.min.js     Three.js r0.187 按需打包（MIT），仅《瓶中岛》使用
server/                 可选的 AI / TTS 服务器
tools/                  台词提取、TTS 烘焙、英文补充词典、字体子集化
docs/                   研究、架构、实测
```

## 版权与素材

- 全部故事、台词、程序化画面与程序合成音效为本项目原创。
- 配音由 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)（Apache-2.0）经 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)（Apache-2.0）离线生成。
- 字体：Noto Serif SC、霞鹜文楷 LXGW WenKai、EB Garamond，均为 SIL Open Font License 1.1，见 [`assets/fonts/LICENSES.md`](assets/fonts/LICENSES.md)。
- Three.js：MIT，见 `vendor/three.LICENSE`。
