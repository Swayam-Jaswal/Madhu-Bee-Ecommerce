// Throw this for every expected error. The error handler turns it into
// { error: { code, message, details? } } with the given HTTP status (spec §4).
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}
