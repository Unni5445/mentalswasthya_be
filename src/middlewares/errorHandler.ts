import { Request, Response, NextFunction } from "express";
import ApiResponse from "../utils/ApiResponse";

const isErrorStatus = (s: unknown): s is number => Number.isInteger(s) && (s as number) >= 400 && (s as number) <= 599;

// Errors arrive as ErrorResponse (statusCode), as plain { status, message } objects thrown by the services,
// or from libraries (mongoose, MongoDB, multer), which carry no HTTP status of their own.
const getStatus = (err: any): number => {
  if (isErrorStatus(err?.statusCode)) return err.statusCode;
  if (isErrorStatus(err?.status)) return err.status;
  if (err?.name === "ValidationError" || err?.name === "CastError") return 400; // bad input or malformed id
  if (err?.code === 11000) return 409; // duplicate value for a unique field
  if (err?.name === "MulterError") return err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
  return 500;
};

const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const statusCode = getStatus(err);
  const body = new ApiResponse(statusCode, null, err?.message || "Server Error");

  // The login page uses this to open the "enter your verification code" step
  if (err?.requiresEmailVerification) {
    res.status(statusCode).json({ ...body, requiresEmailVerification: true, email: err.email });
    return;
  }

  res.status(statusCode).json(body);
};

export default errorHandler;
