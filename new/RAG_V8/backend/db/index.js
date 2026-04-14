import sqlite3 from 'sqlite3';
import util from 'util';
import config from '../config/index.js';

const db = new sqlite3.Database(config.db.path);

export const database = {
    run: util.promisify(db.run.bind(db)),
    get: util.promisify(db.get.bind(db)),
    all: util.promisify(db.all.bind(db)),
    exec: util.promisify(db.exec.bind(db))
};
