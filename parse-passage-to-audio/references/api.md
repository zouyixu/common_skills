# DeepSeek 语音合成 API(官方文档摘录)

## POST https://api.deepseek.com/v1/tools/tts

把文本合成为语音,音频边合成边在响应体中流式返回。

认证:`Authorization: Bearer <DEEPSEEK_API_KEY>`,`Content-Type: application/json`。

### 请求体

| 参数 | 类型 | 必填 | 取值 / 默认 | 说明 |
|---|---|---|---|---|
| text | string | 是 | 非空 | 要朗读的文本 |
| voice_id | string | 否 | `stella`(默认,女声)/ `tide`(男声) | 音色 |
| format | string | 否 | `wav`(默认)/ `pcm` | wav 返回 audio/wav;pcm 返回 24kHz、16 位有符号、单声道原始 PCM(audio/pcm) |
| filter_markdown | boolean | 否 | `true`(默认) | 朗读前去除文本中的 Markdown 格式 |

### 响应

- 200:流式返回音频。默认 WAV 文件;`format=pcm` 时返回原始 PCM。
- 流式 WAV 的 RIFF/data 块长度字段为 0xFFFFFFFF 占位,保存后需按实际字节数回填,否则播放器无法显示正确时长(tts.cjs 已处理)。

### 实测注意(2026-12 验证)

- 音色参数名是 `voice_id`,不是 `voice`。无效参数名/值会被静默忽略并回落默认音色,不报错。
- 官方文档站(api-docs.deepseek.com)首页暂未收录此端点,以本文件为准。
- 分段流式输入可用 WebSocket `wss://api.deepseek.com/v1/tools/tts`(本 skill 未使用)。
- 音色、语种、长度限制、错误与计费详见官方"语音合成指南"。