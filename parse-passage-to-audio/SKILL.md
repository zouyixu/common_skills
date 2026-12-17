---
name: parse-passage-to-audio
description: 文章转音频。将文章/段落文本通过 DeepSeek TTS API 合成为语音 MP3:默认女声(stella)、128kbps、以文章标题命名,只产出 MP3 不保留 WAV。当用户要求"文章转音频""把这篇文章读出来""文本转语音""生成朗读音频"或调用 /parse-passage-to-audio 时使用。默认保存到 D:\Download\Media。
---

# 文章转音频(parse-passage-to-audio)

## 概述

把文章文本合成为朗读音频 MP3。调用 DeepSeek TTS(`POST https://api.deepseek.com/v1/tools/tts`),默认女声 stella、128kbps、文件名即文章标题,保存到 `D:\Download\Media`。**默认只产出 MP3,不保留 WAV**(中间 WAV 转码后即删除);仅当用户明确要无损/WAV 时才加 `--keep-wav`。

## 流程

1. **确定文本与标题**:用户粘贴的文章、指定的文件(md/txt,如 parse-srt-to-passage 的产出)均可。标题取文章主标题(通常是首行/`#` 标题);无标题时与用户确认或用首句概括。

2. **整理朗读文本**,写入 UTF-8 临时 txt(会话工作目录即可):
   - 保留标题与正文,按原段落顺序;保持原语言,不翻译。
   - 去掉不适合朗读的内容:日期行、作者署名行、文末 ■/● 等结束标记、URL、脚注编号。
   - 修正明显排版错误(如连字 "toBeijing"→"to Beijing");不改写原意。
   - Markdown 格式可保留(API 默认 `filter_markdown: true` 会自动去除)。

3. **运行 bundled 脚本**(用 `node`,本机 `python` 是 Store 占位别名不可用):

   ```bash
   node "<skill目录>/scripts/tts.cjs" "<文本.txt>" --title "文章标题"
   ```

   可选参数:
   - `--voice stella|tide`:stella 女声(默认),tide 男声。用户说"男声"时用 tide。
   - `--outdir "路径"`:默认 `D:\Download\Media`,用户指定时从其指定。
   - `--bitrate 128k`:默认 128k。
   - `--keep-wav`:额外保留 24kHz 无损 WAV。仅用户明确要求 WAV/无损时使用,默认不加。
   - `--ffmpeg <path>`:脚本自动找 PATH 及已知安装位置,找不到时显式传入。

   脚本自动:从环境变量/注册表读 `DEEPSEEK_API_KEY`(不打印)、请求 API、回填流式 WAV 头、ffmpeg 转 MP3、同名文件自动加序号不覆盖。成功输出 `OK`、文件路径、时长、大小;失败输出 `ERROR: ...`。

4. **验证并交付**:确认脚本输出 OK 且文件存在,向用户报告 MP3 路径(绝对路径 Markdown 链接)、时长与大小。长文(>5000 字符)若 API 报长度限制错误,按段落分次合成后用 ffmpeg concat 合并。

## 注意

- 音色参数名是 `voice_id`(stella/tide);传错参数名会被 API 静默忽略,务必用脚本而非手写请求。
- API 细节与实测坑见 `references/api.md`。
- 不要把 API Key 写入任何文件或输出。
- 另有 `parse-audio-local` skill 提供相同 TTS 及 whisper 音频转文本;用户明确调用本 skill 时按本 skill 默认值执行(输出到 `D:\Download\Media`)。

## Resources

- `scripts/tts.cjs`:文本 → MP3 全流程(Node.js ≥18,无依赖;需 ffmpeg)。
- `references/api.md`:DeepSeek TTS 官方接口规格与实测注意事项。