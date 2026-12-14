/**
 * Task bank: 12 days (2 weeks). Day 13+ repeats from day 1 until more days are added.
 * Order follows the weekday rotation: Mon vocab, Tue reading, Wed grammar,
 * Thu listening (transcript traps), Fri collocations, Sat mixed review.
 * a = index of the correct option (0-based). why = short explanation shown after submitting.
 * To override a day: edit its row in the "Tasks" sheet (questions_json column).
 */
const TF = ['TRUE', 'FALSE', 'NOT GIVEN'];

const TASK_BANK = [
  // ---------- WEEK 1 ----------
  { skill: 'vocab', title: 'Academic synonyms', questions: [
    { q: 'The number of tourists rose <b>considerably</b>. Closest meaning:', options: ['slightly', 'significantly', 'rarely', 'gradually'], a: 1, why: 'considerably = significantly, by a large amount.' },
    { q: '<b>Mitigate</b> means…', options: ['make worse', 'make less severe', 'measure', 'ignore'], a: 1, why: 'mitigate the effects = reduce how bad they are.' },
    { q: 'Best paraphrase of "people who live in cities":', options: ['urban residents', 'rural dwellers', 'commuters', 'tourists'], a: 0, why: 'urban = city; rural = countryside.' },
    { q: 'The government should <b>allocate</b> more funds to education.', options: ['remove', 'assign', 'borrow', 'criticise'], a: 1, why: 'allocate = give/assign resources for a purpose.' },
    { q: 'A <b>detrimental</b> effect is…', options: ['harmful', 'beneficial', 'neutral', 'temporary'], a: 0, why: 'detrimental = causing harm. Common in Task 2 essays.' }
  ]},
  { skill: 'reading', title: 'Urban green spaces (T/F/NG)',
    intro: 'Urban parks are often seen simply as places for leisure, yet recent research suggests their value extends far beyond recreation. A 2019 study conducted in three European cities found that residents living within 300 metres of a green space reported lower levels of stress than those living further away. Trees in parks also reduce air temperatures in summer by up to 4°C, a phenomenon known as the "cooling effect". However, the benefits are not evenly distributed. Wealthier neighbourhoods tend to have more green space per person, and some researchers argue that new parks can push up property prices, forcing out the very residents they were meant to help. City planners are therefore being urged to consider not only how many parks to build, but where.',
    questions: [
    { q: 'The 2019 study took place in four European cities.', options: TF, a: 1, why: 'The text says three cities.' },
    { q: 'People living close to parks reported less stress.', options: TF, a: 0, why: '"within 300 metres… reported lower levels of stress".' },
    { q: 'Parks can lower summer temperatures by more than 5°C.', options: TF, a: 1, why: '"up to 4°C" means not more than 4.' },
    { q: 'Most city planners oppose building new parks.', options: TF, a: 2, why: 'Planners\' opinions are not given, only that they are "being urged".' },
    { q: 'New parks may cause housing costs to rise.', options: TF, a: 0, why: '"push up property prices" = housing costs rise.' }
  ]},
  { skill: 'grammar', title: 'Conditionals & agreement', questions: [
    { q: 'If I ___ more time, I would study abroad.', options: ['have', 'had', 'will have', 'would have'], a: 1, why: 'Second conditional: if + past simple, would + verb.' },
    { q: 'The number of students ___ increased since 2010.', options: ['have', 'has', 'are', 'were'], a: 1, why: '"The number of" is singular. ("A number of" is plural.)' },
    { q: 'By the time the lecture started, we ___ for an hour.', options: ['waited', 'have waited', 'had been waiting', 'are waiting'], a: 2, why: 'Past perfect continuous for duration before a past moment.' },
    { q: 'This is the university ___ my brother studied.', options: ['which', 'where', 'who', 'what'], a: 1, why: 'Place + where.' },
    { q: 'Neither the teacher nor the students ___ happy with the results.', options: ['was', 'were', 'is', 'be'], a: 1, why: 'With neither…nor, the verb agrees with the nearer subject (students).' }
  ]},
  { skill: 'listening', title: 'Section 1 traps (transcripts)',
    intro: 'Read each line like an IELTS Section 1 recording. Speakers often correct themselves: the LAST version is the answer.',
    questions: [
    { q: '"My flight is on the 13th… oh sorry, no, it\'s the 30th." Date?', options: ['13th', '30th', '3rd', '31st'], a: 1, why: 'The speaker corrects to the 30th.' },
    { q: '"The course costs 250 dollars, but students get a 50-dollar discount." A student pays:', options: ['$250', '$300', '$200', '$50'], a: 2, why: '250 − 50 = 200.' },
    { q: '"My surname is T-H-O-M-P-S-O-N." Correct spelling:', options: ['Thomson', 'Tompson', 'Thompson', 'Thomsen'], a: 2, why: 'Spelling mistakes = 0 marks in IELTS.' },
    { q: '"We meet on Tuesdays… well, we used to, but now it\'s Thursdays." Meeting day now:', options: ['Tuesday', 'Thursday', 'Both', 'Wednesday'], a: 1, why: '"used to" = past; "now" = Thursday.' },
    { q: '"The library is next to the bank, opposite the post office." The library is…', options: ['opposite the bank', 'next to the post office', 'next to the bank', 'behind the bank'], a: 2, why: 'Map questions: listen for the exact preposition.' }
  ]},
  { skill: 'colloc', title: 'Verb + noun collocations', questions: [
    { q: '___ a decision', options: ['do', 'make', 'put', 'give'], a: 1, why: 'make a decision.' },
    { q: '___ research', options: ['make', 'do', 'take', 'have'], a: 1, why: 'do / conduct research.' },
    { q: 'There was a ___ increase in prices.', options: ['sharp', 'tall', 'heavy', 'wide'], a: 0, why: 'sharp increase/decrease: Task 1 favourite.' },
    { q: 'Students should ___ attention to details.', options: ['pay', 'give out', 'make', 'take'], a: 0, why: 'pay attention to.' },
    { q: 'Flights were cancelled because of heavy ___.', options: ['rain', 'sun', 'breeze', 'sky'], a: 0, why: 'heavy rain (not "strong rain").' }
  ]},
  { skill: 'review', title: 'Week 1 review', questions: [
    { q: '<b>Detrimental</b> is closest to…', options: ['useful', 'harmful', 'modern', 'quick'], a: 1, why: 'From Monday.' },
    { q: 'If she ___ harder, she would pass.', options: ['studies', 'studied', 'will study', 'has studied'], a: 1, why: 'Second conditional.' },
    { q: 'Everyone ___ mistakes when learning.', options: ['does', 'makes', 'takes', 'gets'], a: 1, why: 'make a mistake.' },
    { q: 'In T/F/NG, the text says nothing about the statement. Answer:', options: ['TRUE', 'FALSE', 'NOT GIVEN'], a: 2, why: 'No information = NOT GIVEN. Contradiction = FALSE.' },
    { q: '"It\'s 15… sorry, 50 pounds." Price?', options: ['£15', '£50', '£5', '£65'], a: 1, why: 'The correction wins.' }
  ]},

  // ---------- WEEK 2 ----------
  { skill: 'vocab', title: 'Environment words', questions: [
    { q: '<b>Deforestation</b> is…', options: ['planting new trees', 'cutting down forests', 'protecting animals', 'cleaning rivers'], a: 1, why: 'de- = remove; forest.' },
    { q: '<b>Renewable</b> energy is energy that…', options: ['will run out soon', 'is naturally replaced', 'is very expensive', 'comes from coal'], a: 1, why: 'Solar, wind: naturally replaced. Opposite: finite / non-renewable.' },
    { q: 'Car <b>emissions</b> are…', options: ['gases released into the air', 'car prices', 'road accidents', 'traffic rules'], a: 0, why: 'carbon emissions = CO₂ released.' },
    { q: 'Best paraphrase of "global warming":', options: ['rising world temperatures', 'cold winters', 'air travel', 'heavy rain'], a: 0, why: 'IELTS paraphrases keywords; learn pairs.' },
    { q: 'Clean water is <b>scarce</b> in many regions.', options: ['plentiful', 'in short supply', 'expensive', 'dirty'], a: 1, why: 'scarce = not enough. Noun: scarcity.' }
  ]},
  { skill: 'reading', title: 'Remote work (T/F/NG)',
    intro: 'The shift to remote work, accelerated by the pandemic, has divided economists. Supporters point to surveys in which employees report saving an average of 72 minutes a day by not commuting. Critics, however, warn that younger workers may lose out, since much professional learning happens informally, through overhearing conversations and asking quick questions. A 2022 experiment at a large software company found that junior engineers who sat near their teammates received 22% more feedback on their code than those who worked remotely. Interestingly, the same experiment showed that senior engineers were less productive when sitting close to junior colleagues, because they spent more time helping others. The researchers concluded that the best arrangement depends on a worker\'s career stage.',
    questions: [
    { q: 'Remote workers save over an hour a day on average by not commuting.', options: TF, a: 0, why: '72 minutes > 1 hour.' },
    { q: 'All economists agree that remote work is beneficial.', options: TF, a: 1, why: '"has divided economists".' },
    { q: 'The 2022 experiment took place at a software company.', options: TF, a: 0, why: '"a large software company".' },
    { q: 'Junior engineers working remotely received more feedback.', options: TF, a: 1, why: 'Those sitting near teammates got 22% more.' },
    { q: 'The company ended remote work after the experiment.', options: TF, a: 2, why: 'The company\'s decision is not mentioned.' }
  ]},
  { skill: 'grammar', title: 'Passive, articles, tenses', questions: [
    { q: 'The bridge ___ in 1998.', options: ['built', 'was built', 'has built', 'is building'], a: 1, why: 'Past passive: was/were + V3.' },
    { q: 'She is ___ honest person.', options: ['a', 'an', 'the', '—'], a: 1, why: '"honest" starts with a vowel SOUND (silent h).' },
    { q: 'I ___ in Tashkent since 2015.', options: ['live', 'lived', 'have lived', 'am living'], a: 2, why: 'since + present perfect.' },
    { q: 'Despite ___ tired, he finished the essay.', options: ['be', 'being', 'he was', 'to be'], a: 1, why: 'despite + -ing / noun.' },
    { q: 'The graph shows ___ number of cars sold.', options: ['a', 'an', 'the', '—'], a: 2, why: 'Task 1: "the number of", "the proportion of".' }
  ]},
  { skill: 'listening', title: 'Numbers & spelling (transcripts)',
    intro: 'Section 1 loves numbers, phone numbers and postcodes. "Double" means the digit is repeated; "oh" can mean zero.',
    questions: [
    { q: '"The room is 214… no, wait, 241." Room number:', options: ['214', '241', '204', '421'], a: 1, why: 'Correction wins.' },
    { q: '"Zero seven seven, double four, three nine one." Phone:', options: ['0774391', '07744391', '07743391', '0774491'], a: 1, why: 'double four = 44.' },
    { q: '"The tour starts at 9:15, but please arrive fifteen minutes early." Arrive at:', options: ['9:15', '9:30', '9:00', '8:45'], a: 2, why: '9:15 − 15 min = 9:00.' },
    { q: '"I\'d like the large room… actually, the medium one is cheaper, I\'ll take that." Room:', options: ['large', 'medium', 'small', 'both'], a: 1, why: 'Final choice is medium.' },
    { q: '"The postcode is B-S-seven, four-H-J." Postcode:', options: ['BS7 4HJ', 'BS74 HJ', 'B57 4HJ', 'BS7 4JH'], a: 0, why: 'Write letters in the order you hear them.' }
  ]},
  { skill: 'colloc', title: 'Collocations for essays', questions: [
    { q: 'After the debate, they ___ a conclusion.', options: ['made', 'reached', 'did', 'got up'], a: 1, why: 'reach / come to a conclusion.' },
    { q: 'Parents ___ an important role in education.', options: ['play', 'make', 'do', 'have got'], a: 0, why: 'play a role in.' },
    { q: 'She ___ good progress in English.', options: ['did', 'made', 'took', 'got'], a: 1, why: 'make progress.' },
    { q: 'Technology has had a ___ impact on society.', options: ['significant', 'tall', 'wide-open', 'heavy-duty'], a: 0, why: 'significant / profound impact.' },
    { q: 'Investors ___ a risk when they buy shares.', options: ['make', 'do', 'take', 'give'], a: 2, why: 'take a risk.' }
  ]},
  { skill: 'review', title: 'Week 2 review', questions: [
    { q: '<b>Scarce</b> means…', options: ['plentiful', 'in short supply', 'cheap', 'frozen'], a: 1, why: 'From Monday.' },
    { q: 'The results ___ last week.', options: ['published', 'were published', 'have published', 'publish'], a: 1, why: 'Past passive.' },
    { q: 'Teachers ___ a key role in motivation.', options: ['make', 'play', 'do', 'give'], a: 1, why: 'play a role.' },
    { q: 'Keywords in IELTS questions are usually…', options: ['copied exactly from the text', 'paraphrased', 'written in capitals', 'not important'], a: 1, why: 'Look for synonyms, not identical words.' },
    { q: '"Double seven" means…', options: ['7', '14', '77', '707'], a: 2, why: 'double = the same digit twice.' }
  ]}
];
