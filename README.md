# [www.trevorleeman.com](https://www.trevorleeman.com)

My portfolio website, built with React, Next.js, TypeScript, and Tailwind CSS.

## Deploy

`next build` exports static files, and the `Dockerfile` serves them with Caddy. My US East server's Coolify builds and deploys every push to `main`, through a webhook on this repo. If a build fails, the running site stays up.
