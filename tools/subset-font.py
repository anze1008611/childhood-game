"""这套字体的“回”字是坏的（显示成黑块），所以不收，交给系统字体。从完整的站酷小薇体里只取游戏用到的字。用法：python3 tools/subset-font.py 完整字体.woff2"""
import pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent / 'game'
text = ''.join(p.read_text('utf8') for p in root.iterdir() if p.suffix in ('.js', '.html'))
chars = ''.join(sorted({c for c in text if c.isprintable() and c != '回'} | set(map(chr, range(32, 127)))))
subprocess.run([sys.executable, '-m', 'fontTools.subset', sys.argv[1], f'--text={chars}', '--flavor=woff2', f'--output-file={root}/fonts/xiaowei.woff2'], check=True)
