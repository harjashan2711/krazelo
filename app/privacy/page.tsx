import { PRODUCT_NAME } from "@/lib/site";
import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/LegalPage";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="26 October 2026">
      <p>
        This page explains what {PRODUCT_NAME} does with your data today. It describes how the product actually works,
        not a wish list, and it will be updated before anything changes.
      </p>

      <h2>What you give us</h2>
      <ul>
        <li>YouTube links and any transcript you paste.</li>
        <li>Optional writing samples you add so posts can match your voice.</li>
        <li>The posts you generate and the edits you make to them.</li>
      </ul>

      <h2>Where it goes</h2>
      <ul>
        <li>
          Transcripts and voice samples are sent to Google&apos;s Gemini API so that it can write your posts. Google
          processes them under its own terms. On the free tier Google may use API data to improve its products, so do
          not paste anything confidential.
        </li>
        <li>
          When a video has no captions, its public YouTube link is sent to the Gemini API so the audio can be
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

      <h2>Accounts and payments</h2>
      <p>
        Accounts and paid plans are not open yet. When they open, this page will say what is stored on our servers, and
        card details will be handled by Stripe, never by {PRODUCT_NAME}.
      </p>

      <h2>Cookies and tracking</h2>
      <p>
        {PRODUCT_NAME} sets no tracking cookies and runs no advertising. It stores your theme choice in local storage so
        the page does not flash the wrong theme.
      </p>

      <h2>Your choices</h2>
      <p>
        You can delete anything saved in the studio at any time. Because there are no accounts yet, there is nothing
        for us to delete on our side. If that changes you will be able to export and delete your account data.
      </p>
    </LegalPage>
  );
}
