# AI mood-board images (Cloudflare Worker)

The mood board's **AI images** tab lets visitors describe a room ("warm minimalist
Nairobi living room") and get an OpenAI-generated concept image on their board.
The studio sees every image at **/studio/mood-images**, and images sent with a
consultation show on that inquiry.

The OpenAI key must never be in the website's code (anyone could copy it and
spend your money), and Firebase's free Spark plan has no server functions. So
this small Cloudflare Worker holds the key and calls OpenAI for the site.

Without it, the tab still works: it writes a ready-made prompt the visitor can
copy or open straight in ChatGPT.

## Cost

* Cloudflare Workers + KV: free plan is plenty.
* OpenAI: pay-as-you-go. With the defaults (`gpt-image-1-mini`, quality `low`)
  an image costs roughly **US$0.005–0.01**. The caps below (5 per visitor per day,
  60 per day for the whole site) limit the worst case to about **US$0.60/day**.
  Also set a monthly budget limit in OpenAI → Settings → Limits.

## Set up (about 10 minutes)

1. OpenAI: create an API key at https://platform.openai.com/api-keys and add a
   few dollars of credit under Billing. Image models may ask you to verify your
   organisation first (Settings → Organization → Verify).
2. Cloudflare: create a free account at https://dash.cloudflare.com.
3. On your computer, in this folder:

   ```sh
   npx wrangler login
   npx wrangler kv namespace create LIMITS      # copy the id into wrangler.toml
   npx wrangler secret put OPENAI_API_KEY        # paste the key when asked
   npx wrangler deploy                           # prints https://isoe-mood-images.<you>.workers.dev
   ```

4. GitHub → repository → Settings → Secrets and variables → Actions → **Variables**:
   add `VITE_AI_IMAGE_URL` = the address from step 3 (no trailing slash).
5. Re-run the deploy workflow (or push to main). The tab now says
   **Generate image**.

## Settings (wrangler.toml `[vars]`)

| Name | Default | What it does |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | the site + localhost | Only these websites may call the worker. Add a custom domain here. |
| `OPENAI_IMAGE_MODEL` | `gpt-image-1-mini` | `gpt-image-1` is sharper but about 4× the price. |
| `IMAGE_QUALITY` | `low` | `medium` / `high` cost more. |
| `PER_VISITOR_DAILY` | `5` | Images per visitor (IP address, stored only as a short hash) per day. |
| `SITE_DAILY` | `60` | Hard cap for the whole site per day. |

Safety: prompts are 4–300 characters, a short block list catches obvious misuse,
OpenAI's own moderation runs on every request, and every prompt is wrapped as an
interior-design photo with no people, text or logos.
