import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI ||'mongodb://127.0.0.1:27017/readinglist';

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);

    await Author.init();
    await Book.init();

    await Book.deleteMany({});
    await Author.deleteMany({});

    const authors = await Author.insertMany([
      { name: 'George Orwell', born: 1903 },
      { name: 'J.R.R. Tolkien', born: 1892 },
      { name: 'James Clear', born: 1986 },
      { name: 'Stephen Hawking', born: 1942 }
    ]);

    await Book.insertMany([
      { title:'1984', author:authors[0]._id, year:1949, genre:'fiction', read:true, rating:5, tags:['classic', 'dystopia']},
      {title:'Animal Farm', author:authors[0]._id, year:1945, genre:'fiction', read:true, rating:4, tags:['classic', 'politics']},
      {title:'The Hobbit', author:authors[1]._id, year:1937, genre:'fantasy', read:true, rating:5, tags:['adventure', 'magic']},
      {title:'The Fellowship of the Ring', author:authors[1]._id, year:1954, genre:'fantasy', read:false},
      {title:'The Two Towers', author:authors[1]._id, year:1954, genre:'fantasy', read:false},
      {title:'Atomic Habits', author:authors[2]._id, year:2018, genre:'non-fiction', read:true, rating:4, tags:['habits', 'productivity']},
      {title:'A Brief History of Time', author:authors[3]._id, year:1988, genre:'science', read:false},
      {title:'The Universe in a Nutshell', author:authors[3]._id, year:2001, genre:'science', read:false}
    ]);

    console.log('Database seeded successfully');
    console.log('Authors:', await Author.countDocuments());
    console.log('Books:', await Book.countDocuments());

  }catch(error){
        console.error('Seed failed:', error.message);
        process.exitCode = 1;
  }finally{
        await mongoose.disconnect();
  }
}

seed();