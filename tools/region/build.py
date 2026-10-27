"""Build every Asdal map (tools/region/maps/*.py) into client/public/region, then check the warps.
Run: python3 tools/region/build.py"""
import glob
import os
import runpy
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mapkit  # noqa: E402

for f in sorted(glob.glob(os.path.join(HERE, 'maps', '*.py'))):
    runpy.run_path(f, run_name='__build__')
mapkit.check()
import regionmap  # noqa: E402
regionmap.build()
