const fs = require('fs');
const path = require('path');

class Logger {
  constructor() {
    this.logDir = path.join(__dirname, '../logs');
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  formatMessage(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const metaStr = Object.keys(meta).length > 0 ? ` | Meta: ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}\n`;
  }

  writeToFile(filename, content) {
    const filePath = path.join(this.logDir, filename);
    fs.appendFileSync(filePath, content);
  }

  log(level, message, meta = {}) {
    const formattedMessage = this.formatMessage(level, message, meta);
    
    // Write to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(formattedMessage.trim());
    }

    // Write to file
    const date = new Date().toISOString().split('T')[0];
    this.writeToFile(`${date}.log`, formattedMessage);

    // Write to specific level file
    if (level === 'error' || level === 'warn') {
      this.writeToFile(`${level}.log`, formattedMessage);
    }
  }

  info(message, meta = {}) {
    this.log('info', message, meta);
  }

  warn(message, meta = {}) {
    this.log('warn', message, meta);
  }

  error(message, meta = {}) {
    this.log('error', message, meta);
  }

  debug(message, meta = {}) {
    if (process.env.NODE_ENV === 'development') {
      this.log('debug', message, meta);
    }
  }

  // Request logger middleware
  requestLogger() {
    return (req, res, next) => {
      const start = Date.now();
      
      res.on('finish', () => {
        const duration = Date.now() - start;
        const message = `${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms`;
        
        if (res.statusCode >= 400) {
          this.warn(message, {
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration,
            userAgent: req.get('User-Agent'),
            ip: req.ip
          });
        } else {
          this.info(message, {
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration
          });
        }
      });

      next();
    };
  }

  // Database operation logger
  dbOperation(operation, collection, meta = {}) {
    this.info(`DB Operation: ${operation} on ${collection}`, meta);
  }

  // Authentication logger
  authOperation(operation, userId, meta = {}) {
    this.info(`Auth: ${operation}`, { userId, ...meta });
  }

  // Security logger
  security(event, meta = {}) {
    this.warn(`Security Event: ${event}`, meta);
  }

  // Performance logger
  performance(operation, duration, meta = {}) {
    if (duration > 1000) { // Log slow operations (> 1 second)
      this.warn(`Slow Operation: ${operation} took ${duration}ms`, meta);
    } else {
      this.debug(`Performance: ${operation} took ${duration}ms`, meta);
    }
  }

  // Clean old log files (older than 30 days)
  cleanOldLogs() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    fs.readdir(this.logDir, (err, files) => {
      if (err) {
        this.error('Failed to read log directory', { error: err.message });
        return;
      }

      files.forEach(file => {
        const filePath = path.join(this.logDir, file);
        fs.stat(filePath, (err, stats) => {
          if (err) return;

          if (stats.mtime < thirtyDaysAgo) {
            fs.unlink(filePath, (err) => {
              if (err) {
                this.error('Failed to delete old log file', { file, error: err.message });
              } else {
                this.info('Deleted old log file', { file });
              }
            });
          }
        });
      });
    });
  }
}

// Create singleton instance
const logger = new Logger();

// Clean old logs on startup
logger.cleanOldLogs();

module.exports = logger;
