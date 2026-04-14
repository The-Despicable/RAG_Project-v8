export function logInfo(message, meta = {}) {
    console.log(message, meta);
}

export function logWarn(message, meta = {}) {
    console.warn(message, meta);
}

export function logError(message, meta = {}) {
    console.error(message, meta);
}
