// False-positive cost: plain text with no student names in it. Everything the tool offers here is noise.
// "ticked" items would be replaced by default (worst case); "unticked" items just sit in "Might be names".
// Run: node tests/falsepos.test.js   (add --list to see what was flagged)
const path = require('node:path');
for (const f of ['names-big', 'names-data', 'engine']) require(path.join(__dirname, '..', 'js', f + '.js'));
const E = globalThis.FEngine;

const SAMPLE = [
  // history
  'The Industrial Revolution changed how people lived in the United States. Factories in Massachusetts and Pennsylvania hired thousands of workers, and railroads connected the Atlantic coast to the Mississippi River. By 1900 many families had moved from farms to cities such as Chicago and Cleveland.',
  'Our class compared the Declaration of Independence with the Constitution. We discussed why the Articles of Confederation were too weak and how the Bill of Rights protected individual freedoms. During the Great Depression, the New Deal created programs that put people back to work.',
  'In Mesopotamia, farmers used the Tigris and Euphrates to water their crops. The Roman Empire later built roads and aqueducts across Europe, and trade along the Silk Road carried goods between China and the Mediterranean.',
  // science
  'Lab report: We measured how temperature affects the rate of photosynthesis in elodea. The control group stayed at room temperature while the experimental groups were placed in a water bath. Our hypothesis was supported, although the thermometer may have been inaccurate. Next time we will repeat each trial three times and record the data in a spreadsheet.',
  'Mitochondria release energy through cellular respiration. The Pythagorean Theorem is used in physics to find the magnitude of a vector, and Newton described the relationship between force, mass, and acceleration. Students should review chapter 4 before the quiz on Thursday.',
  // math
  'Word problem: A bus leaves the school at 7:45 a.m. and travels 18 miles at an average speed of 36 miles per hour. How many minutes does the trip take? Show your work, circle the answer, and check it using the inverse operation. Extra credit is available for solving the problem two different ways.',
  // ELA feedback
  'Your introduction is engaging, but the thesis statement needs to be more specific. The second paragraph has strong evidence from the text, although the quotation is not cited correctly. Try using a transition such as however or in contrast. Proofread for run-on sentences and check your spelling, especially irregular verbs. Overall this is a thoughtful draft and the revision should be quick.',
  'The author uses imagery and symbolism to show how the narrator feels about leaving home. In the final chapter the setting changes from the farm to the city, which mirrors the theme of change. The conflict is both internal and external, and the resolution leaves the reader thinking about what comes next.',
  // teacher announcements, email
  'Reminder: conferences are next week. Please sign in at the front office, bring your Chromebook, and check Google Classroom for the updated schedule. Homework is due on Friday and late work will lose ten percent. The PTA is holding a book fair in the library, and the PE department needs volunteers for field day. Our IEP and 504 meetings are scheduled for the afternoon.',
  'Thank you for your patience while we finish report cards. Grades will be posted in the portal by Monday morning, and any questions about attendance should go to the main office. The district calendar shows that the next teacher workday is in November, and the spring break dates will be posted online.',
  'Hi everyone, I wanted to share a few ideas for next semester. We can try station rotation for the Spanish unit, use Kahoot for review games, and add a short reflection at the end of each lesson. Let me know if the schedule works, and have a great weekend.',
  // student writing with mixed case and lowercase slang and typos
  'i think the main reason the south lost was that they had fewer factories and less food. my group made a poster about the economy and we put it on the wall next to the map of the Union and the Confederacy. it was really fun but we ran out of time to finish the timeline lol.',
  'Dear Principal, I am writing to ask if our class can have an extra recess. We have worked very hard on our science projects, and I believe a break would help us focus. Thank you for considering my request. Sincerely, a fifth grade student.',
  // A second sample, written after the rules were fixed and not used to tune them.
  'Objectives: Students will describe the water cycle and explain how evaporation, condensation, and precipitation move water around the planet. Materials: markers, chart paper, a clear plastic bag, and the Weather Journal. Assessment: exit ticket and a short written explanation.',
  'Our field trip to the Natural History Museum is on October 14. Permission slips must be signed and returned by Wednesday. Students should wear comfortable shoes, bring a bagged lunch, and arrive by 8:15. Chaperones will meet in the cafeteria. The bus leaves at 8:45 and returns around 2:30.',
  'The Hungry Caterpillar ate through one apple, two pears, and three plums before building a cocoon. We read the story twice, drew the life cycle in our notebooks, and compared it with how a frog develops. Kindergarten students loved the pop-up book from the library.',
  'During the Renaissance, artists in Italy studied perspective and anatomy. Merchants in Florence and Venice grew wealthy, and the printing press spread new ideas across Europe. Later, the Scientific Revolution challenged old beliefs about the sun and the planets.',
  'Fractions can be added only when the denominators match. To add one half and one third, rewrite both with a common denominator of six. Then add the numerators and simplify. Check with a number line or fraction bars if you are unsure.',
  'Behavior update: the class has been working quietly during independent reading, and most students are turning in homework on time. We are practicing how to disagree respectfully during Socratic seminar. Several students are ready for the advanced reading group, and a few need extra help with decoding multisyllabic words.',
  'Mid-unit reflection: What was the most difficult part of the project? Which source did you trust the most, and why? How did your group divide the work? Write at least five sentences and use two vocabulary words from the word wall.',
  'Please remember that cell phones stay in backpacks during class. If a device is out, I will hold it until the end of the period. Chromebooks should be charged at home, and headphones are allowed only during silent work time with permission.',
  'Cleanup crew for Friday: wipe the tables, stack the chairs, return the markers to the bins, and recycle the scrap paper. Thank you for taking care of our room. Have a wonderful weekend, and see you Monday!',
];
const text = SAMPLE;
const words = text.join(' ').match(/[\p{L}][\p{L}'’-]*/gu) || [];
const found = E.detect({ paragraphs: text, tables: [] }, '', null, { emails: false, phones: false, ids: false });
const ticked = found.people.filter((p) => p.confidence !== 'maybe');
const unticked = found.people.filter((p) => p.confidence === 'maybe');

const list = (a) => a.map((p) => E.displayName(p)).join(', ');
console.log(`${words.length} words of plain text with no student names`);
console.log(`ticked by default (would be replaced): ${ticked.length}${ticked.length ? '  ' + list(ticked) : ''}`);
console.log(`listed unticked under "Might be names": ${unticked.length}${process.argv.includes('--list') ? '\n  ' + list(unticked) : ''}`);

let failed = 0;
const check = (label, ok, detail) => { if (!ok) { failed++; console.log('FAIL  ' + label + (detail ? '\n      ' + detail : '')); } else console.log('ok    ' + label); };
// Nothing should be replaced by default in plain text, and the unticked list should stay short.
check('plain text: nothing is ticked by default', ticked.length === 0, list(ticked));
check('plain text: under 2% of words are offered for review (' + unticked.length + ' of ' + words.length + ')', unticked.length / words.length < 0.02, list(unticked));
console.log(failed ? '\n' + failed + ' FAILED' : '\nAll passed');
process.exit(failed ? 1 : 0);
