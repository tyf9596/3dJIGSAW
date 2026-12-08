"""Packs the game into one HTML file that needs no server, to try it on a phone: dist/jigsaw-3d.html.

    python tools/pack.py

Nothing in the game changes. The file holds:
  - styles.css, inlined;
  - every module src/main.js reaches (src/dev left out: only ?dev loads it), each as a data: URL
    in the import map under a bare name (@jigsaw/src/...), with its relative imports rewritten to
    those names, so modules still load once each, in the browser's own order;
  - defaults.json and the cube levels with their scene files and the city, answered by a small
    fetch() stand-in, with every assets/... picture they name turned into a data: URL.
three.js r170 and the Fredoka font still come from their CDNs, as on index.html, so the first
load needs a network connection.
"""
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'dist' / 'jigsaw-3d.html'
PREFIX = '@jigsaw/'
SKIP = ('src/dev/',)
THREE = 'https://cdn.jsdelivr.net/npm/three@0.170.0/'
IMPORT = re.compile(r"""(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}/[^'"\n]+)\2""")
MIME = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}


def rel(path):
    return path.resolve().relative_to(ROOT).as_posix()


def data_url(mime, raw):
    return f'data:{mime};base64,' + base64.b64encode(raw).decode('ascii')


def modules(entry):
    """Each module reached from entry, by its path, with its relative imports renamed."""
    found = {}
    todo = [entry]
    while todo:
        path = todo.pop()
        key = rel(path)
        if key in found or key.startswith(SKIP):
            continue

        def swap(m, here=path.parent):
            target = (here / m.group(3)).resolve()
            if not target.is_file():
                return m.group(0)  # a path in a comment, say
            todo.append(target)
            return f'{m.group(1)}{m.group(2)}{PREFIX}{rel(target)}{m.group(2)}'

        found[key] = IMPORT.sub(swap, path.read_text(encoding='utf-8'))
    return found


def with_pictures(value, used):
    """The JSON value with every assets/... picture path replaced by the picture itself."""
    if isinstance(value, dict):
        return {k: with_pictures(v, used) for k, v in value.items()}
    if isinstance(value, list):
        return [with_pictures(v, used) for v in value]
    if isinstance(value, str) and value.startswith('assets/'):
        path = ROOT / value
        if path.suffix.lower() in MIME and path.is_file():
            used.add(value)
            return data_url(MIME[path.suffix.lower()], path.read_bytes())
    return value


def data_files():
    """What the game fetches, by the path it asks for (without the leading ./)."""
    read = lambda name: json.loads((ROOT / name).read_text(encoding='utf-8'))
    index = read('levels/index.json')
    files = {'defaults.json': read('defaults.json')}
    # The flat boards of the archive (?board) are left out.
    cities = index.get('cities') or [{'id': '', 'name': '', 'file': index.get('city'), 'levels': index.get('levels', [])}]
    files['levels/index.json'] = {'cities': cities}
    for city in cities:
        for name in city['levels']:
            level = read('levels/' + name)
            files['levels/' + name] = level
            scene = (level.get('payload') or {}).get('sceneFile')
            if scene:
                files['levels/' + scene] = read('levels/' + scene)
        if city.get('file'):
            files['levels/' + city['file']] = read('levels/' + city['file'])
    # The opening comic (src/ui/comic.js) and its pictures.
    if (ROOT / 'levels/comic.json').is_file():
        files['levels/comic.json'] = read('levels/comic.json')
    used = set()
    files = {k: with_pictures(v, used) for k, v in files.items()}
    return files, used


FETCH = """(() => {
  // The game's data, answered here instead of over the network.
  const FILES = %s;
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    const key = String(url).replace(/^\\.\\//, '');
    if (Object.prototype.hasOwnProperty.call(FILES, key)) {
      return Promise.resolve(new Response(JSON.stringify(FILES[key]), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return real(input, init);
  };
})();"""

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#ffd9b0">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>3D Jigsaw</title>
<link rel="icon" href="data:,">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap" rel="stylesheet">
<!-- Packed by tools/pack.py from the game's own files; edit those and pack again. -->
<style>
%s
</style>
<script type="importmap">
%s
</script>
<script>
%s
</script>
</head>
<body>
<div id="stage"></div>
<div id="loading" class="bg sunset"><span>Loading…</span></div>
<script type="module">import '%ssrc/main.js';</script>
</body>
</html>
"""


def main():
    mods = modules(ROOT / 'src' / 'main.js')
    imports = {'three': THREE + 'build/three.module.js', 'three/addons/': THREE + 'examples/jsm/'}
    for key in sorted(mods):
        imports[PREFIX + key] = data_url('text/javascript;charset=utf-8', mods[key].encode('utf-8'))
    files, pictures = data_files()
    # ensure_ascii keeps the JSON plain ASCII; "</" cannot close the script tag once escaped.
    blob = json.dumps(files, ensure_ascii=True, separators=(',', ':')).replace('</', '<\\/')
    css = (ROOT / 'styles.css').read_text(encoding='utf-8')
    page = PAGE % (css, json.dumps({'imports': imports}, indent=1), FETCH % blob, PREFIX)
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(page, encoding='utf-8', newline='\n')
    print(f'{len(mods)} modules, {len(files)} data files, {len(pictures)} pictures')
    print(f'{OUT.relative_to(ROOT).as_posix()}: {OUT.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
