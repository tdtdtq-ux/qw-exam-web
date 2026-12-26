# QWApps Official Website (`qwapps.fyi`)

Static official website (`/`), Support & Contact Form (`/contact/`), Privacy Policy (`/privacy/`), and Terms of Service (`/terms/`) for **QWApps** — operated by **Beijing qingwen Technology Co., Ltd.**

Deployed on **Cloudflare Pages** at `https://qwapps.fyi`. The `/contact/` page submits directly to `POST https://api.qwapps.fyi/v1/public/contact` and includes the app slug and diagnostic fields supplied by the mobile app. New contact links use `?app=<slug>&category=<topic>` with account details in the URL fragment. Legacy query links are still accepted. The page chooses the support endpoint by host, with localhost using port 8080. Links cannot override the destination.
