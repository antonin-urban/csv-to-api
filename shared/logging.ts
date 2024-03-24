export class ExtendedError extends Error {
  context?: Record<string, unknown>;

  constructor(shortMessage: string, context?: Record<string,unknown>) {
    super(shortMessage);
    this.context = context;
  }
}

export class Logger {
  identifier: string;

  constructor(identifier: string) {
    this.identifier = identifier;
  }

  logError(error: ExtendedError) {
    console.error(`[${this.identifier}] ${error.message.toUpperCase()}`, error.context ? `| context: "${JSON.stringify(error.context)}"` : '');
  }

  logInfo(shortMessage: string, context?: Record<string, unknown>) {
    console.info(`[${this.identifier}] ${shortMessage.toUpperCase()}`, context ? `| context: "${JSON.stringify(context)}"` : '');
  }
}
