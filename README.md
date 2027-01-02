# [www.trevorleeman.com](https://www.trevorleeman.com)

Full-stack engineer. Agents included.

My portfolio website, built with React, Next.js, TypeScript, Three.js, and Tailwind CSS. Scroll to plug in the battery.

## Run

```sh
mise install       # node 24, pnpm 12
pnpm install
mise run dev       # http://localhost:3333
mise run check     # lint, type-check and build, as a deploy does
```

## Deploy

`next build` exports static files, and the `Dockerfile` serves them with Caddy. My US East server's Coolify builds and deploys every push to `main`, through a webhook on this repo. If a build fails, the running site stays up. Pull requests get the same build as a check.

trevorleeman.com, tlemur.com and www.tlemur.com redirect here, in the `Caddyfile`.

## Contact form and visits

`/api/*` goes to the inbox, a small server shared with leemansoftware.com ([its code and docs](https://github.com/TrevorLeeman/leemansoftware.com#messages-and-visits)). It saves each message and emails it to me, and passes visits to my own Umami, without cookies. To try the form locally, run `mise run inbox` in that repo beside `mise run dev` here.
