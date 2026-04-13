export function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="mb-6 text-3xl font-bold">About Portal</h1>

      <p className="mb-4 text-gray-700">
        <strong>Portal</strong> is a lightweight link-sharing tool designed for simplicity and speed. Whether
        you&apos;re organizing personal tools, curating resources for a team, or showcasing your projects, Portal helps
        you build a shareable page in seconds.
      </p>

      <p className="mb-6 text-gray-700">No sign-ups, no complications. Just you and your portal.</p>

      <p className="mb-8 text-gray-700">
        <strong>Disclaimer:</strong> Portal is developed and maintained by BSO.
      </p>

      <h2 className="mb-4 text-2xl font-semibold">What Can You Do?</h2>
      <ul className="mb-8 list-inside list-disc space-y-2 text-gray-700">
        <li>
          Create a <strong>custom portal</strong> using a unique URL like <code>/username/portalname</code>
        </li>
        <li>
          Add and manage <strong>links</strong> with titles, descriptions, and icons
        </li>
        <li>
          Make your portal <strong>public</strong> or <strong>private</strong> with a secret access key
        </li>
        <li>Share your personalized space easily with friends, teams, or online</li>
      </ul>
    </main>
  )
}
