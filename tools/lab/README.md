# Gniazdo LAB image tools

Gniazdo LAB itself is made in the gniazdolab repo (tomchocho/gniazdolab, branch eva-ui, folder
`strona/gniazdolab/`). `python3 scripts/sync-lab.py` copies it into this site's `lab/`, so don't edit `lab/` here.

These scripts made some of its pictures and moved here from the old `lab/tools/`:

- `snowtop.py`: the snow seen from above behind the hero (`snow-top-wide.webp`, `snow-top-tall.webp`):
  fine granular crust, wind drifts, real rocks from `rocks/`, long shadows of spruces outside the frame.
  The rock cluster in the middle was later taken out, so leave out `rock_cluster.png` when re-rendering:
  `python3 tools/lab/snowtop.py out.png 2400 1500 3 "tools/lab/rocks/rock_a.png:0.975:0.70:0.08:1"` (numpy, opencv-python)
- `cutgear.py`: cut the gear flat-lay out of the blue photo (`gear.webp`)
