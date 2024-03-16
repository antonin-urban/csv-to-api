export class ExtendedError extends Error {
  context: Record<string, unknown>;

  constructor(message: string, context: Record<string,unknown> = {}) {
    super(message);
    this.context = context;
  }
}