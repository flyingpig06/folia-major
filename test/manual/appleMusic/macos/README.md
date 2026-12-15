# macOS WKWebView 验证

使用与 macOS companion 相同的 Swift 宿主，只在 `--probe` 模式显示验证窗口及每秒播放读数。
需要 macOS 14+ 与 Xcode Command Line Tools；目前实际验证设备为 macOS 15.0.1 / Apple Silicon。
不需要 CastLabs 或 EVS。Swift/系统链接器的本机签名与正式发行签名、公证是不同事项。

## 独立验证窗口

```sh
sh test/manual/appleMusic/macos/buildProbe.sh
./test-results/apple-music-wk-probe/FoliaWKProbe.app/Contents/MacOS/FoliaAppleMusicCompanion --probe
```

终端应保持 stdin 开启。原型使用独立应用标识和 WebKit named store，不读取 Safari 或
CastLabs 的 Cookie。只在 Apple 官方页面输入凭据。不要提交 WebKit 存储、应用包或日志中的个人信息。
诊断输出只保留状态、时间、时长及功能探测结果，不输出歌曲内容、原始错误或令牌。

可写入固定的 JSON 行：

```json
{"operation":"hide"}
{"operation":"show"}
{"operation":"status"}
{"operation":"quit"}
```

## 接回 Folia 开发版

```sh
sh sources/appleMusic/native/macos/buildCompanion.sh
npm run dev:electron
```

macOS 开发版使用生成的 `build/apple-music-native/FoliaAppleMusicCompanion.app`。
也可用 `FOLIA_APPLE_MUSIC_NATIVE` 指定完整可执行文件路径。未编译时返回运行时不可用。
正式打包已接入按架构编译与资源分发，实际安装包仍待验收。正常模式窗口默认隐藏，只有登录操作显示；无 Dock 图标。
原生首次使用需要重新登入：每个 Folia profile 对应独立的 named store，不迁移旧凭据。

普通进程直接与 Electron 通过私有 stdin/stdout 通讯，网页没有原生 IPC 消息入口。
父进程只发送白名单验证后构造的 JS 表达式，共用现有串行队列、过期文档检查和超时恢复。
控制输入与回复有大小上限，EOF 使宿主退出；profile 文件锁阻止同一 profile 重复启动。

## 导航策略检查

```sh
swiftc -parse-as-library -module-cache-path test-results/apple-music-wk-probe/module-cache \
  sources/appleMusic/native/macos/navigationPolicy.swift \
  test/manual/appleMusic/macos/navigationPolicyCheck.swift \
  -o test-results/apple-music-wk-probe/navigation-check
./test-results/apple-music-wk-probe/navigation-check
```

## 已验证与待验收

2026-11-03：用户确认官方页面登入后有声音并超过 30 秒；读数曾持续超过 200 秒。
窗口隐藏期间读数从约 5 秒持续前进至 80 秒；重启保留登入。
隔离验证会话中，真实原生控制桥完成账号、搜索、播放推进、暂停、跳到 15 秒、继续、
TTML 读取、后继预备与复用队列切歌（下一首读数继续推进）。

正式原生 profile 已由用户登录，并通过同样的控制测试与重启登入保留检查。
用户已确认 Folia 主界面播放与切歌。长时间/曲末播放、完整歌词视觉效果、退出登录清理、
断网恢复、Intel macOS、旧系统以及实际安装包仍需分别验收。

## 观察系统「音乐」队列的歌曲交接

在 macOS「音乐」里播放含多首曲目的歌单，临近曲末时从仓库根目录运行以下命令。首次运行时，macOS 可能提示允许终端控制「音乐」。

```sh
osascript -l JavaScript test/manual/appleMusic/macos/nativeQueueProbe.js 60
```

参数为采样次数（1 到 1200，省略时为 1）。两次采样间等待半秒，另计系统响应时间。按 Ctrl+C 可提前结束。脚本只读，既不改变播放状态和队列，也不写文件或联网。它只在内存中比较曲目标识。输出不含歌名、账号或封面内容。

- `changed` 表示两次有效采样之间曲目标识发生变化。比较切换前的 `durationMs - positionMs` 和切换后的 `positionMs`，检查接管进度时是否需要从非零位置开始。暂停后继续可观察进度是否恢复。
- `hasArtwork` 只表示有插图条目，无法读取条目时为 `null`。实际图像能否解码需另验。
- `unavailable` 表示无法取得一致的曲目快照。停止后重置比较基准。「音乐」已退出时输出 `closed` 并结束。

本脚本独立于网页伴侣程序。手动切歌、跳转、系统缓冲和采样间隔均可能影响读数。仅凭时间戳不能判定两首歌的音频是否重叠，也不能区分 AutoMix 和交叉渐入渐出。
