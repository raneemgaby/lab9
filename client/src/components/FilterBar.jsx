const genres = [ 'fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other' ];

export default function FilterBar({ filters, authors = [], onChange }) {
  function updateFilter(field, value) {
    onChange({ ...filters, [field]: value, page: 1 });
  }

  return (
    <section>
      <h2>Filter Books</h2>

      <label>
        Search:
        <input value={filters.q ?? ''} onChange={e => updateFilter('q', e.target.value)} placeholder="Search by title" />
      </label>

      <label>
        Genre:
        <select value={filters.genre ?? ''} onChange={e => updateFilter('genre', e.target.value)} >
          <option value="">All genres</option>
          {genres.map(genre => ( <option key={genre} value={genre}> {genre} </option> ))}
        </select>
      </label>

      <label>
        Author:
        <select value={filters.author ?? ''} onChange={e => updateFilter('author', e.target.value)}>
          <option value="">All authors</option>
          {authors.map(author => ( <option key={author.id} value={author.id}> {author.name} </option> ))}
        </select>
      </label>

      <label>
        Status:
        <select value={filters.read ?? ''} onChange={e => updateFilter('read', e.target.value)} >
          <option value="">All books</option>
          <option value="true">Read</option>
          <option value="false">Unread</option>
        </select>
      </label>

      <label>
        Tag:
        <input value={filters.tag ?? ''} onChange={e => updateFilter('tag', e.target.value)} placeholder="Enter tag" />
      </label>

      <label>
        Sort by:
        <select value={filters.sort ?? 'createdAt'} onChange={e => updateFilter('sort', e.target.value)} >
          <option value="createdAt">Date added</option>
          <option value="title">Title</option>
          <option value="year">Year</option>
          <option value="rating">Rating</option>
        </select>
      </label>

      <label>
        Order:
        <select value={filters.order ?? 'asc'} onChange={e => updateFilter('order', e.target.value)} >
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </label>

      <button type="button" onClick={() => onChange({ q: '', genre: '', author: '', read: '', tag: '', sort: 'createdAt', order: 'asc', page: 1, limit: filters.limit ?? 10 })} > Clear Filters </button>
    </section>
  );
}