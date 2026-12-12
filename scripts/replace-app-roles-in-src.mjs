import fs from 'fs';
import path from 'path';

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') walk(p);
    else if (/\.tsx?$/.test(entry.name)) {
      let t = fs.readFileSync(p, 'utf8');
      const o = t;
      const reps = [
        [/role === 'owner'/g, "role === 'admin'"],
        [/role === 'dispatcher'/g, "role === 'dispatch'"],
        [/role !== 'owner'/g, "role !== 'admin'"],
        [/role !== 'dispatcher'/g, "role !== 'dispatch'"],
        [/member\.role === 'owner'/g, "member.role === 'admin'"],
        [/member\.role === 'dispatcher'/g, "member.role === 'dispatch'"],
        [/'auth\.role\.owner'/g, "'auth.role.admin'"],
        [/'auth\.role\.dispatcher'/g, "'auth.role.dispatch'"],
        [/'team\.role\.owner'/g, "'team.role.admin'"],
        [/'team\.role\.dispatcher'/g, "'team.role.dispatch'"],
      ];
      for (const [re, next] of reps) t = t.replace(re, next);
      if (t !== o) {
        fs.writeFileSync(p, t);
        console.log('updated', p);
      }
    }
  }
}

walk(path.join(process.cwd(), 'src'));