# 3D Jigsaw

A jigsaw on the faces of a cube: each level is a little city that, once every face is mended,
unfolds into a flat map. Chapters: New York, Tokyo & Kyoto, Paris, London. Plain ES modules and
three.js r170 (loaded from jsDelivr), no build step and no npm install.

## Run

```
python serve.py            # http://127.0.0.1:5210/ (or: python serve.py 5300)
```

Python 3 only. Open `index.html` through the server, not from the file system.

Useful pages and switches:

| | |
| --- | --- |
| `index.html` | the game |
| `index.html?level=N` | start at level N (1-based) |
| `index.html?dev` | dev drawer, `window.game`, `window.cheats`, `window.shots` (stills into `captures/`) |
| `index.html?comic` | play the opening comic again |
| `comic.html` | the opening comic on its own |
| `editor.html`, `viewer.html`, `story.html`, `tests.html` | level editor, single-prop viewer, story test, tests |

## Single file for phones

```
python tools/pack.py       # writes dist/jigsaw-3d.html (everything inlined)
```

Pack again after any change to `src/`, `levels/` or `assets/`.

## Where things are

- `src/` game code; `src/three/` rendering (tiles, cube, props); `src/three/props/<city>/` the models.
- `levels/` level data; `tools/city/*.py` build the city levels from their face scripts (`newyork.py`, `japan.py`, `london.py`, `versailles.py`; Paris through `build.py`).
- `assets/` pictures for the cards and the comic.
- `docs/decisions.log` every design decision with the reason; `docs/*.md` notes per city and on modelling.
- `captures/` stills from `?dev` (not in git).
