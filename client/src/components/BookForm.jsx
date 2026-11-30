import { useState } from 'react';

const genres = [ 'fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other' ];

export default function BookForm({ book, authors = [], onSubmit, onCancel }) {
  const [title, setTitle] = useState(book?.title ?? '');
  const [author, setAuthor] = useState(book?.author?.id ?? '');
  const [year, setYear] = useState(book?.year ?? '');
  const [genre, setGenre] = useState(book?.genre ?? 'other');
  const [read, setRead] = useState(book?.read ?? false);
  const [rating, setRating] = useState(book?.rating ?? '');
  const [tags, setTags] = useState(book?.tags?.join(', ') ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [details, setDetails] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();

    setSubmitting(true);
    setError('');
    setDetails({});

    try {
      await onSubmit({ title, author, year: Number(year), genre, read, rating: read && rating !== '' ? Number(rating) : null, tags: tags.split(',') .map(tag => tag.trim()) .filter(Boolean) });
      if (!book) { setTitle(''); setAuthor(''); setYear(''); setGenre('other'); setRead(false); setRating(''); setTags(''); } } catch (err) {
      setError(err.message);
      setDetails(err.details ?? {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>{book ? 'Edit Book' : 'Add Book'}</h2>

      <div>
        <label>
          Title:
          <input value={title} onChange={e => setTitle(e.target.value)} required maxLength={100} />
        </label>
      </div>

      <div>
        <label>
          Author:
          <select value={author} onChange={e => setAuthor(e.target.value)} required >
            <option value="">Select author</option>

            {authors.map(item => ( <option key={item.id} value={item.id}> {item.name} </option> ))}
          </select>
        </label>
      </div>

      <div>
        <label>
          Year:
          <input type="number" value={year} onChange={e => setYear(e.target.value)} min={1000} max={new Date().getFullYear()} required />
        </label>
      </div>

      <div>
        <label>
          Genre:
          <select value={genre} onChange={e => setGenre(e.target.value)} >
            {genres.map(item => ( <option key={item} value={item}> {item} </option> ))}
          </select>
        </label>
      </div>

      <div>
        <label>
          <input type="checkbox" checked={read} onChange={e => { setRead(e.target.checked); if (!e.target.checked) { setRating(''); } }} />
          Read
        </label>
      </div>

      <div>
        <label>
          Rating:
          <select value={rating} disabled={!read} onChange={e => setRating(e.target.value)} >
            <option value="">No rating</option>

            {[1, 2, 3, 4, 5].map(value => ( <option key={value} value={value}> {value} </option> ))}
          </select>
        </label>
      </div>

      <div>
        <label>
          Tags:
          <input value={tags} onChange={e => setTags(e.target.value)} placeholder="classic, adventure" />
        </label>
      </div>

      {error && ( <p role="alert" style={{ color: 'red' }}> {error} </p> )}

      {Object.entries(details).map(([field, message]) => ( <p key={field} style={{ color: 'red' }}> {field}: {message} </p> ))}

      <button type="submit" disabled={submitting || authors.length === 0} > {submitting ? 'Saving...' : book ? 'Save' : 'Add Book'} </button>

      {book && ( <button type="button" onClick={onCancel} disabled={submitting} > Cancel </button> )}
    </form>
  );
}