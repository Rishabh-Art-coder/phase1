import { ApiError } from '../utils/ApiError.js';

export function validateObjectId(parameter) {
  return (req, _res, next) => {
    if (!/^[a-f\d]{24}$/i.test(req.params[parameter] || '')) {
      return next(new ApiError(400, `Invalid ${parameter}.`));
    }
    return next();
  };
}
