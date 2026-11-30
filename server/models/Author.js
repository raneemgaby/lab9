import mongoose from 'mongoose';
import { transformDocument } from './shared.js';

const authorSchema = new mongoose.Schema({
  name: {type: String,required: true,trim: true,minlength: 1,maxlength: 100,unique: true},
  born: {type: Number,min: 1000,max: new Date().getFullYear(), validate: {validator: Number.isInteger,message: 'Birth year must be an integer'}}
},{timestamps: true,toJSON: {transform: transformDocument}
});

const Author = mongoose.model('Author', authorSchema);
export default Author;