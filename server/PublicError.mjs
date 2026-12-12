/** A failure whose `code` and `message` are safe to send to a browser, with the status to send. */
export class PublicError extends Error {
  constructor(code, message, httpStatus) {
    super(message);
    this.code = code;
    this.httpStatus = httpStatus;
  }
}
