export const genres = ['fiction','non-fiction','science','history','fantasy','other'];

export function transformDocument(document, returnedObject) {
  returnedObject.id = returnedObject._id.toString();

  delete returnedObject._id;
  delete returnedObject.__v;
  delete returnedObject.passwordHash;
  return returnedObject;
}