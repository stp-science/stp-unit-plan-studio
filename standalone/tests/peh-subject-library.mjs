import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

// Run the production grouping and curriculum lookup with saved-plan fixtures.
// No database, network, AI or write operations are available in this context.
const source = await readFile(new URL('../public/assets/curriculum_studio/v5/guide.js', import.meta.url), 'utf8');
const aliases = source.slice(source.indexOf('const PEH_SUBJECT'), source.indexOf('let guides ='));
const grouping = source.slice(source.indexOf('function guideSubject(g)'), source.indexOf('function returnToSubjects()'));
const canonical = 'Physical Education & Health';
const names = [
  'Health & PE', 'Health and PE', 'Physical Education & Health',
  'Physical Education and Health', 'Health and Physical Education',
  'Health & Physical Education', 'PE & Health', 'PE and Health',
  'Physical Education', 'HPE', 'PEH', '  PHYSICAL   EDUCATION&HEALTH  '
];
const units = names.map((subject, i) => ({
  id: `unit-${i}`, subject, topic: 'Wellbeing', year: 7 + i % 4,
  statements: {knowledge: [{id: `k${i}`, text: 'Original curriculum wording'}], practices: []},
  selected: {knowledge: [`k${i}`], practices: []},
  plan: {subject, title: 'Wellbeing', focuses: [{title: 'Original focus', knowledge: 'Original content'}]},
  mapRef: {department_id: i + 1, topic_id: `topic-${i}`}, updated: '2026-11-26T01:00:00Z'
}));
const otherUnits = ['Health', 'Health Studies', 'Outdoor Education', 'Science', 'Prep'].map((subject, i) => ({id: `other-${i}`, subject}));
const docs = [{id: 'health-pe-2026', subject: 'Health and Physical Education', learningArea: 'Health and Physical Education', years: [7, 8, 9, 10], subjects: ['Health', 'Physical Education']}];
const guides = [...units, ...otherUnits, {id: 'source-only', docId: 'health-pe-2026'}];
const original = JSON.stringify(guides);
const freeze = value => {if (value && typeof value === 'object') {Object.values(value).forEach(freeze); Object.freeze(value);} return value;};
freeze(guides);
const context = vm.createContext({guides, docs, requestedSubject: canonical});
vm.runInContext(aliases + grouping, context);
const evaluate = text => vm.runInContext(text, context);

for (const subject of names) {
  context.subject = subject;
  assert.equal(evaluate('guideSubject({subject})'), canonical, subject);
  assert.equal(evaluate('subjectAlias(subject)'), 'health and physical education', subject);
}
const groups = evaluate('guideGroups()');
const peh = groups.filter(group => group.name === canonical);
assert.equal(peh.length, 1, 'Both locations must become one subject');
assert.equal(peh[0].plans.length, units.length + 1, 'All legacy labels and source-only units must be counted');
for (const unit of [...units, guides.at(-1)]) assert(peh[0].plans.includes(unit), 'Keep each original plan object and ID');
assert.equal(new Set(groups.flatMap(group => group.plans.map(plan => plan.id))).size, guides.length, 'No plan may disappear or be duplicated');
for (const subject of ['Health', 'Health Studies', 'Outdoor Education', 'Science', 'Prep', 'English as an Additional Language']) {
  assert(groups.some(group => group.name === subject), `Keep unrelated subject ${subject} separate`);
}
assert.equal(JSON.stringify(guides), original, 'Do not rewrite saved subjects, drafts, statements, choices, links or timestamps');

// Existing map links use the same production normalisation as the library.
for (const subject of names) {
  context.requestedSubject = evaluate(`guideSubject({subject:${JSON.stringify(subject)}})`);
  assert.equal(evaluate('guideGroups().filter(group => group.name === "Physical Education & Health").length'), 1);
}

// The canonical name must still find the correct Ministry source for new plans.
const lookup = source.slice(source.indexOf('  const yd = docs.filter'), source.indexOf('  if (matches.length && G.docId'));
for (const subject of names) {
  context.G = {subject, year: 9};
  context.JUNIOR = [7, 8, 9, 10];
  const matches = evaluate(`(() => {${lookup}; return matches;})()`);
  assert.equal(matches.length, 1, `Curriculum lookup: ${subject}`);
  assert.equal(matches[0].id, 'health-pe-2026');
}
const choices = source.match(/const subjectNames = (.*);/)[1];
context.yd = docs;
const suggestions = evaluate(choices);
assert(suggestions.includes(canonical), 'New units offer the agreed department name');
assert(!suggestions.includes('Health and Physical Education') && !suggestions.includes('Physical Education'), 'Combined aliases do not reappear in subject suggestions');
assert(suggestions.includes('Health'), 'Health curriculum discipline remains available');

console.log(`PASS: ${names.length} PE/Health label variants combine into one subject; every original plan and its content is retained; curriculum lookup and new-unit subject choices work.`);
