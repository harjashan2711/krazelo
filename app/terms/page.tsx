import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/LegalPage";
import { PRODUCT_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Terms", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="26 October 2026">
      <p>These terms cover using {PRODUCT_NAME}. By using it you agree to them.</p>

      <h2>Use it for your own content</h2>
      <p>
        Use {PRODUCT_NAME} on videos and transcripts you made, or have the right to adapt. You are responsible for having
        that right, and for following the rules of YouTube, X, LinkedIn and anywhere else you publish.
      </p>

      <h2>You own the posts</h2>
      <p>
        The posts you generate are yours to edit and publish. {PRODUCT_NAME} does not claim ownership of them or of what
        you paste in.
      </p>

      <h2>Check before you post</h2>
      <p>
        Posts are written by AI. They can contain mistakes, misheard names or wrong numbers. {PRODUCT_NAME} checks quotes
        against the transcript and flags what it can, but it cannot promise that a post is accurate. Read every post
        before you publish it.
      </p>

      <h2>Fair use</h2>
      <ul>
        <li>Do not use the service to harass people, or to produce spam or content that breaks the law.</li>
        <li>Do not try to overload it or get around its limits.</li>
        <li>Limits apply per person per minute and may change, especially while the service runs on free capacity.</li>
      </ul>

      <h2>Availability</h2>
      <p>
        The service is provided as it is. It depends on third-party AI models that are sometimes slow or unavailable,
        so it may fail or run slowly without notice. Paid plans, when they open, will state their own commitments.
      </p>

      <h2>Changes</h2>
      <p>These terms may change. The date at the top shows the latest version.</p>
    </LegalPage>
  );
}
