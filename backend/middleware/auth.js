import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/User.js";

const COOKIE_NAME = "glucocare_token";

export async function requireAuth(req, _res, next) {
  const authorization = req.get("authorization");
  const token =
    req.cookies?.[COOKIE_NAME] ??
    (authorization?.startsWith("Bearer ") ? authorization.slice(7) : null);
  if (!token) return next(new ApiError(401, "Please sign in to continue."));

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === "string" || !payload.sub) {
      return next(
        new ApiError(401, "Your session is invalid. Please sign in again."),
      );
    }
    const user = await User.findById(payload.sub).select(
      "_id name email role status",
    );
    if (!user || user.status !== "active") {
      return next(
        new ApiError(
          401,
          "Your account is unavailable. Please contact support.",
        ),
      );
    }
    req.user = user;
    return next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return next(
        new ApiError(401, "Your session has expired. Please sign in again."),
      );
    }
    return next(error);
  }
}

export function allowRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          "You do not have permission to access this resource.",
        ),
      );
    }
    return next();
  };
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}
