import type { Metadata } from 'next';
import { LegalPage } from '../legal/LegalPage';
import { LEGAL } from '../legal/legal-config';

export const metadata: Metadata = { title: 'Privacy Policy | Leogix AI' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what {LEGAL.companyName} (&quot;Leogix&quot;, &quot;we&quot;) collects when you use Leogix AI,
        why, and the choices you have.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account details</strong>: your email, name, and either a securely hashed password or your Google account
          identifier and profile photo if you sign in with Google.
        </li>
        <li>
          <strong>Conversations</strong>: if you are signed in, your messages and the AI&apos;s replies are stored so you can
          see your chat history. Guest (signed-out) chats are not stored on our servers.
        </li>
        <li>
          <strong>Usage records</strong>: for each AI request we record which model answered, token counts, cost, timing and
          errors. These records do not contain the text of your messages.
        </li>
        <li>
          <strong>Limits and security</strong>: to enforce daily message limits for guests we keep a one-way (hashed) value
          derived from your IP address, never the IP itself. Rate limiting uses your IP address in memory.
        </li>
      </ul>

      <h2>How your messages are processed</h2>
      <p>
        To generate answers, your message and recent conversation are sent to AI model providers through OpenRouter. The
        model used depends on your request. These providers process the content to produce a reply under their own terms
        and privacy policies. Do not share sensitive personal data you would not want processed this way.
      </p>

      <h2>Service providers</h2>
      <ul>
        <li>OpenRouter and the AI model providers it routes to (generating replies)</li>
        <li>Supabase (database hosting)</li>
        <li>Google (optional sign-in)</li>
        <li>Our email provider (password reset and verification emails)</li>
        <li>Our hosting providers (running the website and servers)</li>
      </ul>

      <h2>How long we keep data</h2>
      <p>
        Account data and conversations are kept until you delete a conversation or your account. Usage records are kept
        for cost accounting; when you delete your account they are unlinked from you. Guest message counters are deleted
        after about a week.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>Delete individual conversations from the sidebar at any time.</li>
        <li>Delete your account and all its conversations from Settings. This cannot be undone.</li>
        <li>Sign out of all devices from Settings.</li>
        <li>
          Contact us at {LEGAL.contactEmail} to access or correct your data, or with any privacy question.
        </li>
      </ul>

      <h2>Cookies</h2>
      <p>
        We use one essential cookie to keep you signed in. Your browser also stores a few preferences (such as light or dark
        theme) locally. We do not use advertising cookies.
      </p>

      <h2>Children</h2>
      <p>Leogix AI is not intended for children under 13 (or the minimum age in your country).</p>

      <h2>Changes</h2>
      <p>We will update this page when our practices change, and revise the date above.</p>

      <h2>Contact</h2>
      <p>
        {LEGAL.companyName}, {LEGAL.jurisdiction}. Email: {LEGAL.contactEmail}
      </p>
    </LegalPage>
  );
}
