// Run from a folder with PGlite installed (the script is copied there so the import resolves):
//   mkdir /tmp/x && cd /tmp/x && bun add @electric-sql/pglite && cp <repo>/docs/world-rls-check.ts check.ts && bun check.ts <repo>
// Isolated in-memory Postgres with the project's real access and friendship SQL applied, plus a
// stand-in for Supabase's `realtime` schema (same `realtime.topic()` definition). It proves who may
// send and listen on the «world:<user id>» channels defined in docs/world-multiplayer.sql.
// Synthetic users exist only in this throwaway database.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "fs";

const repo = (process.argv[2] ?? ".").replace(/\/$/, "");
const db = new PGlite();
await db.exec(`
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true)::json->>'sub','')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
CREATE SCHEMA realtime;
CREATE TABLE realtime.messages (id bigserial PRIMARY KEY, topic text NOT NULL, extension text NOT NULL, payload jsonb, event text, private boolean DEFAULT true, inserted_at timestamptz DEFAULT now());
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('realtime.topic', true), '')::text $$;
GRANT USAGE ON SCHEMA realtime TO anon, authenticated;
GRANT SELECT, INSERT ON realtime.messages TO anon, authenticated; GRANT USAGE ON SEQUENCE realtime.messages_id_seq TO anon, authenticated;
GRANT EXECUTE ON FUNCTION realtime.topic() TO anon, authenticated;
`);
// The allowlist and is_approved_player(), verbatim.
for (const f of ["0000_closed_login_and_user_state.sql", "0001_revoke_anon_user_tables.sql"]) {
  await db.exec(readFileSync(`${repo}/drizzle/migrations/${f}`, "utf8").replaceAll("--> statement-breakpoint", ""));
}
// Profiles, friendships and are_friends(), verbatim from the online-play migration (only those statements).
const online = readFileSync(`${repo}/supabase/migrations/20261025120000_online_play.sql`, "utf8");
const take = (from: string, to: string) => { const a = online.indexOf(from); const b = online.indexOf(to, a); if (a < 0 || b < 0) throw new Error("not found: " + from); return online.slice(a, b); };
await db.exec(take("create table if not exists public.profiles", "create or replace function public.gen_friend_code"));
await db.exec(take("create table if not exists public.friendships", "create policy \"profiles: approved players read all\""));
await db.exec(readFileSync(`${repo}/docs/world-multiplayer.sql`, "utf8"));

const id = (n: number) => `${String(n).repeat(8)}-${String(n).repeat(4)}-${String(n).repeat(4)}-${String(n).repeat(4)}-${String(n).repeat(12)}`;
const A = id(1), B = id(2), C = id(3), D = id(4), E = id(5);
await db.exec(`
INSERT INTO auth.users VALUES ('${A}'),('${B}'),('${C}'),('${D}'),('${E}');
INSERT INTO public.approved_players(user_id) VALUES ('${A}'),('${B}'),('${C}'),('${D}');           -- E is not approved
INSERT INTO public.profiles(user_id, name, friend_code) VALUES ('${A}','a','AAAAAA'),('${B}','b','BBBBBB'),('${C}','c','CCCCCC'),('${D}','d','DDDDDD'),('${E}','e','EEEEEE');
INSERT INTO public.friendships(requester, addressee, status) VALUES ('${A}','${B}','accepted'),('${C}','${A}','pending'),('${E}','${A}','accepted');
`);

type Who = { role: "authenticated" | "anon"; uid: string | null };
const as = (uid: string): Who => ({ role: "authenticated", uid });
const ANON: Who = { role: "anon", uid: null };
async function attempt(who: Who, topic: string, sql: string): Promise<{ ok: boolean; rows: number }> {
  await db.exec("BEGIN");
  try {
    await db.exec(`SELECT set_config('request.jwt.claims', '${JSON.stringify({ sub: who.uid ?? "" })}', true); SELECT set_config('realtime.topic', '${topic.replaceAll("'", "''")}', true); SET LOCAL ROLE ${who.role};`);
    const r = await db.query<{ n: number }>(sql);
    return { ok: true, rows: Number(r.rows[0]?.n ?? r.affectedRows ?? 0) };
  } catch { return { ok: false, rows: 0 }; } finally { await db.exec("ROLLBACK"); }
}
/** Realtime's own test: may this user insert a broadcast message on the topic? */
const canSend = async (who: Who, topic: string, extension = "broadcast") =>
  (await attempt(who, topic, `WITH x AS (INSERT INTO realtime.messages(topic, extension) VALUES ('${topic.replaceAll("'", "''")}', '${extension}') RETURNING 1) SELECT count(*)::int AS n FROM x`)).ok;
/** …and may they read a broadcast message that is there? */
async function canListen(who: Who, topic: string, extension = "broadcast") {
  await db.exec(`DELETE FROM realtime.messages; INSERT INTO realtime.messages(topic, extension) VALUES ('${topic.replaceAll("'", "''")}', '${extension}')`);
  const r = await attempt(who, topic, `SELECT count(*)::int AS n FROM realtime.messages`);
  return r.ok && r.rows > 0;
}

let failed = 0, n = 0;
const check = (what: string, got: boolean, want: boolean) => { n++; if (got !== want) failed++; console.log(`${got === want ? "ok  " : "FAIL"} ${what}: ${got}${got === want ? "" : ` (expected ${want})`}`); };
const topic = (u: string) => `world:${u}`;

check("A sends on own channel", await canSend(as(A), topic(A)), true);
check("A cannot send on friend B's channel", await canSend(as(A), topic(B)), false);
check("B cannot send on A's channel", await canSend(as(B), topic(A)), false);
check("A listens to own channel", await canListen(as(A), topic(A)), true);
check("friend B listens to A", await canListen(as(B), topic(A)), true);
check("A listens to friend B", await canListen(as(A), topic(B)), true);
check("pending request C cannot listen to A", await canListen(as(C), topic(A)), false);
check("A cannot listen to pending C", await canListen(as(A), topic(C)), false);
check("stranger D cannot listen to A", await canListen(as(D), topic(A)), false);
check("stranger D cannot send on A's channel", await canSend(as(D), topic(A)), false);
check("unapproved E (friend row exists) cannot listen to A", await canListen(as(E), topic(A)), false);
check("unapproved E cannot send on own channel", await canSend(as(E), topic(E)), false);
check("A cannot listen to unapproved E either", await canListen(as(A), topic(E)), false);
check("signed-out visitor cannot listen to A", await canListen(ANON, topic(A)), false);
check("signed-out visitor cannot send on A's channel", await canSend(ANON, topic(A)), false);
check("presence is not opened on world channels (listen)", await canListen(as(B), topic(A), "presence"), false);
check("presence is not opened on world channels (send)", await canSend(as(A), topic(A), "presence"), false);
for (const bad of ["world:", "world:abc", `world:${A}x`, `World:${A}`, `other:${A}`, `world:${A}:extra`, "world:' or 1=1 --", ""]) {
  check(`malformed topic "${bad}" cannot be listened to`, await canListen(as(A), bad), false);
  check(`malformed topic "${bad}" cannot be sent on`, await canSend(as(A), bad), false);
}
check("another channel family is untouched by these policies (no access granted)", await canListen(as(A), "inbox"), false);

console.log(`\n${n - failed}/${n} checks passed`);
if (failed) process.exit(1);
