export default function BookList({books = [], onEdit, onDelete, onToggleRead }) {
  if (books.length === 0) {
    return <p>No books found.</p>;
  }

  return (
    <section>
      <h2>Books</h2>

      {books.map(book => (
        <article key={book.id}>
          <h3>{book.title}</h3>

          <p>Author: {book.author?.name ?? 'Unknown'}</p>
          <p>Year: {book.year}</p>
          <p>Genre: {book.genre}</p>
          <p>Status: {book.read ? 'Read' : 'Unread'}</p>
          <p>Rating: {book.rating ?? 'Not rated'}</p>

          <p> Tags: {book.tags?.length ? book.tags.join(', ') : 'No tags'} </p>

          <button onClick={() => onEdit(book)}> Edit </button>
          <button onClick={() => onToggleRead(book)}> {book.read ? 'Mark unread' : 'Mark read'} </button>
          <button onClick={() => onDelete(book.id)}> Delete </button>

          <hr />
        </article>
      ))}
      
    </section>
  );
}