import sqlite3 from 'sqlite3'
import util from 'util'

const db = new sqlite3.Database('./chat.db')

// Promisify the sqlite3 methods
const dbPromise = {
  run: util.promisify(db.run.bind(db)),
  all: util.promisify(db.all.bind(db)),
  get: util.promisify(db.get.bind(db)),
  exec: util.promisify(db.exec.bind(db))
}

export { dbPromise }