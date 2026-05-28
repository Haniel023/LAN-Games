const { Database: WasmDB } = require('node-sqlite3-wasm');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'lan-games.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

const _db = new WasmDB(DB_PATH);
_db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

// Apply schema
const schema = fs.readFileSync(SCHEMA_PATH, 'utf8')
  .split('\n')
  .filter(l => !l.startsWith('PRAGMA'))  // already set above
  .join('\n');
_db.exec(schema);

// Compatibility shim — matches the better-sqlite3 API the rest of the code uses
const db = {
  prepare(sql) {
    return {
      get:  (...args) => _db.get(sql,  args.length === 1 && Array.isArray(args[0]) ? args[0] : args),
      all:  (...args) => _db.all(sql,  args.length === 1 && Array.isArray(args[0]) ? args[0] : args),
      run:  (...args) => _db.run(sql,  args.length === 1 && Array.isArray(args[0]) ? args[0] : args),
    };
  },
  exec(sql) { return _db.exec(sql); },
  // Emulate better-sqlite3 transaction — runs fn synchronously in BEGIN/COMMIT
  transaction(fn) {
    return function(...args) {
      _db.exec('BEGIN');
      try {
        const result = fn(...args);
        _db.exec('COMMIT');
        return result;
      } catch (err) {
        _db.exec('ROLLBACK');
        throw err;
      }
    };
  },
};

module.exports = db;
