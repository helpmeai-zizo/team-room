// Minimal D1 shim over node:sqlite so the worker can be exercised without Cloudflare.
// Supports what src/worker.js actually uses: prepare/bind/first/all/run/batch,
// meta.last_row_id, meta.changes, and UPDATE ... RETURNING via .first().
import { DatabaseSync } from 'node:sqlite';

class Stmt {
  constructor(d1, sql, args) { this.d1 = d1; this.sql = sql; this.args = args || []; }
  bind(...args) { return new Stmt(this.d1, this.sql, args); }
  async first() {
    this.d1.queries++;
    const row = this.d1.db.prepare(this.sql).get(...this.args);
    return row === undefined ? null : row;
  }
  async all() {
    this.d1.queries++;
    return { results: this.d1.db.prepare(this.sql).all(...this.args), meta: {} };
  }
  async run() {
    this.d1.queries++;
    this.d1.writes++;
    this.d1.sqlLog.push(this.sql);
    const r = this.d1.db.prepare(this.sql).run(...this.args);
    return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
  }
}

export class D1 {
  constructor(file = ':memory:') {
    this.db = new DatabaseSync(file);
    this.queries = 0;
    this.writes = 0;
    this.sqlLog = [];
  }
  prepare(sql) { return new Stmt(this, sql, []); }
  async batch(stmts) {
    const out = [];
    for (const s of stmts) out.push(await s.run());
    return out;
  }
  // direct inspection helpers for tests
  q(sql, ...args) { return this.db.prepare(sql).all(...args); }
  one(sql, ...args) { return this.db.prepare(sql).get(...args); }
}
