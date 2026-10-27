# Setting up accounts and billing (Phase 3)

Everything below is free. Nothing here charges real money: Stripe stays in a sandbox until you choose otherwise. The code for all of this already exists and is switched off until these keys are present, so adding them is the only thing standing between the site and real sign-in.

Paste each key into `.env.local` (copy `.env.example` first if you have not). Never paste keys into chat or commit them; `.env.local` is already git-ignored. When a step is done, tell me which one, and I will test it end to end.

## 1. Supabase (accounts and saved history), about 15 minutes

1. Sign in at supabase.com and create a new project. Pick the region closest to your first users and set a database password you will not need again.
2. Open **SQL Editor**, paste the whole of `supabase/migrations/20261026000000_init.sql`, and run it. It should finish with "Success".
3. Open **Project Settings, API** (or "API Keys") and copy three things into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` is the project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is the publishable (anon) key.
   - `SUPABASE_SERVICE_ROLE_KEY` is the secret key. It bypasses every security rule, so it must stay in `.env.local` and never get a `NEXT_PUBLIC_` prefix.
4. Open **Authentication, URL Configuration**. Set **Site URL** to `http://localhost:3100` for now, and add `http://localhost:3100/auth/callback` under **Redirect URLs**. When you have a real domain, add it in both places too.
5. Optional, for a "Continue with Google" button: enable the Google provider in **Authentication, Sign In / Providers**, then add `NEXT_PUBLIC_SUPABASE_GOOGLE=1`.
6. Restart the dev server. The login page should now offer a real sign-in instead of "Accounts are not open yet".

Free-tier note: Supabase pauses a free project after about a week without activity. It wakes up from the dashboard, and your data is kept.

## 2. Stripe sandbox (subscriptions), about 20 minutes

1. Create an account at stripe.com and switch to **Sandbox** (test mode). Stay there.
2. **Product catalogue**: create two Products, **Creator** and **Pro**, each with one recurring monthly price. The numbers in the app are launch estimates ($12 and $29); use those or your own, you can change them later. Copy each `price_...` ID into:
   - `STRIPE_PRICE_CREATOR`
   - `STRIPE_PRICE_PRO`
3. **Developers, API keys**: create a **restricted key** (`rk_...`) that can write Checkout Sessions, Customers and Customer Portal sessions, and read Subscriptions. Put it in `STRIPE_SECRET_KEY`. A restricted key limits the damage if it ever leaks.
4. **Customer portal**: in Settings, Billing, Customer portal, switch it on and allow cancelling and changing plan.
5. **Webhook**: for local testing, install the Stripe CLI and run `stripe listen --forward-to localhost:3100/api/stripe/webhook`. It prints a signing secret starting `whsec_`; put it in `STRIPE_WEBHOOK_SECRET`. The events the app listens for are listed in `.env.example`.
6. Restart the dev server. Test with card `4242 4242 4242 4242`, any future date, any CVC. Use `4000 0000 0000 0341` to see a failed renewal.

## 3. Groq (audio and video uploads, Phase 4), about 5 minutes

1. Create a free account at console.groq.com and make an API key.
2. Put it in `.env.local` as `GROQ_API_KEY`. (The code that reads it arrives with Phase 4, so nothing breaks if you add it early.)
3. The free tier is reported to allow roughly eight hours of audio a day and 25 MB per file. Those figures come from third-party pages; check the **Limits** page in your Groq console for your real numbers.

## 4. Before the first real customer (Phase 6)

These cost money or need a decision, so they wait for you:

- **Hosting.** Vercel Hobby forbids commercial use. Choose Vercel Pro, or ask me to test a Cloudflare build first.
- **A domain**, about $10 to $15 a year.
- **Switch Gemini to its paid tier** before customers' transcripts go through it, for two reasons. First, the privacy page says their text is sent to Google, and Google's free tier may use submissions to improve its products; the paid tier does not. Second, **the free tier allows only 20 requests a day on the writing model** (the log said `limit: 20 ... per day ... Free Tier`), and one full generation uses five, so the free tier supports about four full runs a day for everyone combined. A free plan with three videos a month per person cannot be served from that. Paid pricing for these Flash models is per million tokens, so a run costs a small fraction of a cent to a few cents; check Google's pricing page for the current figure before you set prices.
- **A lawyer's read** of `/privacy` and `/terms` once accounts, payments and uploads exist.
- **Stripe live mode** only after the sandbox flow has worked end to end.
