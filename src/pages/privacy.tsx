export function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="mb-6 text-3xl font-bold">Privacy Policy</h1>

      <p className="mb-4 text-gray-700">
        This policy explains what data <strong>Portal</strong> processes, why it is processed, and the controls
        available to users.
      </p>

      <p className="mb-6 text-gray-700">
        <strong>Disclaimer:</strong> Portal is developed and maintained by BSO.
      </p>

      <h2 className="mb-4 mt-8 text-2xl font-semibold">1. Information We Collect</h2>
      <ul className="mb-6 list-inside list-disc space-y-2 text-gray-700">
        <li>Content you submit: username, portal name, links, and optional metadata.</li>
        <li>Operational data: server logs and technical diagnostics needed for reliability and security.</li>
      </ul>

      <h2 className="mb-4 text-2xl font-semibold">2. How We Use Your Data</h2>
      <ul className="mb-6 list-inside list-disc space-y-2 text-gray-700">
        <li>To provide the core service, including publishing and serving your portal.</li>
        <li>To protect the service against abuse, fraud, and unauthorized access.</li>
        <li>To improve performance, including temporary caching and analytics of system health.</li>
      </ul>

      <h2 className="mb-4 text-2xl font-semibold">3. Data Sharing and Processors</h2>
      <ul className="mb-6 list-inside list-disc space-y-2 text-gray-700">
        <li>We do not sell personal data.</li>
        <li>Data may be processed by infrastructure providers strictly to operate the service.</li>
      </ul>

      <h2 className="mb-4 text-2xl font-semibold">4. Data Retention</h2>
      <p className="mb-6 text-gray-700">
        Data is retained only as long as required for service operation, security, and legal compliance. Data can be
        removed on verified request when applicable.
      </p>

      <h2 className="mb-4 text-2xl font-semibold">5. Security</h2>
      <p className="mb-6 text-gray-700">
        We apply reasonable technical and organizational safeguards. No internet service can be guaranteed 100%
        secure, so users should avoid storing highly sensitive information in portal content.
      </p>

      <h2 className="mb-4 text-2xl font-semibold">6. Policy Updates</h2>
      <p className="text-gray-700">
        This policy may be updated over time. Material changes will be reflected on this page with an updated
        effective date.
      </p>
    </main>
  )
}
