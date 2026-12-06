import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';
import { genres } from './models/shared.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import { requestLogger } from './middleware/requestLogger.js';
import { validateId } from './middleware/validateId.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const app = express();

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must contain at least 32 characters');
  process.exit(1);
}
const dummyHash = await bcrypt.hash('dummy-password', 12);

app.use(requestLogger);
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
  const author = await Author.findById(id);
  if (!author) {
    fail(404, 'Author not found');
  }
  return author;
}

function pickAuthorFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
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

async function findBookById(id, user) {
  const book = await Book.findOne({ _id: id, owner: user._id });
  if (!book) {
    fail(404, 'Book not found');
  }
  return book;
}

function pickBookFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fail(400, 'Request body must be a JSON object');
  }

  const fields = {};

  const allowedFields = [ 'title', 'author', 'year', 'genre', 'read', 'rating', 'tags' ];

  for (const key of allowedFields) {
    if (Object.hasOwn(body, key)) {
      fields[key] = body[key];
    }
  }
  return fields;
}

async function checkBookAuthor(authorId) {
  if (!isValidObjectId(authorId)) {
    fail(400, 'Invalid author ID', { author: 'A valid author ID is required' });
  }
  const author = await Author.exists({ _id: authorId });
  if (!author) {
    fail(400, 'Author does not exist', { author: 'Author does not exist' });
  }
}

app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    fail(400, 'Email and password must be strings');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    fail(400, 'Invalid email format');
  }
  if (password.length < 8) {
    fail(400, 'Password must contain at least 8 characters');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    fail(400, 'Password must not exceed 72 bytes');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email: normalizedEmail, passwordHash, role: 'user' });
  res.status(201).json(user);
});


app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};

  if ( typeof email !== 'string' || typeof password !== 'string' ) {
    fail(400, 'Email and password must be strings');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare( password, user ? user.passwordHash : dummyHash );
  if (!user || !passwordMatches || Buffer.byteLength(password, 'utf8') > 72) { res.set('WWW-Authenticate', 'Bearer');
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = jwt.sign( { sub: user.id, role: user.role }, JWT_SECRET, { algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN } );
  res.status(200).json({ token, user }); 
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json(req.user);
});

app.use('/api/authors', requireAuth);
app.use('/api/books', requireAuth);
app.use('/api/stats', requireAuth);

app.get('/api/authors', async (req, res) => {
  const authors = await Author.find().sort({ name: 1 });
  res.json(authors);
});
app.get('/api/authors/:id', validateId, async (req, res) => {
  const author = await findAuthorById(req.params.id);
  res.json(author);
});
app.post('/api/authors', async (req, res) => {
  const fields = pickAuthorFields(req.body);
  const author = await Author.create(fields);
  res.status(201).location(`/api/authors/${author.id}`).json(author);
});
app.patch('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
  const author = await findAuthorById(req.params.id);
  const fields = pickAuthorFields(req.body);
  author.set(fields);
  await author.save();
  res.json(author);
});
app.delete('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
  const author = await findAuthorById(req.params.id);
  const hasBooks = await Book.exists({author: author._id});
  if (hasBooks) {
    fail(409, 'Cannot delete an author who still has books');
  }
  await author.deleteOne();
  res.status(204).end();
});

