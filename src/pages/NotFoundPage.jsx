import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="page-card">
      <h2>Page Not Found</h2>
      <p>The route does not exist yet.</p>
      <p>
        Return to <Link to="/">Dashboard</Link>.
      </p>
    </section>
  )
}
