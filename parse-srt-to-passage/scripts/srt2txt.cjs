// SRT/VTT 字幕转纯文本：去时间轴、序号、滚动重复行
// 用法: node srt2txt.cjs <输入.srt|.vtt> [输出.txt]
const fs = require('fs');
const path = require('path');

const input = process.argv[2];
if (!input || !fs.existsSync(input)) {
  console.log('ERROR: 请提供存在的字幕文件路径。用法: node srt2txt.cjs <input.srt> [output.txt]');
  process.exit(1);
}
const output = process.argv[3] || path.join(path.dirname(input),
  path.basename(input, path.extname(input)) + '.txt');

const text = fs.readFileSync(input, 'utf8');
const blocks = text.trim().split(/\n\s*\n/);
const lines = [];
let prev = null;
for (const b of blocks) {
  for (let l of b.split(/\r?\n/)) {
    l = l.trim();
    if (!l || /^\d+$/.test(l) || l.includes('-->') || /^WEBVTT/.test(l) || /^Kind:|^Language:/.test(l)) continue;
    l = l.replace(/<[^>]+>/g, '').trim(); // 去除内联时间戳等标签
    if (!l) continue;
    if (l !== prev) { lines.push(l); prev = l; }
  }
}
const out = lines.join(' ');
fs.writeFileSync(output, out, 'utf8');
console.log('OK: ' + lines.length + ' lines, ' + out.split(/\s+/).length + ' words -> ' + output);