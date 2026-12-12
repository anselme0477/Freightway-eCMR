/**
 * One-off helper: extract CREATE OR REPLACE FUNCTION blocks from migrations
 * that mention owner/dispatcher and emit role-renamed SQL (last wins per function).
 */
import fs from 'fs';
import path from 'path';

const migrationsDir = path.join(process.cwd(), 'supabase', 'migrations');
const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();

const fnRe =
  /CREATE OR REPLACE FUNCTION\s+([\w.]+)\s*\([\s\S]*?\$\$[\s\S]*?\$\$;/gi;

function transform(sql) {
  return sql
    .replace(/ARRAY\['owner', 'dispatcher'\]/g, "ARRAY['admin', 'dispatch']")
    .replace(/ARRAY\['dispatcher', 'owner'\]/g, "ARRAY['admin', 'dispatch']")
    .replace(/\('owner', 'dispatcher'\)/g, "('admin', 'dispatch')")
    .replace(/IN \('owner', 'dispatcher'\)/g, "IN ('admin', 'dispatch')")
    .replace(/role IN \('owner', 'dispatcher'\)/g, "role IN ('admin', 'dispatch')")
    .replace(/ARRAY\['owner'\]/g, "ARRAY['admin']")
    .replace(/ARRAY\['dispatcher'\]/g, "ARRAY['dispatch']")
    .replace(/WHEN 'dispatcher' THEN/g, "WHEN 'dispatch' THEN")
    .replace(/WHEN 'owner' THEN/g, "WHEN 'admin' THEN")
    .replace(/WHEN 'owner' THEN 0 WHEN 'dispatcher'/g, "WHEN 'admin' THEN 0 WHEN 'dispatch'")
    .replace(/CASE m\.role WHEN 'owner' THEN 0 WHEN 'dispatcher' THEN 1/g,
      "CASE m.role WHEN 'admin' THEN 0 WHEN 'dispatch' THEN 1")
    .replace(/'owner', 'active'/g, "'admin', 'active'")
    .replace(/'owner', 'active'\)/g, "'admin', 'active')")
    .replace(/VALUES \([^)]*'owner'/g, (m) => m.replace("'owner'", "'admin'"))
    .replace(/v_target_role = 'owner'/g, "v_target_role = 'admin'")
    .replace(/m\.role = 'owner'/g, "m.role = 'admin'")
    .replace(/tm\.role = 'owner'/g, "tm.role = 'admin'")
    .replace(/tm\.role IN \('owner', 'dispatcher'\)/g, "tm.role IN ('admin', 'dispatch')")
    .replace(/Only dispatchers/g, 'Only dispatch')
    .replace(/last owner/gi, 'last admin')
    .replace(/Cannot remove the last owner/g, 'Cannot remove the last admin')
    .replace(/v_owner_count/g, 'v_admin_count');
}

const byName = new Map();
for (const file of files) {
  const text = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  if (!/owner|dispatcher/.test(text)) continue;
  let m;
  const re = new RegExp(fnRe.source, 'gi');
  while ((m = re.exec(text)) !== null) {
    const block = m[0];
    if (!/owner|dispatcher/.test(block)) continue;
    const nameMatch = block.match(/CREATE OR REPLACE FUNCTION\s+([\w.]+)/i);
    const name = nameMatch?.[1] ?? `unknown_${byName.size}`;
    byName.set(name, transform(block));
  }
}

const header = `/*
# Tenant roles: owner→admin, dispatcher→dispatch (company roles, not platform super-admin)
# Apply after prior migrations. Regenerated function bodies from migration history.
*/

ALTER TYPE public.app_role RENAME VALUE 'owner' TO 'admin';
ALTER TYPE public.app_role RENAME VALUE 'dispatcher' TO 'dispatch';

`;

const footer = '\n';
const out = header + [...byName.values()].join('\n\n') + footer;
const outPath = path.join(process.cwd(), 'supabase', 'migrations', '_generated_role_rename_functions.sql');
fs.writeFileSync(outPath, out);
console.log('Wrote', byName.size, 'functions to', outPath);