// Lightweight logger utility with runtime verbosity toggle
// Usage: set environment variable SOSO_VERBOSE=1 to see info logs

const VERBOSE = process.env.SOSO_VERBOSE === '1';

export const log = (...args) => {
  if (VERBOSE) console.log(...args);
};

export const warn = (...args) => console.warn(...args);

export const err = (...args) => console.error(...args);
