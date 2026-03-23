import pino from 'pino';

// Configure logger
const isDev = process.env.NODE_ENV === 'development';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  // Pretty printing in development, JSON in production
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  // Include a timestamp in ISO format
  timestamp: pino.stdTimeFunctions.isoTime,
  // Optional: Add custom serializers for better output
  serializers: {
    error: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
  },
});

// If you want to also log to a file in production (optional)
if (!isDev) {
  // You could add a file transport here if needed
}