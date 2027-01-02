# LinkedIn banner and link preview

"Full-stack engineer. Agents included." The agents are batteries, and one of them is flat.

- **On LinkedIn** the others are bringing the cable over from the profile photo, and the plug is nearly in.
- **On the site's link preview** it is in, and he is up.
- **On the site itself** the crew is made of blocks, and the visitor's scroll plugs it in (`crew` in `src/components/homepage/landing/shapes.ts`).

Both pictures come from one scene, and nothing here is part of the site's build.

![The banner with the profile photo in place](preview.png)

- `banner.jpg`: the cover image, 3168x792, twice the size LinkedIn asks for.
- `profile-photo.jpg`: the matching profile photo, already cropped.
- `../public/og-image.png`: the link preview, 1200x630.

## Render them again

Blender comes from pip, so there is no app to install. Each picture takes well under a minute on an M3 Max.

```sh
cd linkedin
python3.13 -m venv venv && venv/bin/pip install bpy pillow numpy
mkdir -p out
venv/bin/python scene.py banner out/banner.exr 100 160    # percent of full size, samples; 50 48 for a quick draft
venv/bin/python finish.py banner out/banner.exr banner.jpg --guide
venv/bin/python scene.py card out/card.exr 100 256
venv/bin/python finish.py card out/card.exr ../public/og-image.png
```

- Who is where, and what they are up to: `banner()` and `card()` in `scene.py`.
- The batteries: `agent()` is a round cell of any shape, `nine()` a 9-volt, `coin()` a coin cell. Colors are in `SKINS`, faces in `face()`.
- Words and their positions: the end of `finish.py`.
- After changing the link preview, raise the `?v=` in `src/components/seo/Seo.tsx`, and check the alt text there.

## Where the photo goes

LinkedIn shows the banner at 4:1 and the photo at a fixed 152 px, 28 px in from the left, so the photo covers 19% of a wide banner and 40% of a narrow one (measured January 1, 2027, on banners 375 to 792 px wide, in a desktop browser). The cable ends at a small T mark (`PLUG`) that the photo covers at all of those sizes, so it looks plugged into the photo. Anywhere the photo sits differently, the mark shows instead.

Keep words and anything that matters clear of the lower left. `--guide` draws the photo there.

The fonts are Space Grotesk and JetBrains Mono, both under the Open Font License (`fonts/`).
