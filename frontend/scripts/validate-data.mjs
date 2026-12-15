// Validates ../data/portfolio.json against the JSON Schema plus a few semantic rules
// the schema can't express. Runs in CI before every build, and locally via `npm run validate:data`.
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(here, '..', process.env.PORTFOLIO_DATA_DIR ?? '../data');
const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));

const schema = read('portfolio.schema.json');
const data = read('portfolio.json');

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

const problems = [];
if (!validate(data)) {
  for (const e of validate.errors ?? []) problems.push(`${e.instancePath || '/'} ${e.message}`);
}

const dupes = (label, ids) => {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) problems.push(`duplicate ${label} id "${id}"`);
    seen.add(id);
  }
};
dupes('section', (data.sections ?? []).map((s) => s.id));
dupes('experience', (data.experience ?? []).map((e) => e.id));
dupes('education', (data.education ?? []).map((e) => e.id));
dupes('project', (data.projects ?? []).map((p) => p.id));
dupes('skill category', (data.skills?.categories ?? []).map((c) => c.id));

const checkRange = (where, start, end) => {
  if (start && end && end < start) problems.push(`${where}: end ${end} is before start ${start}`);
};
for (const e of data.experience ?? []) for (const r of e.roles ?? []) checkRange(`${e.company} / ${r.title}`, r.start, r.end);
for (const e of data.education ?? []) checkRange(e.institution, e.start, e.end);

const resume = data.resume;
if (resume?.file && !resume.url && !fs.existsSync(path.join(dataDir, resume.file))) {
  problems.push(`resume.file "${resume.file}" not found in ${dataDir}`);
}
if (resume?.file && /[\\/]/.test(resume.file)) problems.push('resume.file must be a plain file name inside the data folder');

if (problems.length) {
  console.error(`\n✖ portfolio.json has ${problems.length} problem(s):\n`);
  for (const p of problems) console.error(`  • ${p}`);
  console.error('');
  process.exit(1);
}
console.log('✔ portfolio.json is valid');
