"""Scan, preview and apply reviewed audio metadata plans."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

sys.path.append(str(Path.home() / ".cache/audio-tagger/deps"))
import mutagen
from mutagen.id3 import TIT2, TPE1, TALB, TRCK, TPE2
from mutagen.mp3 import MP3
from mutagen.wave import WAVE

FIELDS = dict(title=TIT2, artist=TPE1, album=TALB, tracknumber=TRCK, albumartist=TPE2)
EXT = {'.mp3', '.wav', '.flac', '.m4a', '.m4b', '.ogg', '.opus'}


def read(p, changes=None):
    if p.suffix.lower() == '.wav':
        audio = WAVE(p)
    elif p.suffix.lower() == '.mp3':
        audio = MP3(p)
    else:
        audio = mutagen.File(p, easy=True)
    if audio is None or audio.info.length <= 0:
        raise ValueError(f'无法识别音频 {p}')
    id3 = isinstance(audio, (WAVE, MP3))
    if changes:
        if audio.tags is None:
            audio.add_tags()
        for k, v in changes.items():
            if id3:
                audio.tags.add(FIELDS[k](encoding=3, text=[v]))
            else:
                audio[k] = [v]
        if id3 and audio.tags.version[:2] == (2, 3):
            audio.tags.update_to_v23()
            audio.save(v2_version=3)
        else:
            audio.save()
        return
    tags = audio.tags or {}
    return {k: list(map(str, tags.get(frame.__name__ if id3 else k, [])))
            for k, frame in FIELDS.items()}


def natural(p):
    return [int(s) if s.isdecimal() else s.casefold() for s in re.split(r'(\d+)', p.name)]


def scan(args):
    root = args.source.resolve(strict=True)
    files = (root.rglob('*') if args.recursive else root.iterdir()) if root.is_dir() else [root]
    rows, errors, counts = [], [], {}
    for p in sorted(files, key=natural):
        if p.is_symlink() or not p.is_file() or p.suffix.lower() not in EXT:
            continue
        try:
            old = read(p)
            first = {k: (v or [''])[0] for k, v in old.items()}
            counts[p.parent] = counts.get(p.parent, 0) + 1
            match = re.match(r'^(?:第\s*)?(\d{1,4})(?!\d)\s*[章节集回话期]?[ ._、:：-]*(.*)$', p.stem)
            num = match[1] if match else first['tracknumber'].split('/')[0]
            n = int(num) if num.isdecimal() else counts[p.parent]
            title = (match[2] if match else '').strip() or first['title'] or p.stem
            album = args.album or first['album'] or p.parent.name
            artist = args.author or (album if args.kind == 'screen' else first['artist'])
            target = dict(title=title, tracknumber=str(n), album=album, artist=artist)
            updates = {k: v for k, v in target.items() if v and v != first[k]}
            rows.append(dict(path=str(p), old=old, update=updates,
                             name=f'{n:02d}{title}{p.suffix}'))
        except Exception as exc:
            errors.append(f'{p}: {exc}')
    if not rows:
        raise ValueError('没有可处理的音频\n' + '\n'.join(errors))
    with args.plan.open('x', encoding='utf-8') as f:
        json.dump(dict(files=rows, errors=errors), f, ensure_ascii=False, indent=2)
    print(f'{len(rows)} 个音频，{len(errors)} 个读取失败', *errors, sep='\n')


def check(data):
    seen, targets, jobs = set(), set(), []
    for row in data['files']:
        p, name, changes = Path(row['path']), row['name'], row['update']
        if (not p.is_absolute() or p.is_symlink() or p.suffix.lower() not in EXT
                or p in seen or read(p) != row['old']):
            raise ValueError(f'源文件重复或已变化，请重新扫描 {p}')
        seen.add(p)
        if (re.search(r'[<>:"/\\|?*\x00-\x1f]', name) or Path(name).is_reserved()
                or Path(name).suffix != p.suffix or not Path(name).stem.strip()):
            raise ValueError(f'文件名无效 {name!r}')
        dest = p.with_name(name)
        if dest in targets or (name != p.name and os.path.lexists(dest)):
            raise ValueError(f'目标重名 {dest}')
        targets.add(dest)
        if any(k not in FIELDS or not isinstance(v, str) or not v.strip() or '\0' in v
               for k, v in changes.items()):
            raise ValueError(f'标签无效 {p}')
        if changes or name != p.name:
            jobs.append((p, dest, row))
    return jobs


def apply_one(p, dest, row):
    with tempfile.TemporaryDirectory(dir=p.parent) as folder:
        tmp = Path(folder) / p.name
        shutil.copy2(p, tmp)
        if read(tmp) != row['old']:
            raise ValueError(f'源文件已改变 {p}')
        changes = row['update']
        if changes:
            read(tmp, changes)
        expected = dict(row['old'], **{k: [v] for k, v in changes.items()})
        if read(tmp) != expected or read(p) != row['old']:
            raise ValueError(f'标签字符串不匹配 {p}')
        if p == dest:
            os.replace(tmp, p)
        else:
            if os.name == 'nt':
                os.rename(tmp, dest)
            else:
                os.link(tmp, dest)
            p.unlink()
    if dest.name not in os.listdir(dest.parent):
        raise ValueError(f'保存后的文件名与预览不符 {dest}')
    print('已核对名称并保存', dest, flush=True)


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest='command', required=True)
    s = sub.add_parser('scan')
    s.add_argument('source', type=Path)
    s.add_argument('--recursive', action='store_true')
    s.add_argument('--kind', choices=['book', 'screen'], default='book')
    s.add_argument('--album')
    s.add_argument('--author')
    for cmd in (s, sub.add_parser('preview'), a := sub.add_parser('apply')):
        cmd.add_argument('plan', type=Path)
    a.add_argument('--confirmed', action='store_true', required=True)
    args = parser.parse_args()
    if args.command == 'scan':
        return scan(args)
    data = json.loads(args.plan.read_text(encoding='utf-8-sig'))
    jobs = check(data)
    if args.command == 'preview':
        for p, dest, row in jobs:
            print(p, '→', dest.name)
            for k, v in row['update'].items():
                print(' ', k, row['old'][k], '→', repr(v))
        print(*data['errors'], sep='\n')
        print(f'变更 {len(jobs)} / {len(data["files"])}')
    else:
        for job in jobs:
            apply_one(*job)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        sys.exit(f'已停止，{exc}')
