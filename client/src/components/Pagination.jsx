export default function Pagination({ page, limit, total, onChange }) {
  const totalPages = Math.max( 1, Math.ceil(total / limit) );

  return (
    <div className="pagination">
      <p>Total matching books: {total}</p>

      <label>
        Books per page:

        <select value={limit} onChange={e => onChange({ page: 1, limit: Number(e.target.value) })} >
          <option value={2}>2</option>
          <option value={5}>5</option>
          <option value={10}>10</option>
          <option value={20}>20</option>
          <option value={50}>50</option>
        </select>
      </label>

      <button disabled={page <= 1} onClick={() => onChange({ page: page - 1 })} > Previous </button>

      <span>
        Page {page} of {totalPages}
      </span>

      <button disabled={page >= totalPages} onClick={() => onChange({ page: page + 1 })} > Next </button>
    </div>
  );
}