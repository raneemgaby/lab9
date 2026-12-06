import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';

async function createUser(email, password, role) {
  email = email.trim().toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    const passwordHash = await bcrypt.hash(password, 12);
    user = await User.create({ email, passwordHash, role });
  }
  if (user.role !== role) {
    throw new Error(`Unexpected role for ${email}`);
  }
  return user;
}

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const userEmail = process.env.SEED_USER_EMAIL;
    const userPassword = process.env.SEED_USER_PASSWORD;

    if (!adminEmail || !adminPassword || !userEmail || !userPassword) {
      throw new Error('Missing seed user configuration');
    }
    await createUser(adminEmail, adminPassword, 'admin');
    const seedUser = await createUser( userEmail, userPassword, 'user' );
    console.log('Seed users ready');
    await Book.createIndexes();
    const indexes = await Book.collection.indexes();
    if (indexes.some(index => index.name === 'title_1_author_1')) {
      await Book.collection.dropIndex('title_1_author_1');
    }

    const migration = await Book.updateMany( { owner: null }, { $set: { owner: seedUser._id } } );
    console.log('Migrated books:', migration.modifiedCount);
    const authorData = [
      { name: 'George Orwell', born: 1903 },
      { name: 'J.R.R. Tolkien', born: 1892 },
      { name: 'Jane Austen', born: 1775 },
      { name: 'Frank Herbert', born: 1920 }
    ];

    const authors = {};
    for (const data of authorData) {
      let author = await Author.findOne({ name: data.name });
      if (!author) {
        author = await Author.create(data);
      }
      authors[data.name] = author._id;
    }

    const books = [
      { title: '1984', author: authors['George Orwell'], year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'dystopia'] },
      { title: 'Animal Farm', author: authors['George Orwell'], year: 1945, genre: 'fiction', read: true, rating: 4, tags: ['classic', 'politics'] },
      { title: 'The Hobbit', author: authors['J.R.R. Tolkien'], year: 1937, genre: 'fantasy', read: false, rating: null, tags: ['adventure', 'magic'] },
      { title: 'The Fellowship of the Ring', author: authors['J.R.R. Tolkien'], year: 1954, genre: 'fantasy', read: false, rating: null, tags: ['adventure'] },
      { title: 'Pride and Prejudice', author: authors['Jane Austen'], year: 1813, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'romance'] },
      { title: 'Emma', author: authors['Jane Austen'], year: 1815, genre: 'fiction', read: false, rating: null, tags: [] },
      { title: 'Dune', author: authors['Frank Herbert'], year: 1965, genre: 'other', read: false, rating: null, tags: ['space'] },
      { title: 'Dune Messiah', author: authors['Frank Herbert'], year: 1969, genre: 'other', read: false, rating: null, tags: [] }
    ];

    for (const data of books) {
      const existingBook = await Book.findOne({ owner: seedUser._id, title: data.title, author: data.author }).collation({ locale: 'en', strength: 2 });
      if (!existingBook) {
        await Book.create({ ...data, owner: seedUser._id });
      }
    }
    console.log('Authors and books ready');
    console.log('Database seeded successfully');

  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
