'use strict';

function createAuditLog() {
  const entries = [];

  return {
    record(entry) {
      entries.push(structuredClone(entry));
    },
    list() {
      return entries.slice().reverse().map((entry) => structuredClone(entry));
    },
  };
}

module.exports = { createAuditLog };
