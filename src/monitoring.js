// logging for the back end
const crypto = require("node:crypto");

const METHODS = {info: "log", warn: "warn", error: "error"};

function log(level, event, fields = {}) {
  console[METHODS[level] ?? "log"](
    JSON.stringify({
      time: new Date().toISOString(),
      level,
      event,
      ...fields,
    }),
  );
}

function errorFields(error) {
  return {
    error: error?.message ?? String(error),
    error_name: error?.name,
    stack: error?.stack,
  };
}

function requestId(req) {
  return req.headers["cf-ray"] || crypto.randomUUID();
}

// one request line per API call
function requestLogger(req, res, next) {
  const start = performance.now();
  req.id = requestId(req);
  res.setHeader("X-Request-Id", req.id);

  res.on("finish", () => {
    const status = res.statusCode;
    let level = "info";
    if (status >= 500) level = "error";
    else if (status >= 400) level = "warn";

    log(level, "request", {
      request_id: req.id,
      method: req.method,
      path: req.path,
      route: req.route?.path ? req.baseUrl + req.route.path : null,
      status,
      duration_ms: Math.round((performance.now() - start) * 10) / 10,
      role: req.account?.role ?? "Guest",
    });
  });
  next();
}

module.exports = {log, errorFields, requestLogger};
