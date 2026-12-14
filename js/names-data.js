/*
 * Word lists used to find names and build code names. All local, no network.
 */
(function (global) {
  'use strict';

  const split = (s) => s.trim().split(/\s+/);

  // Common US K-12 first names across many backgrounds. Used only as a "seed" to spot
  // names in ordinary sentences — a pasted class list is always more accurate.
  const FIRST_NAMES = split(`
    Aaliyah Aaron Abby Abdul Abdullah Abel Abigail Abraham Abril Ada Adam Adan Addison Adeline Adrian Adriana Adrianna
    Agustin Ahmad Ahmed Aidan Aiden Aileen Aisha Aiyana Akira Alaina Alan Alana Alani Alayna Albert Alberto Alec
    Alejandra Alejandro Alessandra Alex Alexa Alexander Alexandra Alexandria Alexia Alexis Alfred Alfredo Ali Alia Alice
    Alicia Alina Alisha Alison Alissa Allison Alma Alondra Alyssa Amanda Amani Amara Amari Amaya Amber Amelia Amir Amira
    Amy Ana Anaya Anderson Andre Andrea Andres Andrew Andy Angel Angela Angelica Angelina Angelo Angie Anika Anita Ann
    Anna Annabelle Anne Annie Anthony Antoine Antonio Anya Aphrodite Arabella Archer Archie Aria Ariana Arianna Ariel
    Arjun Arlo Armando Arnav Arthur Arturo Aryan Asher Ashley Ashton Asia Athena Atticus Aubree Aubrey Audrey August
    Aurora Austin Autumn Ava Avery Axel Aya Ayaan Ayden Ayla Aylin Ayesha Barbara Baylee Beatrice Beau Bella Ben Benjamin
    Bennett Bentley Bernard Beth Bethany Betty Bianca Billy Blake Blakely Bobby Bodhi Brady Braxton Brayden Braylon Brenda
    Brendan Brenna Brennan Brent Brett Brian Briana Brianna Bridget Brielle Brody Brooke Brooklyn Brooklynn Bruce Bruno
    Bryan Bryce Bryson Byron Caden Caiden Caleb Callie Calvin Camden Cameron Camila Camille Camilo Candace Cara Carina
    Carl Carla Carlos Carly Carmen Carolina Caroline Carson Carter Casey Cassandra Cassidy Catalina Catherine Cayden Cecilia
    Cedric Celeste Cesar Chance Chandler Charlie Charles Charlotte Chase Chelsea Cheyenne Chloe Chris Christian Christina
    Christopher Ciara Cindy Claire Clara Clarissa Claudia Clayton Clementine Cody Colby Cole Colin Colton Connor Conor
    Cooper Cora Corbin Corey Cristian Cristina Cruz Crystal Cynthia Daisy Dakota Dallas Dalton Damian Damien Damon Dana
    Daniel Daniela Daniella Danielle Danny Dante Daphne Darius Darnell David Dawson Dean Deandre Deborah Declan Deja
    Delaney Delilah Demetrius Denise Dennis Derek Derrick Desmond Destiny Devin Devon Dexter Diana Diego Dillon Dimitri
    Dominic Dominick Donovan Dorothy Douglas Drake Dylan Easton Eden Edgar Eduardo Edward Edwin Eileen Elaine Eleanor
    Elena Eli Elias Elijah Elisa Elise Eliza Elizabeth Ella Elle Ellie Elliot Elliott Eloise Elsa Elena Emanuel Ember
    Emerson Emery Emilia Emiliano Emilio Emily Emma Emmanuel Emmett Emmy Enrique Enzo Eric Erica Erick Erik Erin Esme
    Esmeralda Esperanza Esteban Esther Ethan Eva Evan Evangeline Evelyn Everett Ezekiel Ezra Fabian Farah Fatima Felix
    Fernanda Fernando Finley Finn Fiona Francesca Francisco Frankie Franklin Freddy Gabriel Gabriela Gabriella Gabrielle
    Gael Gage Garrett Gavin Gemma Genesis Genevieve George Georgia Gerardo Gia Giana Gianna Gideon Gilberto Gina Giovanni
    Giselle Gracie Graham Grant Grayson Gregory Greta Griffin Guadalupe Guillermo Gustavo Hadley Hailey Haley Hamza Hana
    Hank Hannah Harley Harlow Harmony Harper Harrison Harry Harvey Hassan Hayden Hazel Heaven Hector Heidi Helen Henry
    Hiroshi Holden Hudson Hugo Hussein Ian Ibrahim Iker Imani Inaya Ingrid Irene Isaac Isabel Isabela Isabella Isabelle
    Isaiah Isaias Isla Ismael Israel Itzel Ivan Izabella Jace Jack Jackson Jacob Jacqueline Jada Jaden Jaime Jake Jakob
    Jalen Jamal Jamar James Jamie Jamir Jamison Jana Jane Janelle Janet Jared Jasmin Jasmine Jason Jasper Javier Javon
    Jaxon Jaxson Jayce Jayden Jaylen Jaylin Jayla Jazmin Jean Jeffrey Jenna Jennifer Jeremiah Jeremy Jesse Jessica Jesus
    Jett Jillian Jimena Jimmy Joanna Joaquin Jocelyn Joel Johan John Johnny Jonah Jonathan Jordan Jordyn Jorge Jose
    Joseph Josephine Joshua Josiah Josie Josue Journey Jovan Juan Judah Jude Julia Julian Juliana Julianna Julie Juliet
    Julio Julius Justin Kai Kaia Kailey Kaitlyn Kaleb Kali Kamari Kamila Kara Kareem Karen Karim Karina Karla Karson
    Kasey Kate Katelyn Katherine Kathryn Katie Kayden Kaylee Kayla Keegan Keira Keith Kellan Kelly Kelsey Kendall
    Kendra Kendrick Kennedy Kenneth Kenji Kenzie Keon Kevin Khalil Khloe Kiara Kieran Kimberly Kimora King Kinsley
    Kira Knox Kobe Kofi Kora Kristen Kristian Kyla Kyle Kylie Kyrie Laila Lainey Lana Landon Laura Lauren Layla Leah
    Leila Leilani Leland Leo Leon Leonardo Leslie Levi Lexi Liam Lila Liliana Lillian Lilly Lily Lincoln Linda Lindsey
    Lisa Logan Lola London Londyn Lorenzo Louis Luca Lucas Lucia Luciana Lucy Luis Luka Lukas Luke Luna Lydia Lyla
    Mackenzie Macy Maddox Madeline Madelyn Madison Mae Maeve Magnus Maia Makayla Malachi Malakai Malcolm Malia Maliyah
    Manuel Marco Marcos Marcus Margaret Maria Mariah Mariam Mariana Marisol Marissa Marley Marshall Martin Martina
    Marvin Mary Mateo Mathias Matias Matthew Mauricio Maverick Maya Mckenzie Megan Mehmet Mei Melanie Melissa Melody
    Mercy Meredith Mia Micah Michael Michaela Michelle Miguel Mila Milan Miles Miley Milo Mina Miranda Miriam
    Mohamed Mohammad Mohammed Moises Molly Monica Monique Morgan Moses Muhammad Mustafa Myles Nadia Naomi Natalia
    Natalie Nathan Nathaniel Nayeli Neha Nehemiah Nevaeh Nia Nicholas Nicole Nikolai Nina Noah Noelle Nolan Nora Norah
    Nyla Octavia Oliver Olivia Omar Orion Oscar Owen Pablo Paige Paisley Paola Paris Parker Patricia Patrick Paul Paula
    Payton Penelope Peter Peyton Phillip Phoebe Piper Precious Presley Preston Priscilla Priya Quentin Quincy Quinn
    Rachel Raelynn Rafael Raheem Rahul Ramon Randy Raphael Raquel Rashad Raul Raven Reagan Rebecca Reese Reggie
    Reginald Reid Remi Remington Renata Rhett Ricardo Richard Ricky Riley Rishi Rocco Rodrigo Roman Romeo Ronald Ronan
    Rory Rosa Rosalie Rowan Ruben Ryan Ryder Rylan Rylee Sabrina Sadie Sage Saif Salma Salvador Sam Samantha Samara
    Samir Samson Samuel Santiago Santino Sara Sarah Sasha Savannah Sawyer Scarlett Sean Sebastian Selena Serena Sergio
    Seth Shane Shawn Shayla Sheldon Shelby Sienna Sierra Silas Simon Simone Skylar Sloane Sofia Sophia Sophie Spencer
    Stella Stephanie Stephen Steven Sydney Sylvia Talia Tamara Tanner Tatiana Taylor Teagan Terrance Terrell Tessa
    Thea Theo Theodore Thiago Thomas Tiana Tiffany Timothy Tobias Tommy Tony Trent Trevor Trinity Tristan Troy Tyler
    Tyrone Tyson Uriel Valentina Valeria Valerie Vanessa Vera Veronica Victor Victoria Vincent Violet Vivian Wade
    Walker Wesley Weston Whitney William Willow Wyatt Xander Xavier Ximena Yahir Yara Yasmin Yousef Yusuf Zachary
    Zahra Zain Zander Zane Zara Zariah Zayden Zayn Zion Zoe Zoey
    Will May June April Grace Hope Joy Faith Mark Bill Rose Summer Dawn Ray Sky River Ivy Daisy Iris Jade Ruby Pearl
    Olive Hunter Mason Cash Jack Frank Sunny Angel Star Drew Gene Ginger Holly Heather Robin Wren Brooks Glen Dale
    Pat Sue Don Max Kit Nova Royal Rich Tucker Harper Lane Reed Ridge Stone Sterling Ever Legend Ace Cole
  `);

  // First names that are also everyday English words. We match these more carefully
  // (only when capitalized, and not at the start of a sentence unless a last name follows).
  const COMMON_WORD_NAMES = new Set(split(`
    will may june april august grace hope joy faith mark bill rose summer autumn dawn art ray sky river ivy lily daisy
    iris violet jasmine hazel olive ruby pearl amber crystal destiny harmony honor justice king major chase hunter mason
    cash rich guy jack frank sunny storm rain angel star patience prince page paige drew gene sage jade ginger holly
    heather robin wren charity brook brooks glen dale cliff pat sue don rod sandy rusty buddy bob ace berry cole lane
    reed ridge stone sterling ever nova journey legend royal true blue kit max tucker heaven precious mercy miller
    parker carter walker baker cooper archer taylor paris london dallas austin chandler sydney madison jordan georgia
    marshall trinity genesis
  `));

  // Words that are never names (used when guessing last names, and to filter noise).
  const NOT_NAMES = new Set(split(`
    a an the and or but nor so yet for of in on at by to from with without into onto about above below after before
    during since until than then this that these those there here when where why how what which who whom whose is are
    was were be been being am do does did done has have had having can could should would will shall may might must
    not no yes i me my mine we us our ours you your yours he him his she her hers it its they them their theirs
    mr mrs ms miss mx dr prof sir madam jr sr ii iii iv
    monday tuesday wednesday thursday friday saturday sunday january february march april may june july august
    september october november december jan feb mar apr jun jul aug sep sept oct nov dec spring summer fall autumn winter
    math maths mathematics english ela science history reading writing spelling grammar art music pe gym health
    biology chemistry physics geometry algebra calculus statistics spanish french german latin chinese japanese
    social studies economics government civics geography technology coding computer computers stem steam band choir
    orchestra theater theatre drama library lunch recess homeroom advisory
    grade grades class classes period unit chapter lesson quiz test exam final midterm homework assignment project
    essay report rubric score scores points total average mean median goal goals iep plan meeting notes note
    student students teacher teachers parent parents guardian guardians principal counselor school district room
    team group table row column page section part question questions answer answers
    good great excellent strong weak needs improvement progress shows showed made makes working works worked
    very really also just only even still always never often sometimes usually today tomorrow yesterday week weeks
    day days month months year years morning afternoon evening night
    north south east west street st road rd avenue ave lane ln drive dr court ct boulevard blvd
    american african asian european hispanic latino latina native indian
    god jesus christ christmas easter thanksgiving halloween hanukkah ramadan
    all any each every some many most more less few both either neither other another such same own
    first last next previous new old high middle elementary junior senior freshman sophomore
    okay ok please thanks thank dear hello hi hey regards sincerely best yours
    attendance absent present tardy late early behavior participation effort
    microsoft google apple amazon windows macintosh office word excel powerpoint canvas schoology zoom kahoot quizlet
    chromebook ipad iphone android youtube tiktok instagram snapchat
  `));

  // Places and institutions that are also surnames: never guessed to be a person when alone.
  const PLACES = new Set(split(`
    america africa asia europe australia antarctica canada mexico england britain ireland scotland wales france spain
    germany italy poland russia china japan korea india egypt israel greece rome paris london berlin dublin holland
    alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois
    indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana
    nebraska nevada hampshire jersey york carolina dakota ohio oklahoma oregon pennsylvania rhode tennessee texas utah
    vermont virginia washington wisconsin wyoming boston chicago houston dallas denver phoenix atlanta miami seattle
    detroit philadelphia pittsburgh baltimore cleveland columbus austin orlando memphis nashville portland sacramento
    harvard yale princeton stanford oxford cambridge duke cornell disney nike ford tesla walmart target costco netflix
    congress senate constitution democrat republican christian muslim jewish catholic buddhist hindu bible quran
  `));

  // Capitalized words that are neither names nor in the dictionary: countries, nationalities, languages,
  // religions, holidays, school tools. Used only to avoid listing them as "Might be names".
  const PROPER_NOUNS = new Set(split(`
    afghanistan albania algeria angola argentina armenia austria azerbaijan bahamas bahrain bangladesh barbados belarus
    belgium belize benin bhutan bolivia bosnia botswana brazil brunei bulgaria burkina burundi cambodia cameroon chad
    chile colombia congo croatia cuba cyprus czechia denmark djibouti dominica ecuador eritrea estonia eswatini ethiopia
    fiji finland gabon gambia ghana grenada guatemala guinea guyana haiti honduras hungary iceland indonesia iran iraq
    jamaica jordan kazakhstan kenya kosovo kuwait kyrgyzstan laos latvia lebanon lesotho liberia libya liechtenstein
    lithuania luxembourg madagascar malawi malaysia maldives mali malta mauritania mongolia montenegro morocco
    mozambique myanmar namibia nepal netherlands nicaragua niger nigeria norway oman pakistan palestine panama paraguay
    peru philippines portugal qatar romania rwanda samoa senegal serbia singapore slovakia slovenia somalia sudan suriname
    sweden switzerland syria taiwan tajikistan tanzania thailand togo tonga trinidad tunisia turkey turkmenistan uganda
    ukraine uruguay uzbekistan vanuatu venezuela vietnam yemen zambia zimbabwe usa uk uae
    afghan albanian algerian american argentine armenian asian australian austrian bangladeshi belgian bolivian
    brazilian british bulgarian burmese cambodian canadian chilean chinese colombian cuban czech danish dominican dutch
    ecuadorian egyptian english eritrean ethiopian european filipino finnish french german ghanaian greek guatemalan
    haitian hawaiian honduran hungarian icelandic indian indonesian iranian iraqi irish israeli italian jamaican
    japanese jordanian kenyan korean kurdish laotian latino latina latinx lebanese liberian libyan lithuanian malaysian
    mexican mongolian moroccan nepali nicaraguan nigerian norwegian pakistani palestinian panamanian peruvian polish
    portuguese romanian russian rwandan salvadoran samoan saudi scottish senegalese serbian singaporean slovak somali
    spanish sudanese swedish swiss syrian taiwanese tanzanian thai tongan turkish ugandan ukrainian venezuelan
    vietnamese welsh yemeni zimbabwean arabic hebrew hindi urdu punjabi bengali tamil telugu mandarin cantonese
    swahili yoruba igbo amharic tagalog farsi persian pashto somali hmong navajo cherokee lakota sioux apache cheyenne
    comanche iroquois mohawk seminole choctaw cree inuit
    christian christianity catholic protestant baptist methodist lutheran presbyterian orthodox mormon muslim islam
    islamic jewish judaism hindu hinduism buddhist buddhism sikh sikhism
    thanksgiving christmas easter halloween hanukkah kwanzaa diwali ramadan eid passover valentine valentines
    juneteenth veterans memorial labor columbus
    asia africa europe antarctica oceania atlantic pacific arctic mediterranean caribbean sahara amazon nile mississippi
    missouri colorado hudson appalachian rockies himalayas alps andes everest
    mesopotamia egypt rome roman greece greek byzantine ottoman aztec inca maya mayan mughal ming qing tang
    renaissance reformation confederacy confederate union yankee yankees republican democrat federalist whig
    gettysburg yorktown versailles waterloo normandy pearl harbor hiroshima nagasaki auschwitz
    google gmail docs sheets slides classroom drive meet teams onedrive sharepoint seesaw clever powerschool infinite
    skyward aeries canva padlet flipgrid nearpod gimkit blooket edpuzzle khan ixl iready nwea mclass istation
    wikipedia facebook twitter reddit pinterest whatsapp discord roblox minecraft fortnite netflix spotify
    china mexico canada greece rome egypt india japan korea russia france spain germany england britain ireland scotland
    roman romans greek greeks egyptian egyptians persian persians mongol mongols viking vikings aztecs incas mayans
    pythagorean euphrates tigris nile indus yangtze ganges danube rhine thames seine volga jordan
    independence confederation confederacy constitution amendment revolution reconstruction emancipation proclamation
    parliament congress senate cabinet empire dynasty republic
    pyramids sphinx colosseum parthenon acropolis stonehenge
    mississippi missouri ohio hudson rio grande sierra rockies appalachians
    ok okay etc
  `));

  // Short all-caps words that are school or office jargon, not names.
  const ACRONYMS = new Set(split(`
    iep ieps ell esl ela eld sped gpa sat act psat ap ib ged fafsa ferpa hipaa ada rti pbis mtss sel stem steam fcat
    staar star map nwea dibels iready ixl pta pto sro sbac parcc cogat naep pe ot pt slp asl ccss cc rsvp fyi asap
    tbd tba eta faq pdf doc docx xls xlsx csv ppt pptx url usa uk us un eu nato nasa fbi cia dna rna atp ph tv dvd cd
    usb wifi lol omg ok am pm ad bc bce ce mph rpm cm mm km kg ml mg etc est cst mst pst edt cdt mdt pdt gmt utc id
    ssn dob ps pps mla apa cer race tpcastt lea sea dpi doe ed hs ms es
  `));

  // Honorifics that usually precede an adult's last name.
  const HONORIFICS = ['Mr', 'Mrs', 'Ms', 'Miss', 'Mx', 'Dr', 'Coach', 'Prof', 'Professor', 'Principal', 'Doctor', 'Nurse', 'Officer',
    'Pastor', 'Reverend', 'Rev', 'President', 'General', 'Senator', 'Governor', 'Captain', 'Colonel', 'Sergeant', 'Sgt', 'Queen', 'Sir', 'Lord', 'Lady', 'Saint'];
  // Titles from history books rather than the school directory: offered unchecked.
  const HISTORIC_TITLES = new Set(['president', 'general', 'senator', 'governor', 'captain', 'colonel', 'sergeant', 'sgt', 'queen', 'sir', 'lord', 'lady', 'saint']);

  // Whimsical words picked because they almost never appear in real schoolwork.
  // That makes "putting names back" accurate later. None of them are real first names.
  const ADJECTIVES = split(`
    Fluffy Sparkly Zesty Giggly Bouncy Snazzy Glittery Wiggly Cosmic Jazzy Breezy Toasty Fuzzy Twinkly Bubbly
    Peppy Dizzy Snuggly Zippy Spunky Frosty Minty Velvety Puffy Squishy Wobbly Jolly Cheery Dazzling Plucky Perky
    Sprightly Chirpy Doodly Fizzy Glimmery Hoppy Jiggly Kooky Loopy Merry Nifty Quirky Rosy Shimmery Silly Snappy
    Sparkling Spiffy Swirly Tickly Tippy Tootly Twirly Wacky Whirly Whimsy Wiggy Zany Zippity Blissful Bubbling
    Chipper Cozy Crinkly Curly Dapper Dreamy Fancy Feathery Flappy Flippy Floaty Fluttery Frisky Gleeful Glowing
    Glowy Groovy Gusty Happy Hearty Humming Jaunty Jingly Jumpy Lucky Marshmallowy Mellow Misty Moony Noodly Peachy
    Pebbly Pillowy Plushy Polka Popping Pudgy Purring Rainbow Rumbly Rustling Shiny Sleepy Smiley Sniffly Snoozy
    Snowy Spotty Springy Sprinkly Starry Stripy Sugary Swooshy Tangy Tingly Toffee Tumbly Turbo Twinkling Velvet
    Waddly Whiskery Wispy Woolly Yummy Zappy Zigzag Zoomy Bumbly Buttery Clumsy Crispy Dotty Drowsy Fizzing Flashy
    Floppy Frothy Gloopy Hiccupy Honeyed Itsy Jellied Kindly Lemony Mossy Nutty Paddly Pickled Quacky Rascally
    Sassy Scruffy Slurpy Smudgy Spicy Squeaky Stompy Tinkly Twiddly Wiggly Zooming Blinky Boppy Chunky Dandy
  `);

  // Creatures, also chosen to avoid real surnames (no Fox, Wolf, Crane, Swan, Bird...).
  const CREATURES = split(`
    Unicorn Narwhal Platypus Axolotl Wombat Quokka Capybara Pangolin Llama Alpaca Penguin Otter Koala Panda Hedgehog
    Walrus Flamingo Toucan Puffin Dragon Kiwi Lemur Meerkat Ocelot Okapi Manatee Dolphin Seahorse Starfish Octopus
    Jellyfish Chinchilla Hamster Gerbil Ferret Raccoon Squirrel Chipmunk Beaver Moose Bison Yak Giraffe Zebra Hippo
    Rhino Cheetah Jaguar Leopard Panther Tiger Lion Lynx Bobcat Cougar Gazelle Antelope Kangaroo Wallaby Sloth
    Armadillo Anteater Tapir Iguana Gecko Chameleon Tortoise Turtle Frog Toad Newt Salamander Butterfly Dragonfly
    Ladybug Firefly Bumblebee Cricket Grasshopper Beetle Hummingbird Pelican Peacock Parrot Macaw Cockatoo Owl
    Ostrich Emu Dodo Yeti Griffon Pegasus Kraken Sphinx Gnome Pixie Sprite Goblin Troll Mermaid Hippogriff
    Basilisk Chimera Cyclops Centaur Minotaur Dinosaur Raptor Mammoth Trilobite Tardigrade Nautilus Jackalope
    Muffin Waffle Pancake Cupcake Dumpling Pretzel Noodle Biscuit Cookie Taco Burrito Nacho Pickle Meatball Donut
  `);

  // Big generated lists (js/names-big.js, from SSA + Census data) merge into the hand-picked ones.
  const big = global.FNamesBig || { first: '', surnames: '', careful: '', common: '', famous: '' };
  const words = (s) => (s ? s.split(' ') : []);
  for (const w of words(big.careful)) COMMON_WORD_NAMES.add(w);

  // Everyday words, wider than COMMON_WORDS: decoded from the front-coded list in names-big.js.
  const DICT = new Set();
  {
    let prev = '';
    for (const e of (big.dict || '').split(' ')) {
      if (!e) continue;
      prev = prev.slice(0, parseInt(e[0], 36)) + e.slice(1);
      DICT.add(prev);
    }
  }

  global.FNames = {
    DICT,
    PROPER_NOUNS,
    ACRONYMS,
    FIRST_NAMES: new Set([...FIRST_NAMES.map((n) => n.toLowerCase()), ...words(big.first)]),
    SURNAMES: new Set(words(big.surnames)),
    WORD_SURNAMES: new Set(words(big.wordsur)),
    BIG_SURNAMES: new Set(words(big.bigsur)),
    TITLE_ABBR: new Set(['mr', 'mrs', 'ms', 'mx', 'dr', 'prof', 'rev', 'sgt']),
    HISTORIC_TITLES,
    PLACES,
    COMMON_WORDS: new Set(words(big.common)),
    FAMOUS: new Set(big.famous ? big.famous.split('|') : []),
    COMMON_WORD_NAMES,
    NOT_NAMES,
    HONORIFICS,
    // Drop adjectives that show up in ordinary student writing often enough to confuse "put names back".
    ADJECTIVES: [...new Set(ADJECTIVES)].filter((w) => !new Set(split(`
      Happy Lucky Kindly Glowing Shiny Sleepy Silly Spicy Fancy Hearty Clumsy Crispy Rainbow Sparkling Velvet Polka
      Popping Humming Rustling Purring Bubbling Zooming Twinkling Fizzing Merry Cozy Dreamy Misty Snowy Sugary Yummy
    `)).has(w)),
    CREATURES: [...new Set(CREATURES)],
  };
})(typeof window !== 'undefined' ? window : globalThis);
