const fs = require("node:fs");
const { neon } = require("@neondatabase/serverless");
const line = fs.readFileSync(".env.local", "utf8").split(/\r?\n/).find((x) => x.startsWith("DATABASE_URL="));
if (!line) throw new Error("DATABASE_URL is missing");
const url = line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
const sql = neon(url);
(async () => {
  const [identity] = await sql`select current_database() as database, current_user as role`;
  const tables = await sql`select table_name from information_schema.tables where table_schema=current_schema() and table_type='BASE TABLE' order by table_name`;
  const columns = await sql`select table_name,column_name from information_schema.columns where table_schema=current_schema() and table_name in ('account_settings','alert_logs','mt5_order_queue','opportunities','trades') order by table_name,ordinal_position`;
  const counts = await sql`select (select count(*) from account_settings) as settings, (select count(*) from opportunities) as opportunities, (select count(*) from trades) as trades, (select count(*) from alert_logs) as alerts`;
  process.stdout.write(JSON.stringify({ database: identity.database, role: identity.role, tables: tables.map((row) => row.table_name), columns: Object.groupBy(columns, x => x.table_name), counts: counts[0] }));
})().catch((error) => {
  process.stderr.write(String(error.message).replace(/postgres(ql)?:\/\/[^\s]+/g, "[redacted]"));
  process.exitCode = 1;
});
