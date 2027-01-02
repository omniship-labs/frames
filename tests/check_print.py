"""Opens the files the app hands out the way a slicer would.

For every part, as STL and OBJ: watertight, one body, right size in mm, on the
bed, and no face hanging flatter than 45 degrees except short bridges. Then,
with PrusaSlicer installed, slices every plate with supports off and the brim the guide asks for, and fails if
the slicer says anything floats, breaks or needs supports.

  node tests/write-files.ts out && python3 tests/check_print.py out
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path
import numpy as np, trimesh
from shapely import Polygon, unary_union

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'out'); slicer = shutil.which('prusa-slicer')

# What has passed before, as empty files named by hash: many frames share a back, and most changes leave most frames alone.
# A change to this file makes everything new again.
SEEN = Path(os.environ.setdefault('SEEN_PLATES', '') or tempfile.mkdtemp()); SEEN.mkdir(parents=True, exist_ok=True)
RULES = Path(__file__).read_bytes() + (shutil.which('prusa-slicer') or '').encode()
def mark(*data): return SEEN / hashlib.sha1(RULES + b''.join(data)).hexdigest()

def check(case):
    whole = mark(*(f.read_bytes() for f in sorted(case.rglob('*')) if f.is_file()))
    if whole.exists(): return f'{case.name:18} same as before', []
    bad = []; gcode = Path(tempfile.mkdtemp()) / 'plate.gcode'
    want = json.loads((case / 'expect.json').read_text()); bed = json.loads((case / 'stl/my-frame.json').read_text())['bed']; brim = want.pop('brim')
    worst = 0
    for fmt in ('stl', 'obj'):
        for f in sorted((case / fmt / 'parts').iterdir()):
            m = trimesh.load(f, force='mesh', process=True); pid = re.sub(r'-print-\d+$', '', f.stem); e = want[pid]
            def no(why): bad.append(f'{case.name}/{fmt}/{f.name}: {why}')
            if not (m.is_watertight and m.is_winding_consistent): no('not watertight')
            if m.volume <= 0: no('inside out')
            if m.body_count != 1: no(f'{m.body_count} bodies')
            if np.abs(m.extents - e['size']).max() > 0.02: no(f'size {m.extents} not {e["size"]}')
            if abs(m.volume - e['volume']) > max(1, e['volume'] * 0.002): no(f'volume {m.volume:.0f} not {e["volume"]:.0f}')
            if abs(m.bounds[0][2]) > 1e-4: no('not on the bed')
            if fmt == 'stl':
                # flat undersides: how far is each from something that holds it up?
                n = m.face_normals; c = m.triangles_center; under = (n[:, 2] < -0.72) & (c[:, 2] > 0.05)
                if under.any():
                    sub = m.submesh([np.where(under)[0]], append=True)
                    for z in np.unique(np.round(sub.triangles_center[:, 2], 1)):
                        faces = np.abs(sub.triangles_center[:, 2] - z) < 0.11
                        flat = unary_union([Polygon(t[:, :2]).buffer(1e-4) for t in sub.triangles[faces]])
                        for poly in getattr(flat, 'geoms', [flat]):
                            r = 0  # widest circle inside = half the bridge
                            while r < 30 and not poly.buffer(-(r + 0.25)).is_empty: r += 0.25
                            worst = max(worst, 2 * r)
                            if 2 * r > 15.1: no(f'{2*r:.1f} mm wide flat underside at z={z}')
    line = f'{case.name:18} {len(want):2} parts  widest bridge {worst:4.1f} mm'
    if slicer:
        n = 0
        for f in sorted([*(case / 'stl/plates').iterdir(), *(case / 'stl').glob('fit-test*.stl')]):
            key = mark(f.read_bytes(), f'{bed} {brim}'.encode()); n += 1
            if key.exists(): continue
            def cut(infill):
                r = subprocess.run([slicer, '-g', str(f), '-o', str(gcode), '--dont-arrange', '--center', f'{bed/2},{bed/2}', '--bed-shape', f'0x0,{bed}x0,{bed}x{bed},0x{bed}', '--max-print-height', '250',
                    '--nozzle-diameter', '0.4', '--layer-height', '0.2', '--perimeters', '3', '--fill-density', infill, '--filament-type', 'PLA', '--skirts', '0', '--brim-width', str(brim)], capture_output=True, text=True, timeout=600)  # a carved plate takes a minute alone, and a few when every core is busy
                said = '\n'.join(x for x in (r.stdout + r.stderr).splitlines() if '=>' not in x and 'Reversing even wall line' not in x)  # that one is the slicer's note about its own path, not about the part
                return r, said, [w for w in ('Low bed adhesion', 'Loose extrusions', 'Floating object part', 'Floating bridge anchors', 'Collapsing overhang', 'Long bridging', 'empty layer', 'outside', 'rror') if w in said]
            r, said, hits = cut('15%')
            # The slicer also calls a solid layer laid over its own sparse infill
            # a long bridge. Only one that is still there with solid infill counts.
            if hits == ['Long bridging']: r, said, hits = cut('100%')
            g = gcode.read_text() if r.returncode == 0 else ''
            if r.returncode or not g: bad.append(f'{case.name}/{f.name}: slicer failed: {said[-300:]}')
            if hits: bad.append(f'{case.name}/{f.name}: slicer says: ' + ', '.join(hits))
            else: key.touch()
            gcode.unlink(missing_ok=True)
        line += f'  {n} plates sliced'
    if not bad: whole.touch()
    return line, bad


if __name__ == '__main__':
    os.environ['SEEN_PLATES'] = str(SEEN)
    bad = []
    with ProcessPoolExecutor(os.cpu_count(), mp_context=get_context('spawn')) as pool:
        for line, b in pool.map(check, sorted(p for p in root.iterdir() if p.is_dir())): print(line, flush=True); bad += b
    print('\n'.join(['', *bad]) if bad else '\nAll good'); sys.exit(bool(bad))
