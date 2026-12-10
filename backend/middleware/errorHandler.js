class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  const message =
    status >= 500 && !err.expose
      ? err.message || "Internal server error"
      : err.message;

  if (status >= 500) {
    console.error("[Server Error]", err);
  }
  res.status(status).json({ error: message });
}

module.exports = { AppError, errorHandler };
