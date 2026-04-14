export function notFoundHandler(req, res) {
    res.status(404).json({ error: 'Route not found' });
}

export function errorHandler(err, req, res, next) {
    console.error('Unhandled error:', err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(err.statusCode || 500).json({
        error: err.message || 'Internal server error'
    });
}
