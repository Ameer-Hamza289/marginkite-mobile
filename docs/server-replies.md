# Checking the app against the real server

Most tests use replies written by hand. `tests/serverReplies.json` holds replies of the real server instead, and
`tests/serverReplies.test.ts` checks that the app can read each one and that no field it looks for is missing.

CI cannot see the server's private repository, so **a change on the server is noticed when the replies are recorded
again**. Do that when the server's `main` has changed, before starting on the app.

## Recording

Use a clean copy of the server and an empty database. The server's own folder can hold a `.env` with real keys, and
this repository is public.

```bash
git -C ../tehreer-dashboard fetch
mkdir ../server-copy
git -C ../tehreer-dashboard archive origin/main | tar -x -C ../server-copy
(cd ../server-copy && npm ci)

docker run -d --rm --name replies-db -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:55440:5432 postgres:16
until docker exec replies-db pg_isready -h 127.0.0.1 -U postgres; do sleep 1; done
docker exec replies-db psql -U postgres -c "create role marginkite login password 'local'" -c "create database replies owner marginkite"

DATABASE_URL=postgres://marginkite:local@127.0.0.1:55440/replies npm run record-replies -- ../server-copy
npx jest tests/serverReplies
docker stop replies-db
rm -rf ../server-copy
```

In Git Bash, with Docker running. The recorder refuses a server with a `.env` and a database elsewhere.

It signs up an invented store, reads the server's sample orders, connects the store and takes one order from
confirming to cancelling. All of the server's own code runs. What it asks Shopify, PostEx and EasyPost is answered by the
files beside the recorder, and a call to anywhere else fails, so no real order or parcel is touched.

## What this does not check

- What the real Shopify and couriers answer. The recorder's answers follow what the server expects of them.
- Couriers other than PostEx and EasyPost, apart from a booking form for TCS.
- Ad spend from Meta: the store has none connected.
