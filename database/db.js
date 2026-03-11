const { Pool } = require('pg');

let pool = null;
let _dbWrapper = null;

// Wrapper to mimic better-sqlite3 API (now async)
class Statement {
  constructor(pool, sql) {
    this.pool = pool;
    this.sql = sql;
  }

  // Convert SQLite ? placeholders to PostgreSQL $1, $2, etc.
  #prepareSql(params) {
    let index = 1;
    return this.sql.replace(/\?/g, () => `$${index++}`);
  }

  async get(...params) {
    try {
      const pgSql = this.#prepareSql(params);
      const res = await this.pool.query(pgSql, params);
      return res.rows[0];
    } catch (err) {
      console.error('PostgreSQL Error in get():', err.message, 'SQL:', this.sql, 'Params:', params);
      throw err;
    }
  }

  async all(...params) {
    try {
      const pgSql = this.#prepareSql(params);
      const res = await this.pool.query(pgSql, params);
      return res.rows;
    } catch (err) {
      console.error('PostgreSQL Error in all():', err.message, 'SQL:', this.sql, 'Params:', params);
      throw err;
    }
  }

  async run(...params) {
    try {
      const pgSql = this.#prepareSql(params);
      const res = await this.pool.query(pgSql, params);
      
      // For PostgreSQL, we often want the RETURNING id for lastInsertRowid
      // but to keep compatibility with the old API, we return a mock or actual if available
      let lastID = null;
      if (res.rows && res.rows[0] && res.rows[0].id) {
        lastID = res.rows[0].id;
      }

      return { 
        changes: res.rowCount, 
        lastID, 
        lastInsertRowid: lastID 
      };
    } catch (err) {
      console.error('PostgreSQL Error in run():', err.message, 'SQL:', this.sql, 'Params:', params);
      throw err;
    }
  }
}

// Database wrapper
class DatabaseWrapper {
  constructor(pool) {
    this.pool = pool;
  }

  prepare(sql) {
    return new Statement(this.pool, sql);
  }

  async run(sql) {
    try {
      await this.pool.query(sql);
    } catch (err) {
      console.error('DB run error:', err.message);
      throw err;
    }
  }

  async exec(sql) {
    try {
      await this.pool.query(sql);
    } catch (err) {
      console.error('DB exec error:', err.message);
      throw err;
    }
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
    }
  }
}

// Initialize PostgreSQL connection
async function initDb() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      console.warn('⚠️ DATABASE_URL not set. Database operations will fail.');
    }
    
    pool = new Pool({
      connectionString,
      // Supabase usually requires SSL. rejectUnauthorized: false is common for direct connections.
      ssl: { rejectUnauthorized: false }
    });

    _dbWrapper = new DatabaseWrapper(pool);
  }

  return _dbWrapper;
}

// Helper to keep compatibility (even though saving is no longer needed for PG)
function saveDb() {
  // No-op for PostgreSQL
}

function getDb() {
  if (!_dbWrapper) {
    // If called before initDb, we return a lazy-init proxy or just error
    // For now, let's assume initDb is called in server.js/init.js
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return _dbWrapper;
}

module.exports = { getDb, initDb, saveDb };
