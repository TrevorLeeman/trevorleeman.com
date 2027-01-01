# LinkedIn banner

A heartbeat starts behind the profile photo, each beat bigger than the last, and builds the block heart that stood on the landing page until January 2027, when the T mark took its place. Nothing here is part of the site's build.

![The banner with the profile photo in place](preview.png)

- `banner.jpg`: the cover image, 3168x792, twice the size LinkedIn asks for.
- `profile-photo.jpg`: the matching profile photo, already cropped.

## Render it again

Blender comes from pip, so there is no app to install. A full render takes about 20 seconds on an M3 Max.

```sh
cd linkedin
python3.13 -m venv venv && venv/bin/pip install bpy pillow numpy
venv/bin/python scene.py out/banner.exr 100 192    # percent of full size, samples; 50 48 for a quick draft
venv/bin/python finish.py out/banner.exr banner.jpg --guide
```

- Headline, address and their positions: the end of `finish.py`.
- Heart size and place (`HX`, `HZ`, `HS`), the beats, and how many blocks are flying (230): `scene.py`.
- Keep words and the heart clear of the lower left, where LinkedIn puts the photo. `--guide` draws it.

The fonts are Space Grotesk and JetBrains Mono, both under the Open Font License (`fonts/`).
