// =========================================================================
// EDIT THIS FILE to match your thesis's factorial design.
// These are the only values you should normally need to change.
// =========================================================================

module.exports = {
  port: 3000,

  // Independent variable 1: injected server-side latency (milliseconds).
  // Server-side delay is far more repeatable than throttling the network.
  latencyLevels: {
    low: 50,
    medium: 300,
    high: 800,
  },

  // Independent variable 2: response payload size (bytes).
  sizeLevels: {
    small: 10 * 1024, // 10 KB
    medium: 100 * 1024, // 100 KB
    large: 1024 * 1024, // 1 MB
  },

  // Fixed seed -> byte-identical payloads on every request and every run of a
  // given condition. This is what makes your conditions reproducible.
  seed: 12345,
};
