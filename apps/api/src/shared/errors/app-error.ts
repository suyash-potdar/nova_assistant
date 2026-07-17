export abstract class AppError extends Error {
  abstract readonly statusCode: number;

  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message, "VALIDATION_ERROR");
  }
}

export class AuthError extends AppError {
  readonly statusCode = 401;
  constructor(message: string) {
    super(message, "UNAUTHORIZED");
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message, "CONFLICT");
  }
}

export class ModelUnavailableError extends AppError {
  readonly statusCode = 503;
  constructor(message: string) {
    super(message, "MODEL_UNAVAILABLE");
  }
}
