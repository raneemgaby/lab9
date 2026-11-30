export default function StatsPanel({ stats }) {
  if (!stats) {
    return <p>Statistics unavailable.</p>;
  }

  return (
    <section>
      <h2>Reading Statistics</h2>

      <p>Total books: {stats.total}</p>
      <p>Read books: {stats.read}</p>
      <p>Unread books: {stats.unread}</p>
      <p>Average rating: {stats.averageRating ?? 'N/A'}</p>

      <h3>Books by genre</h3>

      <ul>
        {Object.entries(stats.byGenre ?? {}).map( ([genre, count]) => ( <li key={genre}> {genre}: {count} </li> ) )}
      </ul>
    </section>
  );
}