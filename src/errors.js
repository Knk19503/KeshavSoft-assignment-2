export class AppError extends Error {
  constructor(httpStatus, code, message, fields) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
    this.fields = fields;
  }
}
export const validationError = (fields) =>
  new AppError(400, 'VALIDATION', 'Please correct the highlighted fields.', fields);
export const notFound = (pk) => new AppError(404, 'NOT_FOUND', `Appointment ${pk} was not found.`);
