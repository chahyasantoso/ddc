/** A failure that may be shown to the admin as it is. Any other error is logged and answered in general terms. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message: string): HttpError => new HttpError(400, message);
/** The request is fine, but what is there now rules it out. */
export const conflict = (message: string): HttpError => new HttpError(409, message);
export const notFound = (what: string): HttpError => new HttpError(404, `${what} tidak ditemukan.`);
