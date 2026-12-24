export class AppError extends Error { constructor(public status: number, message: string) { super(message); } }
export const notFound = (what = 'That item') => new AppError(404, `${what} was not found.`);
export const forbidden = (m = "You don't have permission to do that.") => new AppError(403, m);
export const conflict = (m: string) => new AppError(409, m);
export const bad = (m: string) => new AppError(400, m);
