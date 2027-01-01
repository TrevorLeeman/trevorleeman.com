# LinkedIn banner

A heartbeat starts behind the profile photo and grows, then runs on behind the parade that ends the story on the landing page. The people, the robots and the flag are the site's own blocks, read from `shapes.ts`. Nothing here is part of the site's build.

![The banner with the profile photo in place](preview.png)

- `banner.jpg`: the cover image, 3168x792, twice the size LinkedIn asks for.
- `profile-photo.jpg`: the matching profile photo, already cropped.

## Render it again

Blender comes from pip, so there is no app to install. A full render takes about 20 seconds on an M3 Max.

```sh
cd linkedin
python3.13 -m venv venv && venv/bin/pip install bpy pillow numpy
mkdir -p out && node blocks.mjs out/blocks.json    # needs the site's `pnpm install`
venv/bin/python scene.py out/banner.exr 100 192    # percent of full size, samples; 50 48 for a quick draft
venv/bin/python finish.py out/banner.exr banner.jpg --guide
```

- Headline, address and their positions: the end of `finish.py`.
- Where the parade stands, its size and its turn (`HX`, `HY`, `SIZE`, `TURN`), and the beats: `scene.py`.
- Who is in it: the parade in `shapes.ts`. Run `blocks.mjs` again after changing it.
- Keep words and people clear of the lower left, where LinkedIn puts the photo. `--guide` draws it.

The fonts are Space Grotesk and JetBrains Mono, both under the Open Font License (`fonts/`).
