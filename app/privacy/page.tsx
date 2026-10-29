import { PRODUCT_NAME } from "@/lib/site";
import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/LegalPage";

export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="29 October 2026">
      <p>
        This page explains what {PRODUCT_NAME} does with your data today. It describes how the product actually works,
        not a wish list, and it will be updated before anything changes.
      </p>

      <h2>What you give us</h2>
      <ul>
        <li>YouTube links and any transcript you paste.</li>
        <li>Optional writing samples you add so posts can match your voice.</li>
        <li>The posts you generate and the edits you make to them.</li>
        <li>If you sign in: your email address, plus your name and profile picture if you use Google.</li>
      </ul>

      <h2>Where it goes</h2>
      <ul>
        <li>
          Transcripts and voice samples go to an AI model so it can write your posts. That is Google&apos;s Gemini
          API, or Groq when we use it as the writer. If one is unavailable, the other may finish the job. Each processes
          your text under its own terms. Google may use free-tier API data to improve its products, so do not paste
          anything confidential.
        </li>
        <li>
          When a video has no captions, its public YouTube link goes to the Gemini API so the audio can be
          transcribed.
        </li>
        <li>
          Our server keeps a transcript in memory for a few hours so repeat requests are fast. It is not written to a
          database.
        </li>
      </ul>

      <h2>What stays on your device</h2>
      <p>
        Your saved posts, voices and preferences are stored in your browser&apos;s local storage on this device. We do
        not receive them. Clearing your browser data, or using the Clear all history button, removes them.
      </p>

      <h2>Share links</h2>
      <p>
        The Share button builds a link that carries the posts inside the link itself, in the part after the # sign.
        Browsers do not send that part to any server, so {PRODUCT_NAME} never receives or stores a shared set. Anyone who
        has the link can read the posts, and a link cannot be taken back once it has been sent. The transcript is not
        included.
      </p>

      <h2>Accounts</h2>
      <p>
        Signing in is optional. You can sign in with a link sent to your email, or with Google. Supabase runs sign-in
        and our database. While you are signed in we store:
      </p>
      <ul>
        <li>your email address and plan,</li>
        <li>a count of the sets of posts you generate, so plan limits can apply,</li>
        <li>
          your saved sets (posts, edits and the transcript excerpt kept with them), so they appear on your other
          devices.
        </li>
      </ul>
      <p>If you stay signed out, nothing you make is stored on our servers.</p>

      <h2>Payments</h2>
      <p>
        Paid plans are not open yet. When they open, payments will be handled by Dodo Payments. Your card details will
        go to Dodo, never to {PRODUCT_NAME}.
      </p>

      <h2>Cookies and tracking</h2>
      <p>
        {PRODUCT_NAME} sets no tracking cookies and runs no advertising. If you sign in, Supabase sets cookies that keep
        you signed in. Your theme choice is stored in local storage so the page does not flash the wrong theme.
      </p>

      <h2>Your choices</h2>
      <p>
        You can delete any saved set in the studio at any time. If you are signed in, it is deleted from your account
        too.
      </p>
    </LegalPage>
  );
}
