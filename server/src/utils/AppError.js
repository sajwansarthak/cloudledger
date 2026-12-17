/**
 * An error the API expects and can explain to the client. Anything thrown that is
 * not an AppError (or another known error type) is treated as a 500 by the error handler.
 */
export class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(400, message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(401, message);
  }

  static notFound(resource = 'Resource') {
    return new AppError(404, `${resource} not found`);
  }

  static conflict(message) {
    return new AppError(409, message);
  }
}
