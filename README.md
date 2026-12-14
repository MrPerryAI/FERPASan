# FERPA Sanitizer

**Hide student names in your real Word, Excel, PowerPoint and PDF files before you use AI. Then put the real names back.**

[![Download FERPA Sanitizer](https://img.shields.io/badge/Download-FERPA_Sanitizer-0f766e?style=for-the-badge)](https://mrperryai.github.io/FERPASan/)
[![Download FERPA-san Edition](https://img.shields.io/badge/Download-FERPA--san_Edition-ff6fa8?style=for-the-badge)](https://mrperryai.github.io/FERPASan/)
[![Try it in your browser](https://img.shields.io/badge/Try_it-in_your_browser-6d4ae0?style=for-the-badge)](https://mrperryai.github.io/FERPASan/FERPA-Sanitizer.html)

[![Build and deploy](https://github.com/MrPerryAI/FERPASan/actions/workflows/pages.yml/badge.svg)](https://github.com/MrPerryAI/FERPASan/actions/workflows/pages.yml)

`Emma Johnson turned in her essay.` → `Fluffy Unicorn 45 turned in her essay.`

## Works on your real files, not just pasted text

Most anonymizers make you copy and paste text. FERPA Sanitizer opens the actual file, swaps the names, and hands you back the **same kind of file** with everything else untouched.

| File | What gets cleaned | What stays exactly the same |
|---|---|---|
| **Word** (.docx) | Body text, tables, headers and footers, footnotes, comments, tracked changes, text boxes, picture alt text, file properties | Fonts, formatting, layout, images |
| **Excel** (.xlsx) | Cells, "Student Name" / "First Name" / "Last Name" columns, sheet names, comments, chart labels, student ID numbers | Formulas (updated to match), formatting, other sheets |
| **PowerPoint** (.pptx) | Slides, speaker notes, tables, comments | Design, animations, images |
| **PDF** | All the text | Saved as a clean .txt file, which is what AI tools read best |
| **Text / CSV** | Everything | Structure and columns |

Plus:
- 🔒 **Private.** It runs entirely in your web browser. Nothing is uploaded, and it works with Wi-Fi off.
- 🔑 **Reversible.** A private **key** turns the code names in the AI's answer back into real names, in pasted text or in a whole file.
- 📅 **Consistent.** Reuse your key and each student keeps the same code name week after week.
- 🧑‍🏫 **Made for teachers.** Three steps, no install, no account. Free and open source.

## Get it

**Easiest:** go to **[mrperryai.github.io/FERPASan](https://mrperryai.github.io/FERPASan/)** and click **Download**. Save the file to your Desktop and double-click it whenever you need it. It works with no internet connection.

You can also click **Open in browser** on that page and use it right there. That's private too: your files are processed on your computer, not on a server.

### Two editions

Both editions do exactly the same thing. Pick the one you like.

| Standard Edition | FERPA-san Edition |
|---|---|
| [![Standard Edition](docs/standard-edition.png)](https://mrperryai.github.io/FERPASan/) | [![FERPA-san Edition](docs/ferpa-san-edition.png)](https://mrperryai.github.io/FERPASan/) |
| Clean and calm. Light and dark mode. | A PC-98 style visual novel. FERPA-san, the school's privacy librarian, walks you through each step. |

**Meet FERPA-san.** She has teal hair, a padlock hair clip, and a golden key on her ribbon. Her plush, Fluffy Unicorn #45, rides on her shoulder. Her picture is drawn fresh on your computer: the vector art is shrunk and reduced to a 16-color PC-98 palette with ordered dithering. Her expression changes as you work. She thinks while she scans, beams when she's done, turns serious about your key, and sweats if something goes wrong.

---

## How to use it

### Hide names (before AI)

1. **Add files.** Drag your Word, Excel, PowerPoint, PDF or text files onto the page.
   - *Recommended:* open **"Paste your class list"** and paste your roster, one student per line. The tool then catches every name, even unusual ones.
2. **Check names.** The tool shows every name it found, the code name it will use, and a snippet of where it appeared.
   - Uncheck anything that isn't a person.
   - Names that are also everyday words (*Will*, *Grace*, *Hunter*) are flagged for a double-check.
   - Famous people and book characters (*Abraham Lincoln*, *Atticus Finch*) are listed but left unchecked, so essays about them aren't changed.
   - Missed someone? Type their name in **"Missed someone?"**
   - Don't like a code name? Click 🎲 to pick another.
3. **Download.**
   - Download the **-sanitized** files. These are safe to give to AI.
   - Download the **key** and keep it private. **Never upload the key to an AI tool.**

### Put names back (after AI)

1. Click **Put names back** at the top.
2. Add your key (if you just made one, it's already loaded).
3. Paste the AI's answer, or drop in a file it gave you. Real names appear right away. Click **Copy text** or **Download**.

### Reuse the same code names next week

On the first screen, open **"Reuse a key from before"** and choose your old key. Each student keeps the same code name, and everyone in that key is recognized automatically.

---

## How code names are chosen

Each student gets a code name like **Fluffy Unicorn 45**:

| Real | Code name | Why |
|---|---|---|
| Emma Johnson | Fluffy Unicorn 45 | Full name → full code name |
| Emma | Fluffy | First name alone → the silly word |
| Johnson | Unicorn 45 | Last name alone → creature + number |
| Johnson, Emma | Unicorn 45, Fluffy | Gradebook order is kept |
| Mrs. Johnson | Mrs. Unicorn 45 | Family members share the creature, like a real family name |
| emma.johnson@school.org | fluffy.unicorn45@example.com | Emails, phone numbers and student IDs are replaced too |

- **Random.** Code names are picked at random and don't use initials, so they reveal nothing about the student.
- **Consistent.** The same student gets the same code name across every file you process together, and across weeks if you reuse your key.
- **Easy to reverse.** Whimsical words like "Fluffy" or "Zesty" almost never appear in schoolwork, so putting real names back is accurate. Words that already appear in your files are never used as code names.
- **The number keeps students apart**, even when two code names look similar.

## How names are found

1. **Your class list** (most accurate) and any **key** you loaded. Full names, first names, last names and middle names on their own all work. Names on the list are hidden whatever the casing (`jaxxon`, `JAXXON`), with accents or without (`José`, `Jose`), with straight or curly apostrophes, with a possessive (`Jaxxon's`), joined by underscores or dots (`Jaxxon_Essay.docx`), and when a long name is split across a hyphenated line break. The same replacements are applied to the file name of the finished file. Names that are also ordinary words (*Will*, *Hope*) are only hidden when capitalized, even on the list, so *I will go* stays as written.
2. **Column headings** in spreadsheets and tables, such as "Student Name", "First Name", "Last Name", `Last_Name`, `LName` or "Parent/Guardian". If a table has no headings, a column that is mostly surnames is treated as a last-name column.
3. **Ordinary sentences**, using built-in lists of about **9,000 first names** (US Social Security baby names plus other open datasets) and **25,000 last names** (US Census 2010). The tool also catches:
   - the last name after a first name ("Emma Johnson", "Maria de la Cruz")
   - titles ("Mrs. Okafor", "Dr. Patel", "Coach Davis")
   - gradebook order, anywhere in a line ("Johnson, Emma - 85%")
   - unfamiliar first names before a common last name ("Oluwaseun Adams")
   - **words the lists have never seen.** Any word that is not ordinary English, not a place or school term, and not in the name lists ("Jaxxon", "Oluwaseun", "D'Andre") is offered for review, capitalized, ALL CAPS or lowercase. If it sits where a name goes ("Dear Jaxxon,", "Jaxxon turned in", "Student: Jaxxon", "Jaxxon's essay", a sign-off, the start of a gradebook line) it is ticked and tagged **Unfamiliar name**. Anywhere else it is listed unticked under **"Might be names"** as **Unfamiliar word**. The word list for "ordinary English" holds about 40,000 base words, and plurals, *-ed*, *-ing* and *-ly* forms are recognized from them.
   - **everyday words used as names** (*Storm*, *Bishop*, *Ocean*, *Summer*), when something marks them as a person: a greeting, "turned in", "'s essay", a label such as "Student:", a capital in the middle of a sentence, or a surname right after them. These are unticked unless the position is a clear one.
4. **Contact details:** email addresses, phone numbers, and student ID numbers (6–10 digits). Each can be turned off under **"Also hide…"**.

### Last names

Last names show up in more shapes than first names, so they get extra handling:

| In your file | What happens |
|---|---|
| `Johnson` on its own, after "Emma Johnson" appeared anywhere | Gets Emma's last-name code (`Unicorn 45`), every time, including `JOHNSON` |
| `Maria Garcia Lopez`, later `Garcia Lopez`, `Maria Garcia` or just `Lopez` | One person. Each half of a double surname maps to the same code |
| `Emma Smith-Jones`, later `Emma Smith` | One person. The same goes for "Cruz" from "de la Cruz" |
| `Emma Rose Johnson`, later `Emma Rose` | One person. The middle name is dropped |
| `E. Johnson` | Becomes Emma's full code name, if only one person fits |
| `Ramirez was late` (never seen with a first name) | Listed under **"Might be names"** with a **Last name?** tag, unchecked. Tick it if it's a student |

Names that are far more often surnames than first names (Johnson, Williams, Davis, Smith) are always treated as last names when they stand alone.

It also knows what *isn't* a student:
- everyday words: "Noah's **Math** homework" isn't "Noah Math", and "Long ago" isn't guessed to be someone called Long
- place and school names: "New York", "Johnson County", "Wilson Elementary"
- famous people and history-book titles ("Martin Luther King", "President Lincoln"), which are listed unchecked

After making the files, the tool **re-reads the finished files** and lists anything that still looks like a name, including stray last names and unfamiliar words, so you can go back and add it. Words you left unticked on the review screen are not listed again.

Because recall matters more than precision here, expect a few extra entries under "Might be names". In ordinary text with no student names, about 1 word in 100 is offered (proper nouns such as *Florence* or *Socratic*, brand names, and typos in lowercase text). Nothing is ticked by default in that case, so nothing in the text is changed unless you tick it.

## What it can't do (yet)

| Limit | Why, and what to do |
|---|---|
| Text inside **pictures**, screenshots or scanned pages | Reading pictures (OCR) would add roughly 15 MB to the file. The tool warns you when a file has pictures, so you can check them yourself. |
| A PDF's **layout** | PDFs come out as a clean **.txt** file. That's what AI tools read best anyway. A scanned PDF has no text to read. |
| Old **.doc / .xls / .ppt** files | These old binary formats can't be edited safely in a browser. Use *File → Save As* to make a .docx/.xlsx/.pptx (the tool shows you how). For Google Docs, use *File → Download → Microsoft Word*. |
| A student whose name is also an everyday word (*Summer*, *Major*, *Storm*) with nothing around it that marks a person, such as "Summer is a 9th grader" | Without the class list the tool cannot tell *Summer* the student from *summer* the season, so it only catches these in clear positions. Add the names to your class list or under "Missed someone?". |
| Names inside files that are embedded in another file | A chart in a .pptx or .docx can carry its own small Excel workbook, and Word can carry attached files. Those embedded files are not opened. Check them yourself. |
| Letter-spaced or image-like text | A name drawn with spaces between letters ("J a m a a l") or split by a PDF's layout into pieces that are not on the same line is not recognized. |
| Perfection | **Always skim the sanitized file before you share it.** This tool helps you follow FERPA, but it is not legal advice. |

---

## For developers

No frameworks, no server. Plain HTML, CSS and JavaScript.

```
index.html             The page (loads css/, js/ and vendor/ separately, handy while editing)
css/styles.css         Styles: Standard (light/dark) + FERPA-san Edition (PC-98 theme)
js/zip.js              Tiny ZIP reader/writer using the browser's built-in CompressionStream
js/names-big.js        GENERATED name lists (see tools/build-names.py)
js/names-data.js       Hand-picked lists, everyday-word names, code-name word lists
js/engine.js           Name detection, code names, find/replace matcher, key CSV
js/office.js           Reads and rewrites .docx/.xlsx/.pptx XML, PDF text, text/CSV
js/mascot.js           FERPA-san: vector art, PC-98 dithering, visual-novel dialogue
js/app.js              The screens and buttons
vendor/pdfjs/          pdf.js 3.11 legacy build (Apache-2.0)
vendor/fonts/          DotGothic16, Latin subset (SIL OFL), FERPA-san Edition only
tools/build.mjs        Bundles everything into the two single-file editions
tools/build-names.py   Downloads the public datasets and regenerates js/names-big.js (name lists and the everyday-word list)
tests/names.test.js    Regression tests for name detection (run with node, no dependencies)
tests/leak.test.js     Leak validation: about 250 invented names x realistic teacher text. Fails on any name that is neither replaced nor flagged
tests/roster.test.js   Class list path: casing, accents, apostrophes, split runs in .docx/.pptx/.xlsx, text, CSV, PDF text
tests/falsepos.test.js Noise check: how many ordinary words are offered for review in text with no names
tests/minidom.js       A tiny XML DOM so the Office tests run in plain node
site/index.html        The GitHub Pages landing page with the download buttons
.github/workflows/     Builds both editions and deploys the site on every push to main
```

**Rebuild the single files after editing:**

```bash
node tools/build.mjs          # writes both editions
python3 tools/build-names.py  # only if you want to refresh the name lists
node tests/names.test.js      # name-detection tests
node tests/leak.test.js       # leak validation (about a minute); add --report for the per-context table
node tests/roster.test.js     # class list and file-format tests
node tests/falsepos.test.js   # noise check; add --list to see the words
```

Commit the rebuilt `FERPA-Sanitizer*.html` files along with your changes. The **Build and deploy** workflow runs the tests and rebuilds them on every push and pull request, and fails if a test fails or the committed copies are out of date. On `main` it then publishes the landing page and both editions to GitHub Pages.

While you work, open `index.html` directly in a browser. Add `?edition=ferpasan` to the address to see the FERPA-san Edition. The scripts are classic (non-module) on purpose, so everything runs over `file://`.

**Technical notes**

- Word often splits one word across several formatting "runs" (`<w:t>Em</w:t><w:t>ma</w:t>`). Text is matched per paragraph, then the edits are mapped back onto the original runs, so formatting is kept.
- Also covered: headers, footers, footnotes, comments, tracked deletions, text boxes, alt text, document properties, Excel shared strings, sheet names, formulas, comments, chart labels, pivot caches, `mailto:` links, and student IDs stored as numbers.
- Unchanged parts of the ZIP (images and so on) are copied byte-for-byte.
- pdf.js runs on the main thread (its worker script is included as a normal script), so PDFs work even from a double-clicked file.
- Code names use `crypto.getRandomValues`.
- The key is a CSV file (`Type, Real name or info, Code name`) that opens in Excel. Lines starting with `#` are comments.

**Custom FERPA-san art.** Got commissioned art? In `js/mascot.js`, set `MASCOT_IMAGES` to one picture per mood (`happy`, `cheer`, `think`, `proud`, `serious`, `oops`, `wink`) as data URLs. They go through the same PC-98 dithering. Or replace `MASCOT_SVG` and keep its mood groups.

## Credits and licenses

- FERPA Sanitizer: MIT. See [LICENSE](LICENSE).
- [pdf.js](https://github.com/mozilla/pdf.js) by Mozilla: Apache-2.0 (`vendor/pdfjs/LICENSE`).
- [DotGothic16](https://github.com/fontworks-fonts/DotGothic16) by Fontworks: SIL Open Font License (`vendor/fonts/OFL.txt`).
- First names: US Social Security Administration baby names (public domain, via [hadley/data-baby-names](https://github.com/hadley/data-baby-names)) and [@stdlib](https://github.com/stdlib-js/stdlib) first-name datasets (Apache-2.0).
- Last names: US Census Bureau 2010 surnames (public domain).
- Everyday-word lists: [SCOWL](http://wordlist.aspell.net/) via [wordlist-english](https://www.npmjs.com/package/wordlist-english).
