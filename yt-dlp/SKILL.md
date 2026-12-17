---
name: yt-dlp
description: 使用 yt-dlp 下载网络视频或音频（YouTube、Bilibili 等上千个站点）。当用户要求下载视频、下载音频/提取 MP3、下载播放列表、批量下载媒体文件时使用。默认保存到 D:\Download\Media\，播放列表自动建独立文件夹，音频默认 128kbps。
---

# yt-dlp 媒体下载

## 概述

用命令行工具 yt-dlp 下载视频/音频。核心默认约定：

- 单个文件下载目录：`D:\Download\Media\`
- 播放列表：在 `D:\Download\Media\` 下按播放列表名创建独立文件夹
- 音频下载：提取为 mp3，码率默认 **128kbps**（`--audio-quality 128K`）

## 环境检查

1. 先运行 `yt-dlp --version`。若命令不存在（旧 shell 会话 PATH 未刷新），使用完整路径：
   `C:\Users\20251\AppData\Local\Microsoft\WinGet\Packages\yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe\yt-dlp.exe`
2. 音频提取/合并需要 ffmpeg，已安装（PATH 中有 `D:\Program Files (x86)\ffmpeg-2025-11-24\bin`）。若报找不到 ffmpeg，加 `--ffmpeg-location "D:\Program Files (x86)\ffmpeg-2025-11-24\bin"`。
3. YouTube 需要 Deno JS 运行时，否则可能报 `403 Forbidden` 或格式缺失。若出现 "No supported JavaScript runtime" 警告，下载前先把 Deno 加入 PATH：
   `export PATH="/c/Users/20251/AppData/Local/Microsoft/WinGet/Packages/DenoLand.Deno_Microsoft.Winget.Source_8wekyb3d8bbwe:$PATH"`
4. 若确实未安装：`winget install yt-dlp.yt-dlp`（或从 GitHub releases 下载 yt-dlp.exe）。

## 判断任务类型

- URL 含 `list=` 且用户要整个列表 → 播放列表模式；用户只要单个视频 → 加 `--no-playlist`。
- 用户说"下载音频 / 提取音乐 / 只要声音 / mp3" → 音频模式。
- 其余 → 视频模式。
- 用户明确指定其他目录、码率、格式时，以用户指定为准。

## 下载命令模板

在 Bash 中执行（路径含空格需引号；`&` 等特殊字符的 URL 必须整体加双引号）。

### 单个视频

```bash
yt-dlp --no-playlist -f "bv*+ba/b" --merge-output-format mp4 \
  -o "D:\Download\Media\%(title)s.%(ext)s" "URL"
```

### 单个音频（默认 128kbps mp3）

```bash
yt-dlp --no-playlist -x --audio-format mp3 --audio-quality 128K \
  -o "D:\Download\Media\%(title)s.%(ext)s" "URL"
```

可选增强：`--embed-thumbnail --embed-metadata`（嵌入封面与元数据）。
用户要求其他码率时替换 `128K`（如 `192K`、`320K`、`0` 为最佳质量）。

### 播放列表（独立文件夹）

```bash
yt-dlp -f "bv*+ba/b" --merge-output-format mp4 \
  -o "D:\Download\Media\%(playlist_title)s\%(playlist_index)02d - %(title)s.%(ext)s" "URL"
```

播放列表音频：同上输出模板，加 `-x --audio-format mp3 --audio-quality 128K`。

- `%(playlist_title)s` 自动按列表名建文件夹；`%(playlist_index)02d` 保留序号便于排序。
- 只下载部分条目：`--playlist-items 1-5,8`。
- 中断后续传：加 `--download-archive "D:\Download\Media\%(playlist_title)s\archive.txt"` 或 `-cwi`。

## 字幕下载

下载字幕（自动字幕用 `--write-auto-subs`，人工字幕用 `--write-subs`；先 `--list-subs` 查看可用语言）：

```bash
yt-dlp --no-playlist --skip-download --write-auto-subs --sub-langs en-orig \
  --convert-subs srt -o "目标目录/%(title)s.%(ext)s" "URL"
```

若用户要求把字幕整理成文章，转交 `parse-srt-to-passage` skill 处理。

## 执行与验证

1. 下载可能耗时较长：设置较大 timeout（如 600000ms）或用 run_in_background，完成后检查输出。
2. 失败常见原因：格式不可用（改用 `-f b`）、需要登录（`--cookies-from-browser chrome`）、地区限制、yt-dlp 版本过旧（`yt-dlp -U` 更新）。
3. 下载后验证文件存在及大小（`ls -la` 目标目录），向用户报告实际保存路径；音频可用 `ffprobe` 抽查码率。
4. 列出可用格式供用户选择时用 `yt-dlp -F "URL"`。

## 参考文档

完整官方文档在 `references/yt-dlp-readme.md`（约 18 万字符，勿整读，按需 grep）：

- 输出模板字段：grep `OUTPUT TEMPLATE`、`%(title)s`、`playlist_index`
- 格式选择/过滤：grep `FORMAT SELECTION`、`Filtering Formats`
- 全部选项：grep `--audio-quality`、`--merge-output-format`、`--cookies` 等具体选项名
- 字幕：grep `Subtitle Options`；SponsorBlock：grep `SponsorBlock`