app.get('/api/books', async (req, res) => {
  const { genre, read, author, tag, q, sort = 'createdAt', order = 'asc', limit = '10', page = '1'} = req.query;

  for (const [key, value] of Object.entries(req.query)) {
    if (typeof value !== 'string') {
      fail(400, `Invalid or repeated query parameter: ${key}`);
    }
  }
    const filter = { owner: req.user._id };  if (genre !== undefined) {
    if (!genres.includes(genre)) {
      fail(400, 'Invalid genre');
    }
    filter.genre = genre;
  }

  if (read !== undefined) {
    if (read !== 'true' && read !== 'false') {
      fail(400, 'Read must be true or false');
    }
    filter.read = read === 'true';
  }

  if (author !== undefined) {
    if (!isValidObjectId(author)) {
      fail(400, 'Invalid author ID');
    }
    filter.author = author;
  }

  if (tag !== undefined) {
    const normalizedTag = tag.trim().toLowerCase();
    if (!normalizedTag || normalizedTag.length > 20) {
      fail(400, 'Invalid tag');
    }
    filter.tags = normalizedTag;
  }

  if (q !== undefined) {
    if (!q.trim()) {
      fail(400, 'Search must not be empty');
    }
    const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&' );
    filter.title = { $regex: escaped, $options: 'i' };
  }

  const allowedSorts = [ 'title', 'year', 'rating', 'createdAt' ];

  if (!allowedSorts.includes(sort)) {
    fail(400, 'Invalid sort field');
  }

  if (order !== 'asc' && order !== 'desc') {
    fail(400, 'Order must be asc or desc');
  }

  const pageNumber = Number(page);
  const limitNumber = Number(limit);

  if ( !/^\d+$/.test(limit) || !Number.isInteger(limitNumber) || limitNumber < 1 || limitNumber > 50 ) {
    fail(400, 'Limit must be an integer from 1 to 50');
  }

  if ( !/^\d+$/.test(page) || !Number.isSafeInteger(pageNumber) || pageNumber < 1 ) {
    fail(400, 'Page must be a positive integer');
  }

  const direction = order === 'desc' ? -1 : 1;
  const skip = (pageNumber - 1) * limitNumber;

  if (!Number.isSafeInteger(skip)) {
    fail(400, 'Page number is too large');
  }

  const [books, total] = await Promise.all([ Book.find(filter) .populate('author', 'name') .sort({ [sort]: direction, _id: 1 }) .skip(skip) .limit(limitNumber),Book.countDocuments(filter)]);

  res.set('X-Total-Count', String(total));
  res.json(books);
});

app.get('/api/stats', async (req, res) => {
  const books = await Book.find({ owner: req.user._id });  const total = books.length;
  const read = books.filter(book => book.read).length;
  const unread = total - read;
  const ratedBooks = books.filter( book => book.rating !== null && book.rating !== undefined );
  const averageRating = ratedBooks.length === 0 ? null : Number( ( ratedBooks.reduce( (sum, book) => sum + book.rating, 0 ) / ratedBooks.length ).toFixed(1) );
  const byGenre = {};
  for (const book of books) {
    byGenre[book.genre] = (byGenre[book.genre] || 0) + 1;
  }
  res.json({ total, read, unread, averageRating, byGenre });
});
app.put('/api/books/:id', validateId, async (req, res) => {
  const book = await yId(req.params.id);
  const fields = pickBookFields(req.body);

  book.set({
    title: fields.title,
    author: fields.author,
    year: fields.year,
    genre: 'other',
    read: false,
    rating: null,
    tags: [],
    ...fields
  });

  await book.validate();
  await checkBookAuthor(book.author);
  await book.save();
  await book.populate('author', 'name');

  res.json(book);
});
app.post('/api/books', async (req, res) => {
  const fields = pickBookFields(req.body);findBookB
  const book = await Book.create({
  ...fields,
  owner: req.user._id
});
  await book.validate();
  await checkBookAuthor(book.author);
  await book.save();
  await book.populate('author', 'name');
  res.status(201) .location(`/api/books/${book.id}`) .json(book);
});

app.get('/api/books/:id', validateId, async (req, res) => {
  const book = await findBookById(req.params.id, req.user)
  await book.populate('author', 'name');
  res.json(book);
});
app.patch('/api/books/:id', validateId, async (req, res) => {
  const book = await findBookById(req.params.id, req.user);
  const fields = pickBookFields(req.body);
  book.set(fields);
  await book.validate();
  await checkBookAuthor(book.author);
  await book.save();
  await book.populate('author', 'name');
  res.json(book);
});

app.delete('/api/books/:id', validateId, async (req, res) => {
  const book = await findBookById(req.params.id, req.user);
  await book.deleteOne();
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
    await User.init();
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
