import type { Metadata } from 'next';
import { LegalPage } from '../legal/LegalPage';
import { LEGAL } from '../legal/legal-config';

export const metadata: Metadata = { title: 'Terms of Use | Leogix AI' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use">
      <p>
        These terms govern your use of Leogix AI, operated by {LEGAL.companyName}. By using the service you agree to them.
      </p>

      <h2>Using Leogix AI</h2>
      <ul>
        <li>You must be at least 13 years old (or the minimum age in your country).</li>
        <li>Keep your login secure; you are responsible for activity on your account.</li>
        <li>
          Don&apos;t use the service for anything illegal or harmful, to harass others, to generate malware, or to try to
          break, overload or bypass the service&apos;s limits and security.
        </li>
      </ul>

      <h2>AI output</h2>
      <p>
        Replies are generated automatically by AI models and can be wrong, incomplete or out of date. Check important
        information, and don&apos;t rely on Leogix AI for medical, legal, financial or other professional advice. You are
        responsible for how you use the output.
      </p>

      <h2>Your content</h2>
      <p>
        You keep the rights to what you send. You give us permission to process it to provide the service, as described in
        the <a href="/privacy" className="underline">Privacy Policy</a>, including sending it to AI model providers.
      </p>

      <h2>Limits and plans</h2>
      <p>
        Free and guest use have daily message limits. Paid plans, when offered, are described at purchase. We may change
        limits, models and features to keep the service reliable and affordable.
      </p>

      <h2>Availability</h2>
      <p>
        The service is provided &quot;as is&quot;. We aim for high availability but don&apos;t guarantee uninterrupted
        service. To the extent permitted by law, our liability is limited to the amount you paid us in the 12 months before
        a claim.
      </p>

      <h2>Ending use</h2>
      <p>
        You can delete your account at any time from Settings. We may suspend accounts that break these terms.
      </p>

      <h2>Changes and law</h2>
      <p>
        We may update these terms; continued use means you accept the updated version. These terms are governed by the laws
        of {LEGAL.jurisdiction}.
      </p>

      <h2>Contact</h2>
      <p>{LEGAL.contactEmail}</p>
    </LegalPage>
  );
}
