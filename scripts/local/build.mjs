// Makes an empty database with all migrations in it, as a new Supabase project would have.
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { Pg } from './pgwire.mjs'

const here = dirname(fileURLToPath(import.meta.url)), migrations = join(here, '..', '..', 'supabase/migrations')

export async function buildDatabase(name) {
  const boss = await new Pg({ database: 'postgres' }).connect()
  await boss.query(`drop database if exists ${name} with (force)`)
  await boss.query(`create database ${name}`)
  boss.end()
  const db = await new Pg({ database: name }).connect()
  await db.query(readFileSync(join(here, 'stubs.sql'), 'utf8'))
  for (const f of readdirSync(migrations).sort()) {
    if (f.startsWith('004_')) continue // scheduled backup: needs pg_cron
    try { await db.query(readFileSync(join(migrations, f), 'utf8')) } catch (err) { err.message = `${f}: ${err.message}`; throw err }
  }
  return db
}
export async function dropDatabase(name) {
  const boss = await new Pg({ database: 'postgres' }).connect()
  await boss.query(`drop database if exists ${name} with (force)`)
  boss.end()
}
