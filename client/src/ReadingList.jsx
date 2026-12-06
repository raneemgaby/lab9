import { useEffect, useState } from 'react';
import * as api from './api/books.js';
import * as authorsApi from './api/authors.js';
import FilterBar from './components/FilterBar.jsx';
import BookList from './components/BookList.jsx';
import BookForm from './components/BookForm.jsx';
import StatsPanel from './components/StatsPanel.jsx';
import AuthorForm from './components/AuthorForm.jsx';
import Pagination from './components/Pagination.jsx';

const initialFilters = { q: '', genre: '', read: '', author: '', tag: '', sort: 'createdAt', order: 'asc', page: 1, limit: 10 };

export default function ReadingList({ user }) {
  const [filters, setFilters] = useState(initialFilters);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState('');
  const [editingBook, setEditingBook] = useState(null);
  const [actionError, setActionError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [authorsError, setAuthorsError] = useState('');

  const isAdmin = user?.role === 'admin';

  function refresh() {
    setReloadCount(count => count + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');

    api.fetchBooks(filters, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max( 1, Math.ceil(result.total / filters.limit) );
        if (filters.page > lastPage) {
          setFilters(previous => ({ ...previous, page: lastPage }));
          return;
        }
        setBooks(result.data);
        setTotal(result.total);
        setLoading(false);
      })
      .catch(err => {
        if (api.isAbortError(err)) return;
        setLoadError(err.message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [filters, reloadCount]);

  useEffect(() => {
    const controller = new AbortController();
    setStatsError('');
    api.fetchStats(controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setStats(result);
        }
      })
      .catch(err => {
        if (api.isAbortError(err)) return;
        setStatsError(err.message);
      });

    return () => controller.abort();
  }, [reloadCount]);

  useEffect(() => {
    const controller = new AbortController();
    setAuthorsError('');
    authorsApi.fetchAuthors(controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setAuthors(result);
        }
      })
      .catch(err => {
        if (api.isAbortError(err)) return;
        setAuthorsError(err.message);
      });

    return () => controller.abort();
  }, [reloadCount]);

  async function handleCreate(book) {
    await api.createBook(book);
    setActionError('');
    refresh();
  }

  async function handleReplace(book) {
    await api.replaceBook(editingBook.id, book);
    setActionError('');
    setEditingBook(null);
    refresh();
  }

  async function handlePatch(id, changes) {
    await api.patchBook(id, changes);
    setActionError('');
    refresh();
  }

  async function handleToggleRead(book) {
    try {
      await handlePatch(book.id, { read: !book.read, rating: book.read ? null : book.rating });
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteBook(id);
      setActionError('');
      if (editingBook !== null && editingBook.id === id) {
        setEditingBook(null);
      }
      refresh();
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <div className="app">
      <h1>Reading List</h1>

      <section>
        <h2>Statistics</h2>
        {statsError ? ( <p role="alert" style={{ color: 'red' }}> {statsError} </p> ) : ( <StatsPanel stats={stats} /> )}
      </section>

      {isAdmin && ( <AuthorForm authors={authors} onChange={refresh} /> )}

      <section>
        <BookForm key={editingBook === null ? 'new' : editingBook.id} book={editingBook} authors={authors} onSubmit={ editingBook === null ? handleCreate : handleReplace } onCancel={() => setEditingBook(null)} />
        {authorsError && ( <p role="alert" style={{ color: 'red' }}> {authorsError} </p> )}
      </section>

      <section>
        <h2>Books</h2>
        <FilterBar filters={filters} authors={authors} onChange={setFilters} />
        {actionError && ( <p className="error" role="alert"> {actionError} </p> )}

        {loading ? ( <p>Loading books...</p> ) : loadError ? ( <div> <p role="alert" style={{ color: 'red' }}> {loadError} </p>
            <button onClick={refresh}> Retry </button>
          </div>
        ) : ( <BookList books={books} onEdit={setEditingBook} onDelete={handleDelete} onToggleRead={handleToggleRead} />
        )}

        {!loading && !loadError && ( <Pagination page={filters.page} limit={filters.limit} total={total} onChange={changes => setFilters(previous => ({ ...previous, ...changes })) } /> )}
      </section>
    </div>
  );
}


