import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

function unauthorized(res) {
  res.set('WWW-Authenticate', 'Bearer');

  return res.status(401).json({
    error: 'Unauthorized'
  });
}

export async function requireAuth(req, res, next) {
  const authorization = req.get('Authorization');

  if (!authorization || !/^Bearer \S+$/i.test(authorization)) {
    return unauthorized(res);
  }
  const token = authorization.split(' ')[1];
  let payload;

  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return unauthorized(res);
  }
  if (!payload || !mongoose.isObjectIdOrHexString(payload.sub)) {
    return unauthorized(res);
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) {
      return unauthorized(res);
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    next();
  };
}