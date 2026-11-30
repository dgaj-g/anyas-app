/* RE: the facts from Anya's class notes, the three topics, and how a quiz and a "Try it" are drawn from them.
   Runs in the browser (window.RE) and in Node (the G1 gate, tools/gates/g1-re.js).
   Every card says which lines of her notes it comes from (src). The gate checks the words of every answer against those lines,
   so a fact that is not on her sheet cannot slip in. One card = one fact. A quiz takes one question from a card, never two. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.RE = factory(); })(this, function () {
  'use strict';
  const SAY = { front: 'Say the answer in your head. Then tap the card.', back: 'Were you right? Tap Next.', seeEnd: 'You have seen every card. Now try it yourself.',
    gap: 'Tap the missing word.' };
  const c = (id, src, pic, q, a, hook) => ({ id, src, pic, q, a, hook: hook || '' });
  const k = (f, q, a, w, why) => ({ f, q, a, w, why });
  const order = (job, items, clue) => ({ kind: 'order', job, items, clue });
  const match = (job, pairs, clue) => ({ kind: 'match', job, pairs, clue });
  const sort = (job, bins, items, clue) => ({ kind: 'sort', job, bins, items, clue });
  const gap = (items, clue) => ({ kind: 'gap', job: SAY.gap, items, clue });
  const NOT = 'x';   // a sorting item that is NOT on her sheet (a false one she must throw out)

  /* ---------- Bible references are made fresh each time ---------- */
  const BOOKS = [['Mk', 'Mark'], ['Lk', 'Luke'], ['Jn', 'John']];
  const pickRef = r => { const b = r.int(3), ch = 1 + r.int(15); let v = 1 + r.int(29); if (v === ch) v += 1; return { ab: BOOKS[b][0], name: BOOKS[b][1], o: BOOKS[(b + 1 + r.int(2)) % 3], ch, v }; };
  const refNumber = r => {
    const x = pickRef(r), ref = `${x.ab} ${x.ch}:${x.v}`, chapter = r.int(2) === 0;
    return { q: `In ${ref}, which number is the ${chapter ? 'chapter' : 'verse'}?`, a: String(chapter ? x.ch : x.v), w: [String(chapter ? x.v : x.ch), String(x.ch + x.v)],
      why: `In ${ref} the chapter is ${x.ch}. The verse is ${x.v}.` };
  };
  /* "Short for" never asks about Lk, and the meaning question is always Lk, so neither can give the other away. */
  const refShort = r => { const b = r.int(2) === 0 ? ['Mk', 'Mark', ['Matthew', 'John', 'Kings']] : ['Jn', 'John', ['Jeremiah', 'Mark', 'Genesis']]; return { q: `Which book is ${b[0]} short for?`, a: b[1], w: b[2], why: `${b[0]} is short for ${b[1]}.` }; };
  const refMeaning = r => {
    const ch = 1 + r.int(15); let v = 1 + r.int(29); if (v === ch) v += 1;
    const ref = `Lk ${ch}:${v}`, says = (a, b) => `Luke, chapter ${a}, verse ${b}`, why = `${ref} means ${says(ch, v)}.`;
    return r.int(2) === 0
      ? { q: `What does ${ref} mean?`, a: says(ch, v), w: [says(v, ch), `Luke, page ${ch}, line ${v}`, `Luke, verses ${ch} to ${v}`], why }
      : { q: `Which reference means ${says(ch, v)}?`, a: ref, w: [`Lk ${v}:${ch}`, `Lk ${ch}:${ch}`, `Lk ${v}:${v}`], why };
  };

  const TOPICS = [
    /* =================================================== THE BIBLE =================================================== */
    { id: 'bible', title: 'The Bible', icon: '📖', lessons: [
      { id: 'b1', num: '1', title: 'How the Bible was copied', sum: 'Clay, scrolls, books and print', own: ['paper', 'hand', 'sheep', 'p', 'like', 'came', 'last'],
        cards: [
          c('clay', [3], '🧱', 'What were Bible stories first written on?', 'Bible stories were first written on clay tablets.'),
          c('papyrus', [5, 6], '📜', 'By 300 BC, what were Jewish scriptures written on?', 'They were written on paper made from papyrus, a reed that grew in Egypt.'),
          c('jars', [7], '🏺', 'What happened to worn scrolls?', 'Worn scrolls were placed in jars and hidden or buried.'),
          c('monks', [9], '✒️', 'By the sixth century AD, how was the Bible copied?', 'Monks used feather quills to copy the Bible by hand.'),
          c('skins', [9], '🐑', 'What are parchment and vellum?', 'Parchment is sheepskin. Vellum is calfskin. Monks copied the Bible onto them.', 'Sheep has a P, like parchment.'),
          c('kells', [10], '📕', 'What is the Book of Kells an example of?', 'The Book of Kells is an example of a handwritten book.'),
          c('print', [12], '🖨️', 'Who printed the whole Bible for the first time?', 'Around 1450, Johann Gutenberg printed the whole Bible for the first time.'),
          c('best', [14, 15], '🌍', 'How many languages has the Bible been translated into?', 'About 2000 languages. The Bible is the world’s best-selling book.'),
          c('found', [16], '🏜️', 'Who found the Dead Sea Scrolls, and when?', 'In 1947, a shepherd boy found them in caves near the Dead Sea.'),
          c('oldest', [16], '🕰️', 'What did the Dead Sea Scrolls contain?', 'Some of the oldest copies of parts of the Hebrew Scriptures.')],
        tries: [
          order('Tap these in order. Start with the oldest.', ['Clay tablets', 'Papyrus scrolls', 'Handwritten books', 'Printed Bibles'], 'Clay came first. Printing came last, around 1450.'),
          match('Match each word to what it is.', [['Papyrus', 'A reed that grew in Egypt'], ['Parchment', 'Sheepskin'], ['Vellum', 'Calfskin'], ['Quill', 'A feather for writing']], 'Sheep has a P, like parchment.')],
        bank: [
          k('clay', 'What were Bible stories first written on?', 'Clay tablets', ['Papyrus scrolls', 'Parchment', 'Printed pages'], 'Bible stories were first written on clay tablets.'),
          k('papyrus', 'What was papyrus?', 'A reed that grew in Egypt', ['Sheepskin', 'Calfskin', 'A clay tablet'], 'Papyrus was a reed that grew in Egypt.'),
          k('papyrus', 'By 300 BC, what were Jewish scriptures written on?', 'Paper made from papyrus', ['Vellum', 'Printed pages', 'Clay tablets'], 'By 300 BC they were written on paper made from papyrus.'),
          k('jars', 'What happened to worn scrolls?', 'They were placed in jars and hidden or buried', ['They were burned', 'They were sold', 'They were printed again'], 'Worn scrolls were placed in jars and hidden or buried.'),
          k('monks', 'Who used feather quills to copy the Bible?', 'Monks', ['Shepherds', 'Apostles', 'Printers'], 'By the sixth century AD, monks used feather quills to copy the Bible.'),
          k('monks', 'What did monks use to copy the Bible?', 'Feather quills', ['Clay tablets', 'Printing presses', 'Typewriters'], 'Monks used feather quills to copy the Bible.'),
          k('skins', 'What is parchment?', 'Sheepskin', ['Calfskin', 'A reed', 'Clay'], 'Parchment is sheepskin. Vellum is calfskin.'),
          k('skins', 'What is vellum?', 'Calfskin', ['Sheepskin', 'A reed', 'Paper'], 'Vellum is calfskin. Parchment is sheepskin.'),
          k('kells', 'The Book of Kells is an example of what?', 'A handwritten book', ['A printed Bible', 'A clay tablet', 'A papyrus scroll'], 'The Book of Kells is an example of a handwritten book.'),
          k('print', 'Who printed the whole Bible for the first time?', 'Johann Gutenberg', ['St Paul', 'St Mark', 'A shepherd boy'], 'Johann Gutenberg printed the whole Bible, around 1450.'),
          k('print', 'About when was the whole Bible first printed?', 'Around 1450', ['Around 300 BC', 'In 1947', 'In the sixth century AD'], 'Johann Gutenberg printed the whole Bible, around 1450.'),
          k('best', 'About how many languages has the Bible been translated into?', 'About 2000', ['About 27', 'About 45', 'About 200'], 'The Bible has been translated into about 2000 languages.'),
          k('found', 'When were the Dead Sea Scrolls found?', 'In 1947', ['Around 1450', 'By 300 BC', 'In AD 65'], 'A shepherd boy found the Dead Sea Scrolls in 1947.'),
          k('found', 'Who found the Dead Sea Scrolls?', 'A shepherd boy', ['A monk', 'Johann Gutenberg', 'St Peter'], 'A shepherd boy found the Dead Sea Scrolls in 1947.'),
          k('found', 'Where were the Dead Sea Scrolls found?', 'In caves near the Dead Sea', ['In a church in Rome', 'In a monastery', 'In a printing shop'], 'They were found in caves near the Dead Sea.'),
          k('oldest', 'What did the Dead Sea Scrolls contain?', 'Some of the oldest copies of Hebrew Scriptures', ['The first printed Bible', 'The four Gospels', 'Letters from St Paul'], 'Some of the oldest copies of parts of the Hebrew Scriptures.')] },

      { id: 'b2', num: '2', title: 'The two Testaments', sum: 'Old Testament and New Testament', own: ['language', 'bible', 'more', 'called', 'comes'],
        cards: [
          c('two', [17, 18, 19], '📚', 'What are the two parts of the Bible called?', 'The Old Testament and the New Testament.'),
          c('otaka', [18, 20], '✡️', 'What is another name for the Old Testament?', 'The Old Testament is also called the Jewish Scriptures.'),
          c('otbooks', [18, 22], '🔢', 'How many books are in the Old Testament?', 'There are 45 books in the Old Testament.'),
          c('otabout', [18, 24], '⛰️', 'What is the Old Testament about?', 'It is about God and the people of Israel, before Jesus.'),
          c('otlang', [18, 26], '🖋️', 'What language was the Old Testament mostly written in?', 'The Old Testament was written mostly in Hebrew.'),
          c('ntaka', [19, 21], '✝️', 'What is another name for the New Testament?', 'The New Testament is also called the Christian Scriptures.'),
          c('ntbooks', [19, 23], '🔢', 'How many books are in the New Testament?', 'There are 27 books in the New Testament.'),
          c('ntabout', [19, 25], '👣', 'What is the New Testament about?', 'It is about Jesus and the people who followed him.'),
          c('ntlang', [19, 27], '🏛️', 'What language was the New Testament written in?', 'The New Testament was written in Greek.')],
        tries: [
          sort('Old Testament or New Testament? Tap where each one belongs.', ['Old Testament', 'New Testament'],
            [['Jewish Scriptures', 0], ['Christian Scriptures', 1], ['45 books', 0], ['27 books', 1], ['Written mostly in Hebrew', 0], ['Written in Greek', 1], ['God and the people of Israel', 0], ['Jesus and the people who followed him', 1]],
            'Old comes before Jesus. New is about Jesus.'),
          match('Match each one to its partner.', [['Old Testament books', '45'], ['New Testament books', '27'], ['Old Testament language', 'Hebrew'], ['New Testament language', 'Greek']], 'The Old Testament has more books.')],
        bank: [
          k('two', 'What are the two parts of the Bible called?', 'The Old and New Testaments', ['The Gospels and the Letters', 'The Pentateuch and the Prophets', 'Hebrew and Greek'], 'The Bible has the Old Testament and the New Testament.'),
          k('otaka', 'What is another name for the Old Testament?', 'The Jewish Scriptures', ['The Christian Scriptures', 'The Gospels', 'The Dead Sea Scrolls'], 'The Old Testament is also called the Jewish Scriptures.'),
          k('otbooks', 'How many books are in the Old Testament?', '45', ['27', '18', '15'], 'There are 45 books in the Old Testament.'),
          k('otabout', 'What is the Old Testament about?', 'God and the people of Israel before Jesus', ['Jesus and the people who followed him', 'The first Christian Church', 'The end of the world'], 'It is about God and the people of Israel before Jesus.'),
          k('otlang', 'What language was the Old Testament mostly written in?', 'Hebrew', ['Greek', 'Latin', 'English'], 'The Old Testament was written mostly in Hebrew.'),
          k('ntaka', 'What is another name for the New Testament?', 'The Christian Scriptures', ['The Jewish Scriptures', 'The Pentateuch', 'The Hebrew Scriptures'], 'The New Testament is also called the Christian Scriptures.'),
          k('ntbooks', 'How many books are in the New Testament?', '27', ['45', '7', '4'], 'There are 27 books in the New Testament.'),
          k('ntabout', 'What is the New Testament about?', 'Jesus and the people who followed him', ['God and the people of Israel before Jesus', 'The stories of Creation', 'The prophets sent by God'], 'It is about Jesus and the people who followed him.'),
          k('ntlang', 'What language was the New Testament written in?', 'Greek', ['Hebrew', 'Latin', 'English'], 'The New Testament was written in Greek.')] },

      { id: 'b3', num: '3', title: 'Parts of the Old Testament', sum: 'Pentateuch, History, Wisdom, Prophets', own: ['jeremiah', 'order', 'penta', 'means', 'pentagon', 'go', 'eat', 'lunch', 'dad'],
        cards: [
          c('four', [30, 31, 35, 40, 46], '🗂️', 'What are the four parts of the Old Testament?', 'Pentateuch, History, Wisdom and Prophets.'),
          c('penta', [31, 32], '🖐️', 'What is the Pentateuch?', 'The Pentateuch is the first five books.', 'Penta means five, like a pentagon.'),
          c('five', [31, 32], '📜', 'Can you name the five books of the Pentateuch?', 'Genesis, Exodus, Leviticus, Numbers, Deuteronomy.', 'Go Eat Lunch Now, Dad!'),
          c('pstories', [31, 33], '🌍', 'Which stories do you find in the Pentateuch?', 'Creation, Adam and Eve, Abraham, Moses and the rescue from slavery.'),
          c('hist', [35, 36, 37], '👑', 'What is in the History books?', '15 books, with stories of great men and women in Israel.'),
          c('histex', [35, 38], '📖', 'Name two books in the History part.', 'The book of Kings and the book of Ruth.'),
          c('wis', [40, 41, 42, 43, 44], '🎵', 'What is in the Wisdom books?', '7 books of hymns and prayers, and also thanks to God.'),
          c('proph', [46, 49], '📣', 'Who were the prophets?', 'Prophets were people sent by God.'),
          c('prophb', [46, 47, 48], '🏆', 'How big is the Prophets part?', '18 books. It is the largest section of the Old Testament.'),
          c('prophex', [46, 50], '📖', 'Name two books in the Prophets part.', 'Isaiah and Jeremiah.')],
        tries: [
          match('Match each part to its number of books.', [['Pentateuch', '5 books'], ['History', '15 books'], ['Wisdom', '7 books'], ['Prophets', '18 books']], 'Penta means five. Prophets is the largest.'),
          order('Tap the five books in order. Start with Genesis.', ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'], 'Go Eat Lunch Now, Dad!'),
          sort('Which part does each one belong to?', ['Pentateuch', 'History', 'Wisdom', 'Prophets'],
            [['Genesis', 0], ['Stories of Adam and Eve', 0], ['Stories of Moses', 0], ['The book of Ruth', 1], ['The book of Kings', 1], ['Hymns and prayers', 2], ['Isaiah', 3], ['Jeremiah', 3]],
            'Prophets were people sent by God, like Isaiah.')],
        bank: [
          k('four', 'Which of these is a part of the Old Testament?', 'Wisdom', ['Letters', 'Acts of the Apostles', 'Revelation'], 'The four parts are Pentateuch, History, Wisdom and Prophets.'),
          k('penta', 'What is the Pentateuch?', 'The first five books', ['The last book of the Bible', 'The four Gospels', 'The books of the prophets'], 'The Pentateuch is the first five books.'),
          k('five', 'Which book comes first in the Pentateuch?', 'Genesis', ['Exodus', 'Numbers', 'Deuteronomy'], 'The order is Genesis, Exodus, Leviticus, Numbers, Deuteronomy.'),
          k('five', 'Which of these is a book in the Pentateuch?', 'Leviticus', ['Isaiah', 'Ruth', 'Kings'], 'The Pentateuch is Genesis, Exodus, Leviticus, Numbers, Deuteronomy.'),
          k('pstories', 'Where do you find the stories of Adam and Eve?', 'In the Pentateuch', ['In the Prophets', 'In the Wisdom books', 'In the Gospels'], 'The Pentateuch has Creation, Adam and Eve, Abraham and Moses.'),
          k('hist', 'How many books are in the History part?', '15', ['5', '7', '18'], 'History has 15 books of stories of great men and women.'),
          k('histex', 'Which part includes the book of Ruth?', 'History', ['Pentateuch', 'Wisdom', 'Prophets'], 'History includes the book of Kings and the book of Ruth.'),
          k('wis', 'Which part contains hymns and prayers?', 'Wisdom', ['Pentateuch', 'History', 'Prophets'], 'Wisdom has 7 books. It contains hymns and prayers.'),
          k('wis', 'How many books are in the Wisdom part?', '7', ['5', '15', '18'], 'Wisdom has 7 books. It contains hymns and prayers.'),
          k('proph', 'Who were the prophets?', 'People sent by God', ['The first Christians', 'Monks who copied the Bible', 'The writers of the Gospels'], 'Prophets were people sent by God.'),
          k('prophb', 'Which is the largest section of the Old Testament?', 'Prophets', ['Pentateuch', 'History', 'Wisdom'], 'Prophets has 18 books. It is the largest section.'),
          k('prophb', 'How many books are in the Prophets part?', '18', ['5', '7', '15'], 'Prophets has 18 books. It is the largest section.'),
          k('prophex', 'Which part includes Isaiah and Jeremiah?', 'Prophets', ['Pentateuch', 'History', 'Wisdom'], 'Prophets includes books like Isaiah and Jeremiah.')] },

      { id: 'b4', num: '4', title: 'Parts of the New Testament', sum: 'Gospels, Acts, Letters, Revelation', own: ['part', 'parts', 'four', 'come', 'new', 'testament', 'called'],
        cards: [
          c('four', [53, 56, 59, 62], '🗂️', 'What are the four parts of the New Testament?', 'Gospels, Acts of the Apostles, Letters and Revelation.'),
          c('gospels', [53, 54], '📖', 'Which four books are the Gospels?', 'The Gospels are Matthew, Mark, Luke and John.'),
          c('acts', [56, 57], '⛪', 'What story does Acts of the Apostles tell?', 'The story of the first people to belong to the Christian Church.'),
          c('letters', [59, 60, 72], '✉️', 'Who wrote the Letters, and who were they for?', 'St Paul and others wrote them to the various Christian communities.'),
          c('last', [62, 63], '🔚', 'What is the last book of the Bible?', 'Revelation is the last book of the Bible. It is also called Apocalypse.'),
          c('images', [62, 64], '🌅', 'What is in the book of Revelation?', 'Unusual images about the end of the world and the victory of Jesus.'),
          c('writers', [69, 70, 71, 72], '✍️', 'Who wrote books in the New Testament?', 'Matthew, Mark, Luke and John wrote Gospels. Paul wrote letters to Christian communities.')],
        tries: [
          order('Tap the four parts in order. Start with the Gospels.', ['Gospels', 'Acts of the Apostles', 'Letters', 'Revelation'], 'The Gospels come first. Revelation is the last book.'),
          match('Match each part to what is in it.', [['Gospels', 'Matthew, Mark, Luke and John'], ['Acts of the Apostles', 'The first people in the Christian Church'], ['Letters', 'By St Paul and others'], ['Revelation', 'The end of the world']],
            'Paul wrote letters. Acts tells the story of the first Christians.')],
        bank: [
          k('four', 'Which of these is a part of the New Testament?', 'Letters', ['Wisdom', 'History', 'Prophets'], 'The four parts are Gospels, Acts, Letters and Revelation.'),
          k('gospels', 'Which of these is a Gospel?', 'Luke', ['Genesis', 'Ruth', 'Isaiah'], 'The Gospels are Matthew, Mark, Luke and John.'),
          k('gospels', 'How many Gospels are there?', '4', ['5', '7', '27'], 'There are four Gospels: Matthew, Mark, Luke and John.'),
          k('acts', 'Which part tells of the first people in the Christian Church?', 'Acts of the Apostles', ['Gospels', 'Letters', 'Revelation'], 'Acts tells of the first people to belong to the Church.'),
          k('letters', 'Who were the Letters for?', 'The various Christian communities', ['The people of Israel before Jesus', 'The monks', 'The prophets'], 'The Letters were to the various Christian communities.'),
          k('last', 'Where does the book of Revelation come in the Bible?', 'It is the last book', ['It is the first book', 'It is the first Gospel', 'It is in the Old Testament'], 'Revelation is the last book of the Bible.'),
          k('last', 'What is another name for the book of Revelation?', 'Apocalypse', ['Pentateuch', 'Gospel', 'Exodus'], 'Revelation is also called Apocalypse.'),
          k('images', 'What are the unusual images in Revelation about?', 'The end of the world and Jesus’ victory', ['The birth of Jesus', 'The first Christians', 'The journey of Abraham'], 'They are about the end of the world and the victory of Jesus.'),
          k('writers', 'Which of these was a letter writer?', 'Paul', ['Moses', 'Isaiah', 'Abraham'], 'Paul was a letter writer.')] },

      { id: 'b5', num: '5', title: 'The Word of God', sum: 'Holy, inspired and revealed', own: ['another', 'name', 'reveal'],
        cards: [
          c('word', [130, 131], '🙏', 'Why is the Bible holy and sacred?', 'Christians believe the Bible is the Word of God.'),
          c('spirit', [131], '🕊️', 'Who guided the writers of the Bible?', 'God’s Holy Spirit guided the writers, so their words expressed the truth God wanted to tell us.'),
          c('sacred', [131], '📖', 'What does Sacred Scripture mean?', 'Sacred Scripture means sacred writings. It is another name for the Bible.'),
          c('insp', [144], '💡', 'What does inspiration mean?', 'Inspiration is how God speaks to us through the words of human writers.'),
          c('rev', [145], '🌅', 'What does revelation mean?', 'Through the stories in the Bible, we are gradually shown what God is really like.', 'Reveal means show.')],
        tries: [
          match('Match each word to what it means.', [['Inspiration', 'God speaks through human writers'], ['Revelation', 'We are shown what God is like'], ['Sacred Scripture', 'Sacred writings'], ['The Bible', 'The Word of God']],
            'Reveal means show. Revelation shows what God is like.'),
          gap([['God’s Holy ___ guided the writers.', ['Spirit', 'Angel', 'Prophet']], ['Christians believe the Bible is the ___ of God.', ['Word', 'House', 'Name']],
            ['Sacred Scripture means sacred ___.', ['writings', 'prayers', 'songs']], ['Inspiration: God speaks through human ___.', ['writers', 'kings', 'priests']],
            ['The ___ in the Bible show us what God is like.', ['stories', 'numbers', 'maps']]], 'Scripture means writings. The Holy Spirit guided the writers.')],
        bank: [
          k('word', 'What do Christians believe the Bible is?', 'The Word of God', ['The words of the monks', 'Only a history book', 'The oldest book in the world'], 'Christians believe the Bible is the Word of God.'),
          k('spirit', 'Who guided the writers of the Bible?', 'God’s Holy Spirit', ['The apostles', 'The prophets', 'The monks'], 'God’s Holy Spirit guided the writers.'),
          k('spirit', 'Why did the Holy Spirit guide the writers?', 'So their words expressed God’s truth', ['So the Bible would sell well', 'So the Bible would be long', 'So the writers would be famous'], 'Their words expressed the truth God wanted to tell us.'),
          k('sacred', 'What does Sacred Scripture mean?', 'Sacred writings', ['Good news', 'Special agreement', 'First five books'], 'Sacred Scripture means sacred writings.'),
          k('sacred', 'Which name for the Bible means sacred writings?', 'Sacred Scripture', ['Pentateuch', 'Apocalypse', 'Covenant'], 'The Bible is also called Sacred Scripture.'),
          k('insp', 'What does inspiration mean?', 'God speaks to us through human writers', ['We are shown what God is like', 'A special agreement between two sides', 'Telling the good news about Jesus'], 'Inspiration is how God speaks to us through human writers.'),
          k('insp', 'Which word means God speaks through human writers?', 'Inspiration', ['Revelation', 'Covenant', 'Gospel'], 'Inspiration is how God speaks to us through human writers.'),
          k('rev', 'What does revelation mean?', 'We are gradually shown what God is like', ['God speaks to us through human writers', 'Sacred writings', 'The first five books of the Bible'], 'Through the stories in the Bible, we are gradually shown what God is really like.'),
          k('rev', 'Which word means we are gradually shown what God is like?', 'Revelation', ['Inspiration', 'Covenant', 'Gospel'], 'Revelation: we are gradually shown what God is really like.')] },

      { id: 'b6', num: '6', title: 'Using the Bible', sum: 'How and why Christians read it', own: ['three', 'ways', 'use', 'christians', 'n', 'k'],
        cards: [
          c('three', [135, 138, 141], '🧭', 'Christians use the Bible in three ways. What are they?', 'Personal prayer and devotion. Guidance and decision making. Comfort and strength.'),
          c('prayer', [135, 136, 137], '🙏', 'How does the Bible help with personal prayer and devotion?', 'It helps them think about their relationship with God, and reflect on their actions, choices and feelings.'),
          c('guide', [138, 139, 140], '🤔', 'How does the Bible help with guidance and decision making?', 'They use it when they need to make choices. It encourages forgiveness, fairness and honesty.'),
          c('comfort', [141, 142], '🤗', 'How does the Bible give comfort and strength?', 'When Christians feel sad or stressed, they read the Bible for reassurance.'),
          c('trans', [147], '🌐', 'What are NIV and KJV?', 'Translations of the Bible: New International Version and King James Version.'),
          c('plan', [148], '🗓️', 'How do Christians choose what to read in the Bible?', 'Some follow a set reading plan. Others choose passages freely.'),
          c('often', [149], '⏰', 'How often do Christians read the Bible?', 'Some read the Bible daily. Others read it occasionally.'),
          c('lit', [150], '🔍', 'How do Christians interpret passages in the Bible?', 'Some interpret passages literally. Others interpret them symbolically.')],
        tries: [
          sort('Which use of the Bible does each one go with?', ['Prayer and devotion', 'Guidance', 'Comfort and strength'],
            [['Think about their relationship with God', 0], ['Reflect on their actions and feelings', 0], ['When they need to make choices', 1], ['Forgiveness, fairness and honesty', 1], ['When they feel sad or stressed', 2], ['Read for reassurance', 2]],
            'Guidance helps you choose. Comfort helps when you are sad.'),
          match('Match each one to its partner.', [['NIV', 'New International Version'], ['KJV', 'King James Version'], ['A set reading plan', 'or choose passages freely'], ['Read daily', 'or read occasionally'], ['Literally', 'or symbolically']],
            'N is for New. K is for King.')],
        bank: [
          k('three', 'Which of these is one way Christians use the Bible?', 'Guidance and decision making', ['Printing and selling', 'Feather quills and parchment', 'Clay tablets and scrolls'], 'Guidance and decision making is one of the three ways.'),
          k('prayer', 'Which use helps Christians think about their relationship with God?', 'Personal prayer and devotion', ['Guidance and decision making', 'Comfort and strength', 'A set reading plan'], 'Personal prayer helps them think about their relationship with God.'),
          k('guide', 'The Bible encourages forgiveness, fairness and what?', 'Honesty', ['Wealth', 'Winning', 'Fame'], 'The Bible encourages forgiveness, fairness and honesty.'),
          k('guide', 'When do Christians use the Bible for guidance?', 'When they need to make choices', ['When they feel sad or stressed', 'When they want to learn Greek', 'Only at Christmas'], 'Christians use the Bible for guidance when they need to make choices.'),
          k('comfort', 'Why do Christians read the Bible when they feel sad or stressed?', 'For reassurance', ['For a reading plan', 'To learn Hebrew', 'To check a date'], 'They read the Bible for reassurance.'),
          k('trans', 'What does NIV stand for?', 'New International Version', ['New Irish Version', 'New Israel Verses', 'Numbers In Verses'], 'NIV is the New International Version, a translation of the Bible.'),
          k('trans', 'What does KJV stand for?', 'King James Version', ['King John Version', 'King Jesus Version', 'Kings, Judges, Verses'], 'KJV is the King James Version, a translation of the Bible.'),
          k('plan', 'Some Christians follow a set reading plan. What do others do?', 'Choose passages freely', ['Read only the Gospels', 'Read the Bible in Greek', 'Never read the Bible'], 'Others choose passages freely.'),
          k('often', 'Some Christians read the Bible daily. How often do others read it?', 'Occasionally', ['Never', 'Twice a day', 'Once in their life'], 'Some read the Bible daily. Others read it occasionally.'),
          k('lit', 'Some interpret passages literally. How do others interpret them?', 'Symbolically', ['Freely', 'Quickly', 'Secretly'], 'Some interpret passages literally. Others interpret them symbolically.')] },

      { id: 'b7', num: '7', title: 'Bible references', sum: 'Book, chapter and verse', own: ['comes', 'first', 'means'],
        cards: [
          c('three', [153], '📍', 'What three things does a Bible reference contain?', 'A Bible reference contains the book, chapter and verse.'),
          c('big', [153], '🔢', 'In the Bible, what do the big and small numbers show?', 'Big numbers show chapters. Small numbers show verses.'),
          c('mark', [160], '📖', 'What does Mark 1:4 mean?', 'Mark 1:4 means Mark, chapter 1, verse 4.', 'The chapter comes first. Then the verse.'),
          c('short', [163, 164, 165, 166, 167, 168], '✂️', 'What are Mk, Lk and Jn short for?', 'Mk is Mark. Lk is Luke. Jn is John.'),
          c('lk', [165, 166], '🔎', 'What does Lk 6:12 mean?', 'Lk 6:12 means Luke, chapter 6, verse 12.'),
          c('cor', [169, 170], '✉️', 'What does 2 Cor 9:6–11 mean?', 'Paul’s second letter to the Corinthians, chapter 9, verses 6 to 11.')],
        tries: [
          match('Match each reference to what it means.', [['Mk 1:4', 'Mark, chapter 1, verse 4'], ['Lk 6:12', 'Luke, chapter 6, verse 12'], ['Jn 8:12', 'John, chapter 8, verse 12'], ['Lk 12:6', 'Luke, chapter 12, verse 6']],
            'The chapter comes first. Then the verse.'),
          sort('Book, chapter or verse? Tap what each one is.', ['Book', 'Chapter', 'Verse'],
            [['The 6 in Lk 6:12', 1], ['The 12 in Lk 6:12', 2], ['The Jn in Jn 8:12', 0], ['The 8 in Jn 8:12', 1], ['The 4 in Mk 1:4', 2], ['The big numbers in a Bible', 1], ['The small numbers in a Bible', 2]],
            'The chapter comes first. Then the verse.')],
        bank: [
          k('three', 'What three things does a Bible reference contain?', 'Book, chapter and verse', ['Book, page and line', 'Writer, chapter and page', 'Testament, part and book'], 'A Bible reference contains the book, chapter and verse.'),
          k('big', 'In the Bible, what do the big numbers show?', 'Chapters', ['Verses', 'Pages', 'Books'], 'Big numbers show chapters. Small numbers show verses.'),
          k('big', 'In the Bible, what do the small numbers show?', 'Verses', ['Chapters', 'Pages', 'Books'], 'Big numbers show chapters. Small numbers show verses.'),
          { f: 'mark', gen: refNumber }, { f: 'short', gen: refShort }, { f: 'lk', gen: refMeaning },
          k('cor', 'What does the 9:6–11 in 2 Cor 9:6–11 mean?', 'Chapter 9, verses 6 to 11', ['Chapter 6, verses 9 to 11', 'Chapter 2, verses 9 to 11', 'Chapter 9, verse 6, page 11'], '9 is the chapter. 6–11 means verses 6 to 11.'),
          k('cor', 'What is 2 Cor short for?', 'Paul’s second letter to the Corinthians', ['The second book of Kings', 'Two chapters of Mark’s Gospel', 'The second Gospel'], '2 Cor is Paul’s second letter to the Corinthians.')] },

      { id: 'bmix', num: '★', title: 'Mixed quiz', sum: 'A bit of every lesson', mix: true }] },

    /* =================================================== THE GOSPELS =================================================== */
    { id: 'gospels', title: 'The Gospels', icon: '✍️', lessons: [
      { id: 'g1', num: '1', title: 'Good news', sum: 'What a Gospel is and why it was written', own: ['stage', 'reasons', 'reason', 'earliest', 'order', 'lead', 'dates', 'first', 'next', 'last', 'go', 'belief'],
        cards: [
          c('gospel', [74], '📣', 'What does the word Gospel mean?', 'Gospel means ‘good news’: the good news of Jesus’ life, death and resurrection.', 'GOspel. GOod news.'),
          c('evan', [76], '🗣️', 'What is an evangelist?', 'An evangelist is someone who tells the good news about Jesus Christ.'),
          c('st1', [78, 79, 80], '🌟', 'What was the first stage in forming the Gospels?', 'The life, death and resurrection of Jesus, AD 1–33.', 'First, it happened.'),
          c('st2', [81, 82], '🗨️', 'What was the second stage in forming the Gospels?', 'The apostles tell others about Jesus, AD 34–64.', 'Next, it was told.'),
          c('st3', [83, 84, 85], '✍️', 'What was the third stage in forming the Gospels?', 'The evangelists write their Gospels, AD 65+.', 'Last, it was written down.'),
          c('why1', [87, 88], '❤️', 'Why were the Gospels written down? Think of the first reason.', 'They wanted others to believe in Jesus as they did.'),
          c('why2', [87, 89], '👂', 'Why were the Gospels written down? Think of the second reason.', 'Mistakes could be made when stories were handed on by word of mouth only.'),
          c('why3', [87, 90], '⏳', 'Why were the Gospels written down? Think of the third reason.', 'The apostles were dying. The stories might be lost if they were not written down.')],
        tries: [
          order('Tap the three stages in order.', ['The life, death and resurrection of Jesus', 'The apostles tell others about Jesus', 'The evangelists write their Gospels'], 'It happened. It was told. It was written down.'),
          match('Match each stage to its dates.', [['Jesus’ life, death and resurrection', 'AD 1–33'], ['The apostles tell others', 'AD 34–64'], ['The evangelists write', 'AD 65+']], 'The dates go in order. Stage 1 has the earliest dates.'),
          sort('Is this a reason the Gospels were written down?', ['A reason', 'Not a reason'],
            [['They wanted others to believe in Jesus', 0], ['Word of mouth can lead to mistakes', 0], ['The apostles were dying', 0], ['The stories might be lost', 0], ['They wanted to be famous', 1, NOT], ['Printing had just been invented', 1, NOT]],
            'Three reasons: belief, mistakes, and the apostles dying.')],
        bank: [
          k('gospel', 'Which word means ‘good news’?', 'Gospel', ['Testament', 'Covenant', 'Pentateuch'], 'Gospel means ‘good news’.'),
          k('evan', 'What is an evangelist?', 'Someone who tells the good news about Jesus', ['Someone who copies the Bible by hand', 'Someone sent by God before Jesus', 'Someone who prints Bibles'], 'An evangelist tells the good news about Jesus Christ.'),
          k('st1', 'What is the first stage in forming the Gospels?', 'The life, death and resurrection of Jesus', ['The apostles tell others about Jesus', 'The evangelists write their Gospels', 'The Bible is printed'], 'Stage 1 is the life, death and resurrection of Jesus.'),
          k('st1', 'Which dates go with the life, death and resurrection of Jesus?', 'AD 1–33', ['AD 34–64', 'AD 65+', '300 BC'], 'The life, death and resurrection of Jesus: AD 1–33.'),
          k('st2', 'What happens in the second stage of forming the Gospels?', 'The apostles tell others about Jesus', ['The evangelists write their Gospels', 'The life, death and resurrection of Jesus', 'The Dead Sea Scrolls are found'], 'Stage 2: the apostles tell others about Jesus, AD 34–64.'),
          k('st2', 'Which dates go with the apostles telling others about Jesus?', 'AD 34–64', ['AD 1–33', 'AD 65+', 'Around 1450'], 'The apostles tell others about Jesus: AD 34–64.'),
          k('st3', 'What happens in the third stage of forming the Gospels?', 'The evangelists write their Gospels', ['The apostles tell others about Jesus', 'The life, death and resurrection of Jesus', 'Monks copy the Bible by hand'], 'Stage 3: the evangelists write their Gospels, AD 65+.'),
          k('st3', 'Which stage has the dates AD 65+?', 'The evangelists write their Gospels', ['The apostles tell others about Jesus', 'The life, death and resurrection of Jesus', 'The Bible is printed'], 'The evangelists write their Gospels: AD 65+.'),
          k('why1', 'Why did the evangelists write the Gospels down?', 'They wanted others to believe in Jesus', ['They wanted to be famous', 'Printing had just been invented', 'They were paid to write them'], 'They wanted others to believe in Jesus as they did.'),
          k('why2', 'What could happen when stories were handed on by word of mouth only?', 'Mistakes could be made', ['The stories would be printed', 'People would stop listening', 'The apostles would live longer'], 'Mistakes could be made by word of mouth only.'),
          k('why3', 'The apostles were dying. What might happen to the stories?', 'They might be lost', ['They might be printed', 'They might be sold', 'They might get longer'], 'The stories might be lost if they were not written down.')] },

      { id: 'g2', num: '2', title: 'The four evangelists', sum: 'Man, lion, ox and eagle', own: ['symbol', 'brave', 'patient', 'gentle'],
        cards: [
          c('mt', [95, 96], '🧑', 'What is Matthew’s symbol, and why?', 'A man, because he traces the family tree.', 'MAtthew. MAn.'),
          c('mk', [98, 99], '🦁', 'What is Mark’s symbol, and what does it show?', 'A lion, a symbol of his faith and bravery.'),
          c('mkfor', [98, 100], '🏛️', 'Who did Mark write his Gospel for?', 'Mark wrote his Gospel for persecuted Christians in Rome.'),
          c('lk', [102, 103], '🐂', 'What is Luke’s symbol, and why?', 'An ox, for his patience and gentleness.'),
          c('lkabout', [102, 104], '📖', 'What is Luke’s account all about?', 'Luke’s account is all about the teaching of Jesus.'),
          c('jn', [106, 107], '🦅', 'What is John’s symbol, and why?', 'An eagle, because his huge wings can swoop more than any other bird.'),
          c('jndeep', [106, 107, 108], '💭', 'What does the eagle suggest about John’s Gospel?', 'A deeper understanding of the life and teaching of Jesus.'),
          c('diff', [109], '🕰️', 'When and for whom did the evangelists write?', 'They wrote at different times and for different communities.'),
          c('eye', [109], '👀', 'What did the evangelists base their Gospels on?', 'Eyewitness information from different sources.')],
        tries: [
          match('Match each evangelist to his symbol.', [['Matthew', '🧑 Man'], ['Mark', '🦁 Lion'], ['Luke', '🐂 Ox'], ['John', '🦅 Eagle']], 'MAtthew. MAn. John is the eagle.'),
          sort('Which evangelist does each one go with?', ['Matthew', 'Mark', 'Luke', 'John'],
            [['Traces the family tree', 0], ['Faith and bravery', 1], ['Wrote for persecuted Christians in Rome', 1], ['Patience and gentleness', 2], ['All about the teaching of Jesus', 2], ['Huge wings that can swoop', 3], ['A deeper understanding of Jesus', 3]],
            'A lion is brave. An ox is patient and gentle.')],
        bank: [
          k('mt', 'What is Matthew’s symbol?', 'A man', ['A lion', 'An ox', 'An eagle'], 'Matthew’s symbol is a man, because he traces the family tree.'),
          k('mt', 'Which evangelist traces the family tree?', 'Matthew', ['Mark', 'Luke', 'John'], 'Matthew’s symbol is a man, because he traces the family tree.'),
          k('mk', 'What is Mark’s symbol?', 'A lion', ['A man', 'An ox', 'An eagle'], 'Mark’s symbol is a lion, for his faith and bravery.'),
          k('mk', 'Which symbol stands for faith and bravery?', 'The lion', ['The man', 'The ox', 'The eagle'], 'The lion is a symbol of Mark’s faith and bravery.'),
          k('mkfor', 'Who did Mark write his Gospel for?', 'Persecuted Christians in Rome', ['The people of Israel before Jesus', 'Monks in the sixth century', 'Shepherds near the Dead Sea'], 'Mark wrote his Gospel for persecuted Christians in Rome.'),
          k('lk', 'What is Luke’s symbol?', 'An ox', ['A man', 'A lion', 'An eagle'], 'Luke’s symbol is an ox, for his patience and gentleness.'),
          k('lk', 'Which symbol stands for patience and gentleness?', 'The ox', ['The man', 'The lion', 'The eagle'], 'The ox is for Luke’s patience and gentleness.'),
          k('lkabout', 'Whose account is all about the teaching of Jesus?', 'Luke’s', ['Matthew’s', 'Mark’s', 'Paul’s'], 'Luke’s account is all about the teaching of Jesus.'),
          k('jn', 'What is John’s symbol?', 'An eagle', ['A man', 'A lion', 'An ox'], 'John’s symbol is an eagle, with huge wings that can swoop.'),
          k('jndeep', 'Which symbol suggests a deeper understanding of Jesus’ life and teaching?', 'The eagle', ['The man', 'The lion', 'The ox'], 'The eagle suggests a deeper understanding of Jesus’ life and teaching.'),
          k('diff', 'When and for whom did the evangelists write?', 'At different times, for different communities', ['All at the same time, for Rome', 'All in AD 33, for the apostles', 'At different times, for one community'], 'The evangelists wrote at different times and for different communities.'),
          k('eye', 'What did the evangelists base their Gospels on?', 'Eyewitness information from different sources', ['The Dead Sea Scrolls', 'The Book of Kells', 'Stories they made up'], 'They based their Gospels on eyewitness information from different sources.')] },

      { id: 'g3', num: '3', title: 'St Mark', sum: 'Key facts about his Gospel', own: ['people', 'leave', 'leaves', 'mark’s', 'told', 'true', 'false'],
        cards: [
          c('author', [113, 114], '✍️', 'Who wrote Mark’s Gospel?', 'It is not known for sure, but it was probably Mark.'),
          c('date', [115, 116, 117], '📅', 'When was Mark’s Gospel written?', 'AD 65–75. It was the first Gospel to be written.'),
          c('aud', [118, 119], '🏛️', 'Who was Mark’s Gospel written for?', 'Greek-speaking Gentiles in Rome. Gentiles are non-Jewish people.'),
          c('source', [120, 121], '🗝️', 'Where did Mark get his information?', 'His source of information was Peter the apostle.'),
          c('msg', [122, 123], '⭐', 'What is the main message of Mark’s Gospel?', 'The main message is that Jesus is the Son of God.'),
          c('where', [122, 124, 125], '🔎', 'Where in Mark’s Gospel do we read its main message?', 'It’s in the very first sentence. Peter says it in the middle of the Gospel.'),
          c('left', [126, 127], '👶', 'What does Mark’s Gospel leave out?', 'It leaves out the birth and growing up of Jesus.')],
        tries: [
          match('Match each heading to the fact about Mark’s Gospel.', [['Date', 'AD 65–75'], ['Target audience', 'Greek-speaking Gentiles in Rome'], ['Source of information', 'Peter the apostle'], ['Main message', 'Jesus is the Son of God'], ['Things left out', 'The birth and growing up of Jesus']],
            'The source told Mark. The audience is who Mark wrote for.'),
          sort('True or false about Mark’s Gospel?', ['True', 'False'],
            [['It was the first Gospel to be written', 0], ['Its source was Peter the apostle', 0], ['Its target audience was Gentiles in Rome', 0], ['Its main message: Jesus is the Son of God', 0], ['It tells of the birth of Jesus', 1, NOT], ['Gentiles are Jewish people', 1, NOT], ['It was written in AD 1–33', 1, NOT]],
            'Mark leaves out the birth and growing up of Jesus.')],
        bank: [
          k('author', 'Who is the author of Mark’s Gospel?', 'Not known for sure, but probably Mark', ['Known for sure: Peter', 'Known for sure: Paul', 'Nobody has any idea'], 'The author is not known for sure, but was probably Mark.'),
          k('date', 'When was Mark’s Gospel written?', 'AD 65–75', ['AD 45–55', 'AD 85–95', 'AD 105–115'], 'Mark’s Gospel was written in AD 65–75.'),
          k('date', 'Which is true about Mark’s Gospel?', 'It was the first Gospel to be written', ['It was the last Gospel to be written', 'It was written before Jesus was born', 'It was written in Egypt'], 'Mark’s was the first Gospel to be written.'),
          k('aud', 'Who was the target audience of Mark’s Gospel?', 'Greek-speaking Gentiles in Rome', ['Hebrew-speaking Jews in Israel', 'Monks in Egypt', 'The apostles'], 'Mark’s target audience was Greek-speaking Gentiles in Rome.'),
          k('aud', 'What does Gentile mean?', 'Non-Jewish', ['Jewish', 'Greek-speaking', 'Roman soldier'], 'Gentiles are non-Jewish people.'),
          k('source', 'Who was Mark’s source of information?', 'Peter the apostle', ['Paul', 'John the evangelist', 'Abraham'], 'Mark’s source of information was Peter the apostle.'),
          k('msg', 'What is the main message of Mark’s Gospel?', 'Jesus is the Son of God', ['The world was made in seven days', 'God made a covenant with Abraham', 'The Bible should be printed'], 'The main message is that Jesus is the Son of God.'),
          k('where', 'Where is the main message first given in Mark’s Gospel?', 'In the very first sentence', ['In the last chapter', 'Only in the middle', 'In the story of the birth'], 'It’s in the very first sentence of Mark’s Gospel.'),
          k('left', 'What does Mark’s Gospel leave out?', 'The birth and growing up of Jesus', ['The death of Jesus', 'The healing of the leper', 'The resurrection of Jesus'], 'Mark leaves out the birth and growing up of Jesus.')] },

      { id: 'gmix', num: '★', title: 'Mixed quiz', sum: 'A bit of every lesson', mix: true }] },

    /* =================================================== BIBLE STORIES =================================================== */
    { id: 'stories', title: 'Bible stories', icon: '🌟', lessons: [
      { id: 's1', num: '1', title: 'Abraham and Sarah', sum: 'God’s covenant with Abraham', own: ['became', 'aged', 'start', 'born', 'ended'],
        cards: [
          c('cov', [173], '🤝', 'What is a covenant?', 'A covenant is a special agreement between two sides.'),
          c('godp', [174, 176], '🌟', 'In the covenant, what was God’s promise?', 'To look after Abraham and his family, and make Abraham the father of many nations.'),
          c('abrp', [175, 177], '🙏', 'In the covenant, what was Abraham’s promise?', 'Abraham and his family promised to respect God and do what God asked.'),
          c('age', [179], '🎂', 'How old was Abram when God appeared to him?', 'Abram was 99 years old. God made a covenant with him.'),
          c('names', [180], '🏷️', 'What new names did God give Abram and Sarai?', 'God changed Abram’s name to Abraham and Sarai’s name to Sarah.'),
          c('son', [180, 181], '👶', 'What did God promise Abraham and Sarah together?', 'God promised them a son.'),
          c('laugh', [182], '😂', 'Why did Abraham laugh?', 'Because he would be 100 and Sarah would be 90.'),
          c('isaac', [183], '🍼', 'What did God say the promised son would be called?', 'God said their son would be called Isaac.'),
          c('birth', [183], '🎉', 'How did the story end?', 'Sarah gave birth to Isaac, as God had promised.')],
        tries: [
          sort('Whose promise was it? Tap God or Abraham.', ['God’s promise', 'Abraham’s promise'],
            [['To look after Abraham and his family', 0], ['To make Abraham the father of many nations', 0], ['To give Abraham and Sarah a son', 0], ['To respect God', 1], ['To do what God asked', 1]],
            'A covenant has two sides. Each side makes a promise.'),
          order('Tap the story in order. Start with the first event.', ['God appears to Abram, aged 99', 'God changes his name to Abraham', 'God promises them a son', 'Abraham laughs', 'Sarah gives birth to Isaac'], 'Abram is 99 at the start. Isaac is born at the end.'),
          match('Match each one to its partner.', [['Abram', 'became Abraham'], ['Sarai', 'became Sarah'], ['99', 'How old Abram was'], ['100', 'How old Abraham would be'], ['90', 'How old Sarah would be']],
            'Abraham laughed: he would be 100 and Sarah 90.')],
        bank: [
          k('cov', 'What is a covenant?', 'A special agreement between two sides', ['The first five books of the Bible', 'Good news about Jesus', 'A letter to a Christian community'], 'A covenant is a special agreement between two sides.'),
          k('godp', 'Which of these did God promise Abraham?', 'To make him the father of many nations', ['To make him the first apostle', 'To send him to Rome', 'To give him the Dead Sea Scrolls'], 'God promised to make Abraham the father of many nations.'),
          k('abrp', 'What did Abraham and his family promise God?', 'To respect God and do what God asked', ['To write the Bible', 'To build a church in Rome', 'To copy the scriptures by hand'], 'They promised to respect God and do what God asked.'),
          k('age', 'How old was Abraham when God appeared to him?', '99', ['90', '100', '33'], 'God appeared to him when he was 99 years old.'),
          k('names', 'What was Abraham’s name before God changed it?', 'Abram', ['Adam', 'Aaron', 'Abel'], 'God changed Abram’s name to Abraham.'),
          k('names', 'What was Sarah’s name before God changed it?', 'Sarai', ['Ruth', 'Eve', 'Miriam'], 'God changed Sarai’s name to Sarah.'),
          k('son', 'Who did God promise a son to?', 'Abraham and Sarah', ['Matthew and Mark', 'Adam and Eve', 'Moses and Ruth'], 'God promised Abraham and Sarah a son.'),
          k('laugh', 'Why did Abraham laugh?', 'He would be 100 and Sarah would be 90', ['God told him a joke', 'He had found the Dead Sea Scrolls', 'His name had been changed'], 'Abraham laughed because he would be 100 and Sarah would be 90.'),
          k('laugh', 'Abraham laughed. How old would Sarah be?', '90', ['99', '100', '45'], 'Abraham would be 100 and Sarah would be 90.'),
          k('isaac', 'What did God say the promised son would be called?', 'Isaac', ['Israel', 'Isaiah', 'Jacob'], 'God said their son would be called Isaac.'),
          k('birth', 'How did the story end?', 'Sarah gave birth, as God had promised', ['Abraham moved to Rome', 'Sarah wrote the story down', 'God ended the covenant'], 'Sarah gave birth, as God had promised.')] },

      { id: 's2', num: '2', title: 'Jesus heals the leper', sum: 'What happened, in order', own: ['first', 'asks', 'sends', 'anyway'],
        cards: [
          c('came', [186], '🧎', 'Who came up to Jesus, and what did he do?', 'A man suffering from leprosy approached Jesus and knelt down before him.'),
          c('begged', [186, 187], '🗣️', 'What did the man say to Jesus?', '“You have the power to make me well, if only you wanted to.”'),
          c('pity', [188], '💗', 'How did Jesus feel about the man?', 'Jesus felt pity and compassion for the man.'),
          c('touch', [189], '✋', 'What did Jesus do, instead of drawing back?', 'Jesus reached out and touched him.'),
          c('said', [190], '💬', 'What did Jesus say to the man?', 'Jesus said, “I want to! Now you are well.”'),
          c('healed', [191], '✨', 'What happened straight away?', 'Immediately, the leprosy disappeared and the man was healed.'),
          c('warn', [192], '🤫', 'What did Jesus warn the man?', 'Jesus warned the man not to tell anyone what had happened.'),
          c('priest', [193], '🕍', 'Where did Jesus tell the man to go?', 'To the priest, to make the offering commanded by Moses and prove he was cured.'),
          c('spread', [194], '📢', 'What did the man do instead?', 'The man went away and spread the news of his healing.'),
          c('towns', [195], '🏜️', 'What changed for Jesus as a result?', 'Jesus could no longer enter towns openly. He stayed in lonely places.'),
          c('came2', [195], '👥', 'Who still came to see Jesus?', 'People still came from everywhere to see him.')],
        tries: [
          order('Tap the first half of the story in order.', ['The man kneels before Jesus', 'He begs Jesus to heal him', 'Jesus feels pity and compassion', 'Jesus reaches out and touches him', 'The leprosy disappears'],
            'He kneels, then he begs. Then Jesus feels pity.'),
          order('Now tap the second half of the story in order.', ['Jesus warns him to tell no one', 'Jesus sends him to the priest', 'The man spreads the news', 'Jesus can no longer enter towns openly', 'People still come from everywhere'],
            'Jesus warns him first. The man spreads the news anyway.'),
          sort('Who did this? Tap the man or Jesus.', ['The man', 'Jesus'],
            [['Knelt down', 0], ['Begged to be healed', 0], ['Felt pity and compassion', 1], ['Reached out and touched', 1], ['Said, “I want to!”', 1], ['Spread the news', 0], ['Stayed in lonely places', 1]],
            'The man asks and tells. Jesus heals and warns.')],
        bank: [
          k('came', 'What did the man do when he approached Jesus?', 'He knelt down before him', ['He ran away', 'He touched Jesus', 'He shouted at Jesus'], 'The man approached Jesus and knelt down before him.'),
          k('begged', 'Who said, “You have the power to make me well”?', 'The man with leprosy', ['Jesus', 'Peter', 'Moses'], 'The man said it when he begged Jesus to heal him.'),
          k('pity', 'What did Jesus feel for the man?', 'Pity and compassion', ['Anger and fear', 'Surprise and worry', 'Patience and bravery'], 'Jesus felt pity and compassion for the man.'),
          k('touch', 'What did Jesus do, instead of drawing back?', 'He reached out and touched him', ['He turned away', 'He called for help', 'He walked to the next town'], 'Jesus reached out and touched him.'),
          k('said', 'Who said, “I want to! Now you are well”?', 'Jesus', ['The man with leprosy', 'Peter', 'Moses'], 'Jesus said, “I want to! Now you are well.”'),
          k('healed', 'How quickly was the man healed?', 'Immediately', ['After seven days', 'The next morning', 'After he went home'], 'Immediately, the leprosy disappeared and the man was healed.'),
          k('warn', 'What did Jesus warn the man not to do?', 'Tell anyone what had happened', ['Go near the water', 'Enter the town', 'Touch anyone else'], 'Jesus warned the man not to tell anyone what had happened.'),
          k('priest', 'Who did Jesus tell the man to show himself to?', 'The priest', ['The apostles', 'His family', 'The Roman soldiers'], 'Jesus told him to show himself to the priest.'),
          k('priest', 'Why did the man have to make the offering?', 'To prove that he was cured', ['To pay Jesus', 'To become a priest', 'To say sorry'], 'The offering commanded by Moses was to prove he was cured.'),
          k('spread', 'What did the man do when he went away?', 'He spread the news of his healing', ['He went straight home', 'He followed Jesus', 'He went back to work'], 'The man went away and spread the news of his healing.'),
          k('towns', 'Jesus could no longer enter towns openly. Where did he stay?', 'In lonely places', ['In the town', 'In the man’s house', 'In Rome'], 'He stayed in lonely places.'),
          k('came2', 'At the end, where did people come from to see Jesus?', 'From everywhere', ['Only from Rome', 'Only from the nearest town', 'Nobody came'], 'People still came from everywhere to see him.')] },

      { id: 's3', num: '3', title: 'What the healing teaches', sum: 'His power and his reaction', own: ['cares', 'go', 'together'],
        cards: [
          c('two', [196, 197, 201], '✌️', 'Which two things does this miracle teach about Jesus?', 'The power Jesus has to work miracles. His strong reaction to someone sick and suffering.'),
          c('word', [198, 199], '⚡', 'How was Jesus able to heal the man?', 'With a word. This shows that Jesus has great power.'),
          c('son', [200], '⭐', 'What does Mark use this miracle to show?', 'Mark uses this miracle to show that Jesus is the Son of God.'),
          c('react', [202], '💗', 'What did Jesus show towards the man?', 'Jesus showed pity, kindness and compassion towards the man.'),
          c('hes', [203], '🤝', 'Did Jesus hesitate or draw back from the man?', 'He did not hesitate or draw back from him.'),
          c('past', [204], '👁️', 'What did Jesus see past?', 'He saw past the sickness to the person inside.'),
          c('rej', [205], '💞', 'How did Jesus treat someone rejected by society?', 'Jesus treated someone rejected by society with love and respect.')],
        tries: [
          sort('Which teaching does each one go with?', ['His power', 'His strong reaction'],
            [['He healed the man with a word', 0], ['Jesus has great power', 0], ['Jesus is the Son of God', 0], ['Pity, kindness and compassion', 1], ['He did not hesitate or draw back', 1], ['He saw the person inside', 1], ['Love and respect', 1]],
            'Power is what Jesus can do. Reaction is how he cares.'),
          gap([['Jesus was able to heal the man with a ___.', ['word', 'letter', 'song']], ['He saw past the ___ to the person inside.', ['sickness', 'crowd', 'town']],
            ['Jesus treated him with love and ___.', ['respect', 'fear', 'silence']], ['Mark shows that Jesus is the ___ of God.', ['Son', 'Angel', 'Disciple']],
            ['Jesus showed pity, kindness and ___.', ['compassion', 'patience', 'bravery']]], 'Pity, kindness and compassion go together.')],
        bank: [
          k('two', 'Which is one thing this miracle teaches about Jesus?', 'His power to work miracles', ['His love of lonely places', 'His skill at writing', 'His long family tree'], 'It teaches the power Jesus has to work miracles.'),
          k('word', 'How was Jesus able to heal the man?', 'With a word', ['With medicine', 'With an offering', 'With a week of prayer'], 'Jesus was able to heal the man with a word.'),
          k('son', 'What does Mark use this miracle to show?', 'That Jesus is the Son of God', ['That leprosy is not serious', 'That priests can heal', 'That towns are dangerous'], 'Mark uses this miracle to show Jesus is the Son of God.'),
          k('react', 'Which three things did Jesus show towards the man?', 'Pity, kindness and compassion', ['Faith, bravery and patience', 'Forgiveness, fairness and honesty', 'Anger, fear and surprise'], 'Jesus showed pity, kindness and compassion towards the man.'),
          k('hes', 'Did Jesus hesitate or draw back from the man?', 'He did not hesitate or draw back', ['He hesitated at first', 'He waited a day', 'He sent someone else'], 'He did not hesitate or draw back from him.'),
          k('past', 'Jesus saw past the sickness to what?', 'The person inside', ['The crowd behind', 'The town ahead', 'The road home'], 'He saw past the sickness to the person inside.'),
          k('rej', 'How did Jesus treat someone rejected by society?', 'With love and respect', ['With fear', 'With anger', 'He ignored him'], 'Jesus treated someone rejected by society with love and respect.')] },

      { id: 'smix', num: '★', title: 'Mixed quiz', sum: 'A bit of every lesson', mix: true }] }];

  TOPICS.forEach(T => { T.lessons.forEach(L => { L.topic = T.id; L.stages = L.mix ? ['quiz'] : ['see', 'try', 'quiz']; }); T.blurb = `${T.lessons.length - 1} lessons and a mixed quiz`; });

  /* ---------- drawing a quiz and a Try it ---------- */
  function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next: f, int: n => Math.floor(f() * n), shuffle(xs) { const a2 = xs.slice(); for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const t = a2[i]; a2[i] = a2[j]; a2[j] = t; } return a2; } }; }
  /* Shuffled, and never left in the right order: the answer must not be sitting there already. */
  function mixed(r, xs, same) { if (xs.length < 2) return xs.slice(); for (let t = 0; t < 20; t++) { const s = r.shuffle(xs); if (!same(s)) return s; } return xs.slice(1).concat(xs[0]); }
  const topic = id => TOPICS.find(T => T.id === id) || null;
  const lesson = (tid, id) => { const T = topic(tid); return T ? T.lessons.find(L => L.id === id) || null : null; };
  const QUIZ_N = 8, MIX_N = 10;
  const quizN = L => L.mix ? MIX_N : Math.min(QUIZ_N, L.cards.length);

  function concrete(r, L, e) {
    const x = e.gen ? e.gen(r) : e, opts = r.shuffle([x.a].concat(r.shuffle(x.w).slice(0, 3)));
    return { lesson: L.id, lessonTitle: L.title, f: e.f, prompt: x.q, options: opts, answer: opts.indexOf(x.a), why: x.why };
  }
  /* One question from each card, never two, so no question can give away another. */
  function quizSet(tid, L, seed) {
    const r = rng(seed), T = topic(tid), out = [];
    const oneEach = Ls => r.shuffle(Ls.cards.map(cd => { const qs = Ls.bank.filter(e => e.f === cd.id); return concrete(r, Ls, qs[r.int(qs.length)]); }));
    if (!L.mix) return oneEach(L).slice(0, quizN(L));
    const piles = r.shuffle(T.lessons.filter(x => !x.mix)).map(oneEach);
    for (let i = 0; out.length < MIX_N && piles.some(p => p.length); i++) { const p = piles[i % piles.length]; if (p.length) out.push(p.shift()); }
    return r.shuffle(out);
  }
  function trySet(L, seed) {
    const r = rng(seed);
    return L.tries.map(t => {
      if (t.kind === 'order') return { kind: 'order', job: t.job, clue: t.clue, items: mixed(r, t.items.map((text, i) => ({ k: i, text })), s => s.every((x, i) => x.k === i)) };
      if (t.kind === 'match') return { kind: 'match', job: t.job, clue: t.clue, left: t.pairs.map((p, i) => ({ k: i, text: p[0] })), right: mixed(r, t.pairs.map((p, i) => ({ k: i, text: p[1] })), s => s.some((x, i) => x.k === i)) };
      if (t.kind === 'sort') return { kind: 'sort', job: t.job, clue: t.clue, bins: t.bins.slice(), items: r.shuffle(t.items.map(it => ({ text: it[0], bins: t.bins.slice(), right: it[1], not: it[2] === NOT }))) };
      return { kind: 'gap', job: t.job, clue: t.clue, items: r.shuffle(t.items.map(it => { const bins = r.shuffle(it[1]); return { text: it[0], bins, right: bins.indexOf(it[1][0]) }; })) };
    });
  }
  /* given: order = the k of each tile in the order she tapped; match = for each left k, the right k she joined; sort and gap = the bin she tapped for each item. */
  function mark(act, given) {
    if (act.kind === 'order') return given.map((kk, i) => kk === i);
    if (act.kind === 'match') return act.left.map(l => given[l.k] === l.k);
    return act.items.map((it, i) => given[i] === it.right);
  }
  function stars(score, total) { const p = score / total; return p >= 1 ? 3 : p >= 0.8 ? 2 : p >= 0.6 ? 1 : 0; }
  const HELP = {
    see: ['Think of the answer. It is fine if you do not know.', 'Tap the card. It turns over to show the answer.'],
    order: ['Tap the one that comes first. It gets a 1.', 'Tap the rest in order. Tap one again to undo it.'],
    match: ['Tap one on the left. Then tap its partner on the right.', 'Tap a joined one to undo it.'],
    sort: ['Read the card. Then tap the box it belongs in.', 'You see how you did at the end.'],
    gap: ['Read the sentence. Try each word in the gap.', 'Tap the word that makes it true.'],
    quiz: ['One wrong answer is now crossed out.', 'Read the ones that are left. Tap the best one.'] };

  return { TOPICS, topic, lesson, quizSet, trySet, mark, stars, quizN, rng, SAY, HELP, NOT, QUIZ_N, MIX_N };
});
