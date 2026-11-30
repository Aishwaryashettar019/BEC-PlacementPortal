const attemptStore = new Map();

// Clean up stale attempts every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of attemptStore.entries()) {
    if (now - record.startTime > 15 * 60 * 1000) {
      attemptStore.delete(key);
    }
  }
}, 10 * 60 * 1000);

export function authRateLimiter(maxAttempts = 5, windowMs = 15 * 60 * 1000) {
  return (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
    const key = `${ip}_${req.path}`;
    const now = Date.now();

    let record = attemptStore.get(key);

    if (!record) {
      record = { count: 1, startTime: now };
      attemptStore.set(key, record);
      return next();
    }

    if (now - record.startTime > windowMs) {
      record.count = 1;
      record.startTime = now;
      return next();
    }

    record.count += 1;

    if (record.count > maxAttempts) {
      return res.status(429).json({
        success: false,
        message: 'Too many authentication attempts. Please try again in 15 minutes for security reasons.'
      });
    }

    next();
  };
}
