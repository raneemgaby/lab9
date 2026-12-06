import mongoose from 'mongoose';
import { genres, transformDocument } from './shared.js';

const bookSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: {type: String,required: true,trim: true,minlength: 1,maxlength: 100},
  author: {type: mongoose.Schema.Types.ObjectId,ref: 'Author',required: true},
  year: {type: Number,required: true,min: 1000,max: new Date().getFullYear(),validate: {validator: Number.isInteger,message: 'Year must be an integer'}},
  genre: {type: String,enum: genres,default:'other'},
  read: {type:Boolean, default: false},
  rating: {type: Number,min: 1,max: 5,default: null,validate: {validator: function (value) {return value === null ||(Number.isInteger(value) && this.read === true);},message: 'Rating must be an integer and is only allowed for read books'}},
  tags: {type: [{type:String,trim: true, lowercase: true,minlength: 1,maxlength: 20}], default: [],validate: {validator: function (value) {return value.length <= 5;},message: 'A book can have at most 5 tags'}}

}, {timestamps:true, strict:true,toJSON: {transform: transformDocument}});

bookSchema.index( { owner: 1, title: 1, author: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } } );
const Book = mongoose.model('Book', bookSchema);

export default Book;