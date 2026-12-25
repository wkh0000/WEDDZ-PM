// A very small Postgres client (simple query protocol, trust auth), so the local
// stack needs no packages. For the local test database only.
import net from 'node:net'

const OID_JSON = new Set([114, 3802])

export class Pg {
  constructor({ host = '127.0.0.1', port = 54339, user = 'postgres', database = 'pm' } = {}) {
    Object.assign(this, { host, port, user, database, queue: [], buf: Buffer.alloc(0), busy: null })
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.sock = net.connect(this.port, this.host)
      this.sock.setNoDelay(true)
      this.sock.on('error', err => { this.closed = true; this.busy?.reject(err); reject(err) })
      this.sock.on('close', () => { this.closed = true; this.busy?.reject(new Error('the database closed the connection')); this.busy = null })
      this.sock.on('data', d => this.#onData(d))
      this.busy = { resolve: () => resolve(this), reject, rows: [], fields: [], error: null }
      this.sock.on('connect', () => {
        const params = Buffer.from(`user\0${this.user}\0database\0${this.database}\0client_encoding\0UTF8\0\0`)
        const head = Buffer.alloc(8)
        head.writeInt32BE(params.length + 8, 0)
        head.writeInt32BE(196608, 4)
        this.sock.write(Buffer.concat([head, params]))
      })
    })
  }

  /** Runs one or more statements. Resolves to the rows of the last one that returned any. */
  async query(sql) {
    if (this.closed) { this.closed = false; this.buf = Buffer.alloc(0); await this.connect() } // e.g. after a new seed
    return new Promise((resolve, reject) => {
      this.queue.push({ sql, resolve, reject, rows: [], fields: [], error: null, tag: '' })
      this.#next()
    })
  }

  end() { this.sock?.end() }

  #next() {
    if (this.busy || !this.queue.length) return
    this.busy = this.queue.shift()
    const body = Buffer.from(this.busy.sql + '\0')
    const head = Buffer.alloc(5)
    head.write('Q', 0)
    head.writeInt32BE(body.length + 4, 1)
    this.sock.write(Buffer.concat([head, body]))
  }

  #onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk])
    while (this.buf.length >= 5) {
      const len = this.buf.readInt32BE(1)
      if (this.buf.length < len + 1) return
      const type = String.fromCharCode(this.buf[0])
      const msg = this.buf.subarray(5, len + 1)
      this.buf = this.buf.subarray(len + 1)
      this.#message(type, msg)
    }
  }

  #message(type, m) {
    const q = this.busy
    if (!q) return // news that nobody asked for, such as the server going away
    if (type === 'T') {
      let o = 2
      q.fields = []; q.rows = []
      for (let i = 0; i < m.readInt16BE(0); i++) {
        const end = m.indexOf(0, o)
        q.fields.push({ name: m.toString('utf8', o, end), oid: m.readInt32BE(end + 7) })
        o = end + 19
      }
    } else if (type === 'D') {
      const row = {}
      let o = 2
      for (const f of q.fields) {
        const n = m.readInt32BE(o); o += 4
        if (n === -1) { row[f.name] = null; continue }
        const text = m.toString('utf8', o, o + n); o += n
        row[f.name] = OID_JSON.has(f.oid) ? JSON.parse(text) : text
      }
      q.rows.push(row)
    } else if (type === 'C') {
      q.tag = m.toString('utf8', 0, m.length - 1)
    } else if (type === 'E') {
      const f = {}
      let o = 0
      while (m[o]) { const end = m.indexOf(0, o + 1); f[String.fromCharCode(m[o])] = m.toString('utf8', o + 1, end); o = end + 1 }
      q.error ??= Object.assign(new Error(f.M), { code: f.C, detail: f.D, hint: f.H, where: f.W })
    } else if (type === 'R') {
      if (m.readInt32BE(0) !== 0) q.error = new Error('The local test database must use trust authentication')
    } else if (type === 'Z') {
      this.busy = null
      if (q.error) q.reject(q.error); else q.resolve({ rows: q.rows, tag: q.tag })
      this.#next()
    }
  }
}

/** SQL string literal. */
export const lit = v => v === null || v === undefined ? 'null' : `'${String(v).replaceAll("'", "''")}'`
/** SQL identifier. */
export const id = v => `"${String(v).replaceAll('"', '""')}"`
