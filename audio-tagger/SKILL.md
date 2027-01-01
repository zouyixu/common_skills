---
name: audio-tagger
description: 整理单个音频或整个文件夹的音频标签和文件名。用于有声书、广播剧、影视剧音频的章节编号、书名、片名、作者识别或联网补全，预览确认后用 Mutagen 批量写入并核对文件名和标签文本。
---

# 音频标签整理

用户只给出文件或目录时，先扫描。默认只处理目录本层，需要包含子目录时加 `--recursive`。支持 MP3、WAV、M4A、M4B、FLAC、Ogg Vorbis 和 Opus。跳过符号链接和其他扩展名，报告范围、跳过项和读取错误。

## 运行环境

使用 Python 3.11+ 和 Mutagen。脚本会查找用户缓存 `~/.cache/audio-tagger/deps`。本机 PowerShell 示例中将 $source 设为用户指定的绝对路径。保留 $plan 的实际路径供后续确认使用。

```powershell
$env:PYTHONUTF8='1'
$py="$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
$tag="$HOME\.codex\skills\audio-tagger\scripts\tag.py"
$plan=Join-Path $env:TEMP ("audio-"+[guid]::NewGuid()+".json")
& $py $tag scan $source $plan
```

若沙箱无法读取已安装的依赖，按环境要求申请运行对应命令，不更改权限。其他环境可用安装了 `mutagen` 的 Python 和本技能下的 `scripts/tag.py`。扫描时可加 `--kind screen --album "片名"` 或 `--kind book --album "书名" --author "作者"`。

## 识别与补全

读取 UTF-8 计划，按作品分组分析路径、原始文件名和现有标签。脚本只生成初稿，以下判断由调用技能的 AI 完成。

- 用户指定信息优先。结合目录、标题、原标签和相邻章节核对作品、版本、作者和顺序。需要查证时用公开作品名和章节线索搜索出版社、作者主页或官方影视平台，附来源链接。遵守用户离线要求，勿上传音频、私有路径或个人信息。无法确定的项目标为待确认，保留原值或暂时移出计划。
- 有声书的 album 为书名，artist 为原著作者，注意区分主播、演播者和译者。影视剧的 album 和 artist 均为影视剧名称。albumartist 默认保留，用户要求时才同步。用 artist 表示播放器中的作者。
- 文件名默认是至少两位数字紧接章节名，保留扩展名，如 `01初遇.mp3`、`100归途.flac`。title 仅填章节名，tracknumber 填十进制序号。核对中文数字、季卷、年份和标题开头的数字，避免重复编号。没有可靠编号时按同目录自然顺序从 01 编号。无章节名时优先查证，勿杜撰。用户只要标签时令 name 等于原文件名。
- 只编辑 files 各项中的 name 和 update，保持 path、old 原样。不改的字段从 update 移除，修改值为非空字符串。可剔除不处理的整行。修正非法文件名、重复目标与已有文件冲突，禁止覆盖其他音频。文件名和标签分别更新。

## 预览和写入

运行 `& $py $tag preview $plan`。向用户展示原名、新名、各标签旧值与新值、推断依据及待确认项。大量文件可附完整差异清单并概括共同变更。明确询问是否按预览执行，等待用户确认。任何调整都需重新预览和确认。仅预览时到此为止。

收到明确确认后，运行 `& $py $tag apply $plan --confirmed`。

脚本检查文件名是否合法、是否重名及原标签文本是否变化，在同目录副本上写入并逐项比对标签字符串。保存后核对实际文件名，不解码或检查音频内容。改名时移除旧文件。按文件提交，不保留长期备份。发生错误立即停止，已成功项保留。核对输出路径及成功、未变、跳过、失败数量，报告异常。若新文件已生成但旧文件删除失败，说明两个路径，勿自动清理。重试前重新扫描剩余文件并预览确认。
