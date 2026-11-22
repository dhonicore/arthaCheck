/** Input problem that the API reports as HTTP 400 with an understandable message. */
export class ValidationError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** Missing resource that the API reports as HTTP 404. */
export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}
