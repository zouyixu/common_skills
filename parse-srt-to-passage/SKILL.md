---
name: parse-srt-to-passage
description: 字幕转文章。将 SRT/VTT 字幕（含 yt-dlp 下载的视频字幕）整理为文章形式的 Markdown 文件：修正标点与大小写、按语义分段、以视频标题命名。当用户要求"字幕转文章""把字幕整理成文章""字幕转 markdown"时使用。默认保存到 C:\Users\20251\OneDrive\Document\Note\passages。
---

# 字幕转文章（parse-srt-to-passage）

## 概述

把字幕文件整理成可阅读的文章 Markdown。若字幕尚未下载，先用 yt-dlp skill 下载（`--skip-download --write-auto-subs --sub-langs en-orig --convert-subs srt`）。

## 流程

1. **转纯文本**：运行 bundled 脚本（用 `node`，本机 `python` 是 Store 占位别名不可用）：

   ```bash
   node "<skill目录>/scripts/srt2txt.cjs" "<字幕.srt>" "<输出.txt>"
   ```

   脚本自动去除时间轴、序号、WEBVTT 头、内联标签及滚动重复行。

2. **读取纯文本，整理为文章**：
   - 恢复全部标点、大小写、引号（对话、提问、引文加引号）。
   - 修正明显的语音识别错误（近音词、截断词、分词错误、专有名词），按上下文还原，不改变原意。
   - 按语义/话题分段，保持演讲原有顺序与口语风格；保留 `[Applause]` 等现场标记可酌情删除。
   - 保持字幕原语言，不翻译（除非用户要求）。

3. **保存**：文件名即视频标题（Windows 非法字符用全角替代，如 `|`→`｜`），扩展名 `.md`。默认目录 `C:\Users\20251\OneDrive\Document\Note\passages`，用户指定其他目录时从其指定。

## 文章格式（严格遵守）

生成的文章**只包含**：

```markdown
# 视频标题

> 演讲者：姓名 ｜ 来源：频道/机构（如 TED）

正文段落……
```

**禁止写入以下内容**（用户明确要求时才例外）：

- 视频 URL / 链接
- "本文由字幕整理而成"之类的处理说明
- 文末的识别错误简注 / 修正附录 / 分隔线后的任何附加部分

识别错误的修正在整理正文时直接完成，不单独列出。

## 验证

保存后确认文件存在，向用户报告文件路径与分段数。

## Resources

- `scripts/srt2txt.cjs`：SRT/VTT → 纯文本（Node.js，无依赖），用法见上。