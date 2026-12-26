# Trying the app without touching the real data

The app on this computer, with a database of its own. Every name, company and amount in it is made up.
It runs the real migrations, the real access rules and the real Edge Functions. Nothing goes to the
internet: emails are only written down, not sent.

You need Docker Desktop and Node.

```bash
npm run local:db      # 1. starts the database (the first time it downloads Postgres)
npm run local:seed    # 2. empties it and fills it with test data
npm run local:api     # 3. stands in for Supabase, on port 54340. Leave it running
npm run offline       # 4. the app, in a second terminal: http://localhost:5180
```

Sign in as `nimal@example.test` (super admin), `ruwan@example.test` (team member) or
`stores@example.test` (inventory only). The password is in `people.mjs`.
`former@example.test` is an account that was switched off.

When you are done: stop 3 and 4 with Ctrl+C, then `docker stop weddz-pm-qa-db`.

## Good to know

- **Start over:** run step 2 again at any time.
- **A new migration** is tried out by step 2: it fails there first, not on the real database.
  Only `004` is left out, because the test database has no scheduler.
- **Is the backup complete?** `npm run local:backup-test` makes a backup with the real function,
  puts it into an empty database and compares every row. Run it after every new table.
- **See the app when things go wrong:**
  `curl -d '{"latency": 1500}' http://127.0.0.1:54340/__local` makes every answer slow,
  `curl -d '{"fail": "invoices"}' http://127.0.0.1:54340/__local` lets one table fail,
  `curl -d '{"latency": 0, "fail": null}' http://127.0.0.1:54340/__local` makes it normal again.

## What is what

| File | What it does |
| --- | --- |
| `build.mjs` | Makes an empty database and runs the migrations |
| `seed.mjs` | The test data |
| `people.mjs` | The test sign-ins |
| `server.mjs` | Answers the way Supabase does: data, sign-in, files |
| `functions.mjs` | Runs the functions from `supabase/functions` |
| `backup-test.mjs` | Proves that a backup comes back |
| `stubs.sql` | What Supabase brings along, such as `auth.users` |
| `pgwire.mjs` | Talks to Postgres, so that no extra package is needed |

The assistant is the one thing that is not real here: it gives a few fixed answers.
