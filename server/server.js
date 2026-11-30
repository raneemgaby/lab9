import express from 'express';
import cors from 'cors';
import {listBooks,findBook,createBook,replaceBook,removeBook}from './bookStore.js';
import {parseId,parseListQuery,pickBookFields,validateBook,isPlainObject}from './validate.js';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const app = express();

app.use(cors({origin: CLIENT_ORIGIN,exposedHeaders: ['X-Total-Count']}));
app.use(express.json());

function isValidObjectId(id) {
  return mongoose.isObjectIdOrHexString(id);
}
function fail(status, message, details) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  throw error;
}
async function findAuthorById(id) {
  if (!isValidObjectId(id)) {
    fail(400, 'Invalid author ID');
  }

  const author = await Author.findById(id);

  if (!author) {
    fail(404, 'Author not found');
  }

  return author;
}

function pickAuthorFields(body) {
  if (!isPlainObject(body)) {
    fail(400, 'Request body must be a JSON object');
  }
  const fields = {};
  for (const key of ['name', 'born']) {
    if (Object.hasOwn(body, key)) {
      fields[key] = body[key];
    }
  }
  return fields;
}

app.get('/api/authors', async (req, res) => {
  const authors = await Author.find().sort({ name: 1 });
  res.json(authors);
});
app.get('/api/authors/:id', async (req, res) => {
  const author = await findAuthorById(req.params.id);

  res.json(author);
});
app.post('/api/authors', async (req, res) => {
  const fields = pickAuthorFields(req.body);
  const author = await Author.create(fields);
  res.status(201).location(`/api/authors/${author.id}`).json(author);
});
app.patch('/api/authors/:id', async (req, res) => {
  const author = await findAuthorById(req.params.id);
  const fields = pickAuthorFields(req.body);
  author.set(fields);
  await author.save();
  res.json(author);
});
app.delete('/api/authors/:id', async (req, res) => {
  const author = await findAuthorById(req.params.id);
  const hasBooks = await Book.exists({author: author._id});
  if (hasBooks) {
    fail(409, 'Cannot delete an author who still has books');
  }
  await author.deleteOne();
  res.status(204).end();
});

function compareBooks(sort, order) {
  const direction = order === 'desc' ? -1 : 1;
  return (a, b) => {
    if (sort === 'rating') {
      // Unrated books always go last, whatever the order.
      if (a.rating === null && b.rating === null) return a.id - b.id;
      if (a.rating === null) return 1;
      if (b.rating === null) return -1;
    }
    const diff =
      sort === 'title' || sort === 'author'
        ? a[sort].localeCompare(b[sort], undefined, { sensitivity: 'base' })
        : a[sort] - b[sort];
    return diff !== 0 ? diff * direction : a.id - b.id;
  };
}

app.get('/api/books', async (req, res) => {
  const { options, error } = parseListQuery(req.query);
  if (error) return res.status(400).json({ error });
  const all = await listBooks();
  const filtered = all.filter(
    (b) =>
      (options.genre === undefined || b.genre === options.genre) &&
      (options.read === undefined || b.read === options.read) &&
      (options.q === undefined ||
        b.title.toLowerCase().includes(options.q) ||
        b.author.toLowerCase().includes(options.q)),
  );
  const sorted = [...filtered].sort(compareBooks(options.sort, options.order)); // sort a copy
  const start = (options.page - 1) * options.limit;
  res.json(sorted.slice(start, start + options.limit));
});

app.get('/api/stats', async (req, res) => {
  const books = await listBooks();
  const read = books.filter((b) => b.read).length;
  const ratings = books.filter((b) => b.rating !== null).map((b) => b.rating);
  const sum = ratings.reduce((total, r) => total + r, 0);
  const byGenre = books.reduce(
    (counts, b) => ({ ...counts, [b.genre]: (counts[b.genre] ?? 0) + 1 }),
    {},
  );
  res.json({
    total: books.length,
    read,
    unread: books.length - read,
    averageRating: ratings.length > 0 ? Math.round((sum / ratings.length) * 100) / 100 : null,
    byGenre,
  });
});

app.get('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Book id must be a positive integer.' });
  const book = await findBook(id);
  if (!book) return res.status(404).json({ error: `Book ${id} not found.` });
  res.json(book);
});

app.post('/api/books', async (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  const { book: valid, error } = validateBook(pickBookFields(req.body));
  if (error) return res.status(400).json({ error });
  const result = await createBook(valid);
  if (result.conflict) {
    return res.status(409).json({ error: 'A book with the same title and author already exists.' });
  }
  res.status(201).location(`/api/books/${result.book.id}`).json(result.book);
});

app.put('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Book id must be a positive integer.' });
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  const { book: valid, error } = validateBook(pickBookFields(req.body));
  if (error) return res.status(400).json({ error });
  const result = await replaceBook(id, valid);
  if (result.notFound) return res.status(404).json({ error: `Book ${id} not found.` });
  if (result.conflict) {
    return res.status(409).json({ error: 'A book with the same title and author already exists.' });
  }
  res.json(result.book);
});

app.patch('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Book id must be a positive integer.' });
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  const existing = await findBook(id);
  if (!existing) return res.status(404).json({ error: `Book ${id} not found.` });
  const merged = { ...existing, ...pickBookFields(req.body) };
  const { book: valid, error } = validateBook(merged);
  if (error) return res.status(400).json({ error });
  const result = await replaceBook(id, valid);
  if (result.notFound) return res.status(404).json({ error: `Book ${id} not found.` });
  if (result.conflict) {
    return res.status(409).json({ error: 'A book with the same title and author already exists.' });
  }
  res.json(result.book);
});

app.delete('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Book id must be a positive integer.' });
  const deleted = await removeBook(id);
  if (!deleted) return res.status(404).json({ error: `Book ${id} not found.` });
  res.status(204).end();
});

app.get('/api/crash', async () => {
  await Promise.resolve();
  throw new Error('Deliberate crash');
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Request body is not valid JSON'
    });
  }

  if (err.name === 'ValidationError') {
    const details = {};

    for (const field of Object.keys(err.errors)) {
      details[field] = err.errors[field].message;
    }

    return res.status(400).json({
      error: 'Validation failed',
      details
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid value'
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      error: 'Duplicate record'
    });
  }

  if (err.status) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {})
    });
  }

  console.error(err);

  return res.status(500).json({
    error: 'Something went wrong'
  });
});

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    await Author.init();
    await Book.init();
    console.log('Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

startServer();
