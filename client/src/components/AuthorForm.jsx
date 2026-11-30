import { useState } from 'react';
import { createAuthor, deleteAuthor } from '../api/authors.js';

export default function AuthorForm({ authors, onChange }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [selectedAuthor, setSelectedAuthor] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [details, setDetails] = useState({});

  async function handleCreate(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setDetails({});

    try {
      const author = { name };
      if (born !== '') {
        author.born = Number(born);
      }
      await createAuthor(author);
      setName('');
      setBorn('');
      onChange();
    } catch (err) {
      setError(err.message);
      setDetails(err.details ?? {});
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!selectedAuthor) return;
    setPending(true);
    setError('');
    setDetails({});

    try {
      await deleteAuthor(selectedAuthor);
      setSelectedAuthor('');
      onChange();
    } catch (err) {
      setError(err.message);
      setDetails(err.details ?? {});
    } finally {
      setPending(false);
    }
  }

  return (
    <section>
      <h2>Manage Authors</h2>

      <form onSubmit={handleCreate}>
        <label>
          Author name:
          <input value={name} onChange={e => setName(e.target.value)} required maxLength={100} />
        </label>

        <label>
          Birth year:
          <input type="number" value={born} onChange={e => setBorn(e.target.value)} min={1000} max={new Date().getFullYear()} placeholder="Optional" />
        </label>

        <button type="submit" disabled={pending}>
          Add Author
        </button>
      </form>

      <div>
        <select value={selectedAuthor} onChange={e => setSelectedAuthor(e.target.value)} disabled={pending} >
          <option value="">Select author to delete</option>
          {authors.map(author => ( <option key={author.id} value={author.id}> {author.name} </option> ))}
        </select>
        <button type="button" onClick={handleDelete} disabled={pending || !selectedAuthor} > Delete Author </button>
      </div>

      {pending && <p>Processing request...</p>}

      {error && ( <p role="alert" style={{ color: 'red' }}> {error} </p> )}

      {Object.entries(details).map(([field, message]) => ( <p key={field} style={{ color: 'red' }}> {field}: {message} </p> ))}
    </section>
  );
}