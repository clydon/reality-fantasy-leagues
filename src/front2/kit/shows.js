// Each show in its own words: what its people are called, the question everybody asks of it, what scores, what always happens, a game somebody might type,
// and what a couch says while it's on. No season's results, and nobody from one that's on. `ink` is the show's own light, off its own picture.
//
// who, one: its people · ask: the week's question · gone: what happens to whoever it is · score: [points, for what] · bingo: nine things that always happen
// say: a game as somebody would type it, and what it's called · chat: [who, minute, words], "r" for Reddit's
export const SHOWS = {
  survivor: {
    name: "Survivor", lines: ["Survivor"], who: "castaways", one: "castaway", ask: "Who’s voted out?", gone: "Voted out", colour: "#e0561f", deep: "#1a0c08", glow: "#ff8a3c",
    score: [["+5", "Finds an idol"], ["+4", "Wins immunity"], ["+3", "Makes a big move"], ["+1", "Cries on camera"], ["−6", "Voted out"]],
    bingo: ["“Blindside”", "A fake idol", "Rain at camp", "“Dig deep”", "Rice runs low", "Somebody cries", "A secret trip", "Whispers at the well", "Torch snuffed"],
    say: ["Pick three people each. Whoever’s team scores the least is out every week", "Last one standing", "Pick three · lowest is out each week"],
    chat: [["maya", 12, "that shelter is not surviving the night"], ["r", 14, "he’s looking for an idol in front of everybody"], ["dev", 21, "DIG DEEP. drink"], ["riley", 33, "oh no. oh no no no"], ["r", 34, "I have never been this stressed about rice"], ["maya", 41, "I KNEW IT"]],
  },
  loveisland: {
    name: "Love Island", lines: ["Love", "Island"], who: "islanders", one: "islander", ask: "Who’s dumped?", gone: "Dumped", colour: "#ff2f86", deep: "#2a0418", glow: "#ffb04a",
    score: [["+5", "Picked first at a recoupling"], ["+4", "A kiss, not in a game"], ["+3", "Pulled for a chat"], ["+1", "“My type on paper”"], ["−6", "Dumped from the island"]],
    bingo: ["“I’ve got a text!”", "A bombshell", "“Pull you for a chat?”", "Slow-mo walk-in", "Tears by the pool", "The Hideaway", "“It is what it is”", "A kissing game", "Heads turn"],
    say: ["Pick a couple. You’re out when they are", "Till they part", "Pick a couple · out when they’re out"],
    chat: [["maya", 8, "he said he’s ‘open’. he’s open"], ["r", 11, "the walk-in music has never been this loud"], ["dev", 19, "I’VE GOT A TEXT"], ["riley", 27, "not at the fire pit. not tonight"], ["r", 28, "my group chat is in ruins"], ["maya", 44, "recouple her IMMEDIATELY"]],
  },
  dragrace: {
    name: "Drag Race", lines: ["Drag", "Race"], who: "queens", one: "queen", ask: "Who sashays away?", gone: "Sashayed away", colour: "#e6249b", deep: "#1c0420", glow: "#c59bff",
    score: [["+5", "Wins the challenge"], ["+4", "Wins the lip sync"], ["+3", "A reveal on the runway"], ["+1", "A read that lands"], ["−2", "In the bottom two"]],
    bingo: ["A death drop", "A wig comes off", "Tears at the mirror", "“Shantay, you stay”", "A judge gasps", "A read", "Glue where it shouldn’t be", "A reveal", "“Amen!”"],
    say: ["Rank the queens each week. Closest to the judges wins", "Second panel", "Rank them · closest to the judges"],
    chat: [["riley", 9, "that is a CURTAIN"], ["r", 13, "she sewed that in two hours and it shows"], ["maya", 26, "gagged. gagged!!"], ["dev", 38, "lip sync for your LIFE"], ["r", 39, "nobody is safe from this song"], ["riley", 43, "she did NOT just take that off"]],
  },
  traitors: {
    name: "The Traitors", lines: ["The", "Traitors"], who: "players", one: "player", ask: "Who’s murdered tonight?", gone: "Murdered", colour: "#b3202c", deep: "#140607", glow: "#e39a4a",
    score: [["+5", "Banishes a Traitor"], ["+4", "Wins a shield"], ["+2", "Is right at the round table"], ["+1", "“I’m a Faithful”"], ["−6", "Murdered in plain sight"]],
    bingo: ["“I’m 100% Faithful”", "The wrong one goes", "A knowing look", "A dramatic cape", "Late to breakfast", "A shield", "“Turret”", "Somebody whispers", "A theory on a napkin"],
    say: ["We’ve got five lives between us. Every banishing nobody saw coming costs one", "Five lives", "All of you together · keep one to win"],
    chat: [["dev", 6, "count the chairs at breakfast"], ["r", 10, "that cape has its own agent"], ["maya", 24, "he’s SO lying"], ["riley", 31, "why would you say that out loud"], ["r", 32, "faithfuls doing the traitors’ job again"], ["dev", 47, "WRONG. ONE."]],
  },
  bakeoff: {
    name: "Bake Off", lines: ["Bake", "Off"], who: "bakers", one: "baker", ask: "Who leaves the tent?", gone: "Left the tent", colour: "#3f9a4a", deep: "#0a1a10", glow: "#ffd27a",
    score: [["+5", "Star Baker"], ["+4", "Wins the technical"], ["+6", "A Hollywood handshake"], ["+1", "Bakes it again from scratch"], ["−2", "Raw in the middle"]],
    bingo: ["A soggy bottom", "Something falls", "“Claggy”", "A handshake", "Rain on the tent", "Ice cream won’t set", "“On your marks”", "Tears by the oven", "Too much lavender"],
    say: ["Guess the technical’s order each week. Closest wins", "The technical", "Put them in order · closest wins"],
    chat: [["maya", 7, "that is not a biscuit"], ["r", 15, "he’s gone near the freezer. never go near the freezer"], ["riley", 22, "it’s leaning"], ["dev", 23, "IT’S LEANING"], ["r", 24, "I can’t watch and I am watching"], ["maya", 49, "protect them all"]],
  },
  severance: {
    name: "Severance", lines: ["Severance"], who: "innies", one: "innie", ask: "Who breaks a rule first?", gone: "Sent to the break room", colour: "#1f7f73", deep: "#04161a", glow: "#a8e6d6",
    score: [["+5", "Breaks a company rule"], ["+3", "A smile that isn’t one"], ["+3", "Runs down a corridor"], ["+1", "A perk is handed out"], ["−2", "Sent to the break room"]],
    bingo: ["A long white hall", "An elevator ding", "A strange painting", "Someone says “work-life”", "The numbers look scary", "A party nobody wanted", "A goat, somehow", "Two people in one", "Snow"],
    say: ["Everyone writes one theory a week. Right ones pay double the earlier you called it", "Called it", "One theory a week · early pays double"],
    chat: [["dev", 5, "the hallway music is doing it again"], ["r", 17, "pause at the painting. just pause"], ["maya", 28, "never trust a man that cheerful"], ["riley", 36, "WHAT"], ["r", 37, "what"], ["dev", 45, "I need a week to think about that"]],
  },
  bear: {
    name: "The Bear", lines: ["The", "Bear"], who: "people in that kitchen", one: "cook", ask: "Who loses it first?", gone: "Walked out", colour: "#2d5bd0", deep: "#060d24", glow: "#8fb4ff",
    score: [["+5", "A perfect plate"], ["+3", "“Yes, chef!”"], ["+3", "Says sorry and means it"], ["+1", "“Corner!”"], ["−2", "Walks into the fridge to scream"]],
    bingo: ["“Corner!”", "“Heard”", "Something burns", "Clock close-up", "A guest star", "A phone nobody answers", "Somebody cries", "A perfect fork", "Tape, cut straight"],
    say: ["Bet your points on who walks out first. Right pays triple", "Boiling over", "Bet your points · right pays triple"],
    chat: [["riley", 4, "my heart rate. already"], ["r", 9, "one shot. they did it in one shot"], ["dev", 18, "HEARD"], ["maya", 29, "somebody hug him"], ["r", 30, "nobody hug him he’s holding a knife"], ["riley", 41, "ok now I’m hungry"]],
  },
  whitelotus: {
    name: "The White Lotus", lines: ["The White", "Lotus"], who: "guests", one: "guest", ask: "Who won’t check out?", gone: "Checked out", colour: "#c9632c", deep: "#1d0f08", glow: "#ffd58a",
    score: [["+5", "Ruins a dinner"], ["+4", "Lies to their husband"], ["+3", "Snaps at the staff"], ["+1", "A long look at the sea"], ["−6", "Doesn’t check out"]],
    bingo: ["A long look at the sea", "A drink before noon", "An animal, staring", "“We’re very private people”", "Someone’s phone, read", "A bad massage", "Money, mentioned", "A boat", "That music"],
    say: ["Everyone picks who doesn’t make it. Change it any week but it pays less", "Checking out", "Name one · the sooner, the more it pays"],
    chat: [["maya", 6, "everyone here is terrible. I love them"], ["r", 12, "the monkey knows"], ["dev", 25, "do NOT get on the boat"], ["riley", 40, "she got on the boat"], ["r", 41, "she got on the boat."], ["maya", 52, "that music should be illegal"]],
  },
  belowdeck: {
    name: "Below Deck", lines: ["Below", "Deck"], who: "crew", one: "crew member", ask: "Who gets sent home?", gone: "Sent home", colour: "#1d86c9", deep: "#041524", glow: "#ffcf5c",
    score: [["+5", "The guests cry when they leave"], ["+4", "Saves the dinner"], ["+3", "A crew romance"], ["+1", "Drops something in the sea"], ["−6", "Sent home"]],
    bingo: ["An impossible order", "The anchor slips", "Late for the shift", "A theme night", "Laundry, everywhere", "“Copy that”", "A slide goes up", "Tears in a cabin", "The tip"],
    say: ["Guess the tip every charter. Closest wins the pot", "The tip", "Guess it · closest takes the pot"],
    chat: [["dev", 3, "ten courses. TEN"], ["r", 16, "the preference sheet should be a crime"], ["riley", 23, "he’s asleep. he’s on watch and he’s asleep"], ["maya", 35, "that tip is an insult"], ["r", 36, "count it again"], ["dev", 42, "captain’s face. the captain’s FACE"]],
  },
  bigbrother: {
    name: "Big Brother", lines: ["Big", "Brother"], who: "houseguests", one: "houseguest", ask: "Who’s evicted?", gone: "Evicted", colour: "#e8482f", deep: "#200806", glow: "#ffd34a",
    score: [["+5", "Head of Household"], ["+4", "Wins the veto"], ["+3", "Pulls off a backdoor"], ["+1", "Talks to a camera alone"], ["−3", "On the block"]],
    bingo: ["“Expect the unexpected”", "A final two deal", "Whispering in the pantry", "Costumes", "Slop", "“Backdoor”", "Crying in the bathroom", "A blindside", "“It’s just a game”"],
    say: ["Pick who’s safe each week, never the same person twice", "No repeats", "Pick who’s safe · never the same twice"],
    chat: [["riley", 5, "that’s his third final two"], ["r", 14, "the pantry has heard things"], ["maya", 22, "USE THE VETO"], ["dev", 37, "she did not use the veto"], ["r", 38, "she did not use the veto"], ["riley", 43, "unbelievable television"]],
  },
  taskmaster: {
    name: "Taskmaster", lines: ["Task", "master"], who: "comedians", one: "comedian", ask: "Who comes last?", gone: "Last", colour: "#b0202a", deep: "#1a0507", glow: "#ffb870",
    score: [["+5", "Wins a task"], ["+3", "Breaks a prop"], ["+3", "Reads the rules again, too late"], ["+1", "Argues with the scores"], ["−2", "Disqualified"]],
    bingo: ["Disqualified", "“All the information’s on the task”", "A potato", "Somebody sprints", "Wet, for no reason", "A lie", "An odd hat", "Five points for nothing", "The shed"],
    say: ["Each week one of us sets the rest a task. The setter gives out the points", "Your own tasks", "Take turns setting it · the setter scores"],
    chat: [["dev", 6, "just read it AGAIN"], ["r", 13, "the potato is right there"], ["maya", 20, "five points. he should get five points"], ["riley", 34, "why is everyone wet"], ["r", 35, "an outrage. a stitch-up"], ["dev", 41, "I’d have done it in ten seconds"]],
  },
  dwts: {
    name: "Dancing with the Stars", lines: ["Dancing", "with the Stars"], who: "couples", one: "couple", ask: "Who’s going home?", gone: "Eliminated", colour: "#8b33c9", deep: "#14061f", glow: "#ffc9f2",
    score: [["+5", "A perfect score"], ["+4", "Top of the board"], ["+3", "A lift"], ["+1", "Cries before the music starts"], ["−6", "Eliminated"]],
    bingo: ["A perfect ten", "A wardrobe slip", "Tears", "A lift", "“This journey”", "Boos for a judge", "Glitter, everywhere", "A shirt comes off", "Theme night"],
    say: ["Be the fourth judge. Closest to the real scores each dance wins", "Fourth judge", "Score every dance · closest wins"],
    chat: [["maya", 9, "a SEVEN?"], ["r", 18, "robbed. in front of the whole country"], ["riley", 27, "I’m crying at a foxtrot"], ["dev", 39, "that lift!!!"], ["r", 40, "ten. ten. where’s the other ten"], ["maya", 55, "vote vote vote"]],
  },
  bachelor: {
    name: "The Bachelor", lines: ["The", "Bachelor"], who: "women", one: "contestant", ask: "Who gets the rose?", gone: "No rose", colour: "#c21f3a", deep: "#1c0509", glow: "#ffc2b0",
    score: [["+5", "First impression rose"], ["+4", "The one-on-one"], ["+3", "Steals him for a second"], ["+1", "“Here for the right reasons”"], ["−6", "No rose"]],
    bingo: ["“The right reasons”", "A limo entrance", "“Can I steal you?”", "Tears in a hallway", "A helicopter", "Rose petals", "“Connection”", "Wine, thrown", "“Most dramatic ever”"],
    say: ["Pick your final four on night one and never change it", "Night one", "Final four · picked on night one"],
    chat: [["riley", 4, "a HORSE. she came on a horse"], ["r", 12, "right reasons counter: nine"], ["dev", 21, "steal him. do it"], ["maya", 30, "she’s going to cry in the hallway"], ["r", 31, "hallway!"], ["riley", 58, "give her the ROSE"]],
  },
  topchef: {
    name: "Top Chef", lines: ["Top", "Chef"], who: "chefs", one: "chef", ask: "Who packs their knives?", gone: "Packed their knives", colour: "#d9771f", deep: "#1b0d04", glow: "#ffd9a0",
    score: [["+5", "Wins the big one"], ["+3", "Wins the quickfire"], ["+3", "Makes a judge close their eyes"], ["+1", "Risotto, against all advice"], ["−6", "Packs their knives"]],
    bingo: ["Risotto", "Undercooked", "“It needs acid”", "A cut finger", "“Hands up!”", "A dish for grandma", "Something’s missing", "Dessert, bravely", "A judge says nothing"],
    say: ["Draft two chefs. Win a quickfire and you steal one of mine", "Steal a chef", "Draft two · a quickfire steals one"],
    chat: [["dev", 8, "don’t make risotto"], ["r", 9, "he’s making risotto"], ["maya", 24, "WHERE is the acid"], ["riley", 38, "she closed her eyes. she closed her eyes!"], ["r", 39, "that’s a win. that’s the eyes"], ["dev", 47, "hungry again"]],
  },
  amazingrace: {
    name: "The Amazing Race", lines: ["The Amazing", "Race"], who: "teams", one: "team", ask: "Who’s last to the mat?", gone: "Eliminated", colour: "#1f8fc4", deep: "#04141f", glow: "#ffd23e",
    score: [["+5", "First to the mat"], ["+4", "Makes up three places"], ["+3", "Aces a roadblock"], ["+1", "Fights over a map"], ["−6", "Last to the mat"]],
    bingo: ["A wrong turn", "“Go go go!”", "A taxi won’t start", "Eats something awful", "Fights over a map", "Heights", "A missed clue", "A dance, taught fast", "To the mat"],
    say: ["Draft a team each. Points for the place they land in every week", "First to the mat", "Draft a team · points for each place"],
    chat: [["maya", 7, "the clue is BEHIND YOU"], ["r", 19, "read. the. clue."], ["dev", 26, "that taxi is not going there"], ["riley", 33, "run run run run"], ["r", 34, "photo finish on foot. amazing"], ["maya", 42, "I’d be out on day one"]],
  },
};

SHOWS.hellskitchen = {
  name: "Hell’s Kitchen", lines: ["Hell’s", "Kitchen"], who: "chefs", one: "chef", ask: "Who hands in the jacket?", gone: "Jacket off", colour: "#c0271c", deep: "#170503", glow: "#ffb14a",
  score: [["+5", "Runs the pass and lives"], ["+4", "Wins the challenge"], ["+3", "“Yes, chef!” and means it"], ["+1", "Saves a wellington"], ["−2", "Raw. In the middle"]],
  bingo: ["“It’s RAW!”", "Out of the kitchen", "A wellington", "Scallops, again", "Someone hides a pan", "“Yes, chef!”", "A punishment", "Tables walk out", "A long stare"],
  say: ["Everyone gets one chef out of a hat. Yours goes home, you make dinner", "Chef’s hat", "One each, at random · loser cooks"],
  chat: [["dev", 5, "it’s raw. it’s always raw"], ["r", 12, "he hid the pan. HE HID THE PAN"], ["maya", 21, "all of you, get OUT"], ["riley", 30, "I’d cry in the walk-in too"], ["r", 31, "that scallop had a family"], ["dev", 43, "jacket. now."]],
};
SHOWS.challenge = {
  name: "The Challenge", lines: ["The", "Challenge"], who: "challengers", one: "challenger", ask: "Who goes home tonight?", gone: "Sent home", colour: "#1c78a8", deep: "#04121b", glow: "#7fdcff",
  score: [["+5", "Wins the daily"], ["+5", "Comes back from elimination"], ["+3", "Says the name out loud"], ["+1", "Yells from the sideline"], ["−6", "Sent home"]],
  bingo: ["A helicopter", "“I’m coming for you”", "Someone’s partner quits", "A truck, moving", "Yelling at a bar", "Water, very cold", "An old grudge", "The whole house votes", "A bus ride home"],
  say: ["Draft two each. If yours wins an elimination, steal one of mine", "Winner takes one", "Draft two · an elimination steals one"],
  chat: [["dev", 4, "why is it always trucks"], ["r", 13, "he said the name. HE SAID THE NAME"], ["maya", 22, "she has been waiting six seasons for this"], ["riley", 31, "I would simply let go"], ["r", 32, "nobody asked you to look down"], ["dev", 46, "pack your bags. all of them"]],
};
SHOWS.maskedsinger = {
  name: "The Masked Singer", lines: ["The Masked", "Singer"], who: "masks", one: "mask", ask: "Who’s under there?", gone: "Unmasked", colour: "#e0561c", deep: "#1b0816", glow: "#ffc58a",
  score: [["+5", "Named before the clues"], ["+4", "Named by the second clue"], ["+3", "Brings the house down"], ["+1", "A prop nobody can explain"], ["−2", "The judges say a movie star"]],
  bingo: ["A wild guess", "A clue in a clue", "“Take it off!”", "A key change", "The head won’t come off", "A judge is sure", "A judge is wrong", "Confetti", "Somebody’s dad"],
  say: ["Everybody names a face for every mask. The earlier you’re right, the more it’s worth", "Under there", "Name them all · early pays most"],
  chat: [["maya", 6, "that is a professional"], ["r", 11, "it’s the same guess every season"], ["dev", 19, "I know that laugh"], ["riley", 28, "I KNOW THAT LAUGH"], ["r", 29, "it is never the movie star"], ["maya", 44, "no. NO. him??"]],
};
SHOWS.pitt = {
  name: "The Pitt", lines: ["The", "Pitt"], who: "doctors", one: "doctor", ask: "Who loses their cool first?", gone: "Sent home", colour: "#2c7f8c", deep: "#06151a", glow: "#ffe05a",
  score: [["+5", "Gets it before the scan does"], ["+3", "Says the hard thing kindly"], ["+3", "Eats an actual meal"], ["+1", "Runs"], ["−2", "Snaps at a student"]],
  bingo: ["The waiting room’s full", "A student goes pale", "No beds", "A family in the hall", "Somebody runs", "Coffee, cold", "A bad pun", "An hour’s gone", "Hands, washed hard"],
  say: ["Pick one doctor each. A point every time yours gets it right", "On shift", "One doctor each · a point when they’re right"],
  chat: [["riley", 4, "one hour. it’s been ONE hour"], ["r", 13, "somebody give that man a chair"], ["maya", 22, "she knew. she KNEW"], ["dev", 34, "I’ve stopped breathing"], ["r", 35, "same. all of us"], ["riley", 50, "I need to lie down"]],
};

/** Any show at all, by the kind it is: what's true of every one of them. */
export const KINDS = {
  contest: {
    who: "contestants", one: "contestant", ask: "Who goes home?", gone: "Went home",
    score: [["+5", "Wins the week"], ["+3", "Saves somebody"], ["+3", "A speech that works"], ["+1", "Cries on camera"], ["−6", "Goes home"]],
    bingo: ["Tears", "“I’m not here to make friends”", "A twist", "Somebody whispers", "A big speech", "A gasp", "Slow motion", "A shock exit", "“Journey”"],
    say: ["Pick who’s safe each week. One miss and you’re out", "No misses", "Pick who’s safe · one miss and you’re out"],
    chat: [["maya", 9, "oh she’s in trouble"], ["r", 14, "that edit. they’re going home"], ["dev", 22, "called it"], ["riley", 35, "NO"], ["r", 36, "no!!"], ["maya", 41, "best episode yet"]],
  },
  drama: {
    who: "characters", one: "character", ask: "Who lies first?", gone: "Written out",
    score: [["+5", "Tells the truth at last"], ["+4", "Gets away with it"], ["+3", "Walks out of a room"], ["+1", "Stares out of a window"], ["−6", "Written out"]],
    bingo: ["A slammed door", "A secret, half told", "Rain", "A phone, ignored", "“We need to talk”", "A long look", "Someone’s back", "A flashback", "The music stops"],
    say: ["One theory each a week. The earlier you called it, the more it pays", "Called it", "One theory a week · early pays more"],
    chat: [["dev", 6, "that’s not where he said he was"], ["r", 15, "watch the background. just saying"], ["maya", 27, "liar!!"], ["riley", 38, "WAIT"], ["r", 39, "wait."], ["dev", 46, "nobody text me for an hour"]],
  },
  comedy: {
    who: "characters", one: "character", ask: "Who says it first?", gone: "Left the room",
    score: [["+5", "Learns something, briefly"], ["+3", "The catchphrase"], ["+3", "Makes it so much worse"], ["+1", "Looks at the camera"], ["−2", "Says sorry, badly"]],
    bingo: ["The catchphrase", "A terrible plan", "Someone overhears", "A costume", "A door at the wrong time", "The plan works?!", "An ex", "Food, thrown", "A quiet nice bit"],
    say: ["Guess how many times they say the catchphrase. Closest picks the snacks", "Say the line", "Guess how many · closest picks the snacks"],
    chat: [["riley", 3, "here we go"], ["r", 8, "the look to camera. every time"], ["maya", 12, "THE PLAN"], ["dev", 16, "that’s a bingo"], ["r", 17, "rewound it twice"], ["riley", 21, "one more? one more"]],
  },
};
KINDS.competition = KINDS.contest;
KINDS.dating = SHOWS.loveisland;
KINDS.baking = {
  ...KINDS.contest, who: "makers", one: "maker", ask: "Whose falls over?",
  score: [["+5", "Best of the week"], ["+3", "Saves it at the last minute"], ["+3", "A judge says nothing, happily"], ["+1", "Starts again from scratch"], ["−2", "It cracks"]],
  bingo: ["Something falls", "“Two minutes!”", "It cracks", "A judge leans in", "Tears", "It’s stuck", "Too much glaze", "A hug", "“It’s got character”"],
  say: ["Guess whose falls over. Right, and you pick what we eat", "Whoops", "Pick one a week · right picks dinner"],
  chat: [["maya", 7, "it’s leaning"], ["dev", 8, "it’s fine"], ["r", 14, "it is not fine"], ["riley", 23, "NOT THE KILN"], ["r", 24, "I heard it from here"], ["maya", 41, "protect that person at all costs"]],
};
KINDS.reality = { ...KINDS.contest, ask: "Who starts it?", gone: "Walked out", score: [["+5", "Apologises, properly"], ["+4", "Starts the whole thing"], ["+3", "Walks out of dinner"], ["+1", "“I’m not even mad”"], ["−2", "Leaves the group chat"]] };
KINDS.quiz = { ...KINDS.contest, ask: "Who takes it home?", gone: "Out", score: [["+5", "Wins the lot"], ["+3", "Knows the one you didn’t"], ["+3", "Bets everything"], ["+1", "Says it out loud first"], ["−2", "Sure, and wrong"]] };
KINDS.sport = KINDS.contest;
/** What people type, and what it is. Anything else is a contest till they say otherwise. */
const MORE = {
  baking: "the great pottery throw down|great british sewing bee|is it cake|blown away|cake wars|cupcake wars|nailed it|the big flower fight|glow up|making it|halloween wars|chopped|masterchef|junior bake off",
  dating: "love is blind|too hot to handle|the ultimatum|perfect match|married at first sight|90 day fiance|the bachelorette|bachelor in paradise|temptation island|farmer wants a wife|the golden bachelor",
  reality: "vanderpump rules|summer house|southern charm|the real housewives of atlanta|the real housewives of beverly hills|the kardashians|selling sunset|jersey shore|keeping up with the kardashians|the secret lives of mormon wives",
  quiz: "jeopardy|wheel of fortune|the price is right|family feud|the chase|who wants to be a millionaire|deal or no deal|the 1% club|university challenge|pointless|only connect",
  drama: "severance|succession|the last of us|house of the dragon|bridgerton|stranger things|grey's anatomy|the pitt|yellowstone|landman|wednesday|industry|slow horses|andor|the diplomat|outlander|the crown|euphoria|pluribus|shrinking|you|lost|game of thrones|the sopranos|mad men|breaking bad|better call saul|doctor who|law & order",
  comedy: "abbott elementary|ted lasso|the office|parks and recreation|friends|seinfeld|scrubs|only murders in the building|hacks|what we do in the shadows|the simpsons|bob's burgers|brooklyn nine-nine|new girl|schitt's creek|the studio|curb your enthusiasm|south park|bluey|always sunny",
};
const clean = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/^(the|rupaul's)\s+/, "").replace(/\s+(us|usa|uk|au|australia)$/, "").replace(/[^a-z0-9' ]/g, "").trim();
/** What its fans call it, and what else it's called. */
const OTHER = { rpdr: "dragrace", tar: "amazingrace", lib: "loveisblind", "li": "loveisland", "liusa": "loveisland", hk: "hellskitchen", gbbs: "bakeoff", bbus: "bigbrother", "mtv the challenge": "challenge", agt: "americasgottalent", mafs: "marriedatfirstsight", rhoslc: "housewives", wl: "whitelotus", "great british bake off": "bakeoff", "great british baking show": "bakeoff", gbbo: "bakeoff", dwts: "dwts", rupaul: "dragrace", "rupaul's drag race": "dragrace", bachelorette: "bachelor", bb: "bigbrother", "below deck med": "belowdeck", "below deck mediterranean": "belowdeck" };
/** One of the list's by what's been typed, if it's surely that. */
export const ours = (typed, list) => {
  const t = clean(typed);
  if (!t) return null;
  const key = OTHER[t] ?? null;
  return list.find((s) => s.key === key || clean(s.name) === t || s.key === t.replace(/ /g, "")) ?? null;
};
const HUES = [["#6d3df0", "#0d0726", "#b9a2ff"], ["#0f9d8a", "#03191a", "#8ff0de"], ["#d8431f", "#1d0a05", "#ffb48a"], ["#2263e0", "#050f28", "#9cc2ff"], ["#c42a78", "#1f0515", "#ffb0d6"], ["#8a6a12", "#191203", "#ffe08a"]];
/** A show nobody's told us about: its name as typed, its kind's words, and a light of its own that's always the same one. */
export function anyShow(typed) {
  const name = typed.trim().replace(/\s+/g, " ").slice(0, 34);
  const t = clean(name);
  const kind = Object.keys(MORE).find((k) => MORE[k].split("|").some((x) => clean(x) === t)) ?? "contest";
  const hue = HUES[[...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
  // Two lines where one would be small.
  const words = name.split(" ");
  let lines = [name];
  if (name.length > 9 && words.length > 1) {
    const at = words.map((_, i) => i).slice(1).sort((a, b) => Math.abs(words.slice(0, a).join(" ").length * 2 - name.length) - Math.abs(words.slice(0, b).join(" ").length * 2 - name.length))[0];
    lines = [words.slice(0, at).join(" "), words.slice(at).join(" ")];
  }
  return { ...KINDS[kind], name, lines, colour: hue[0], deep: hue[1], glow: hue[2], any: true };
}

/** The couch: made up, and the page says so. A face each, as the app draws them (faces.json; scripts/front/faces.js). */
export const PEOPLE = {
  you: { name: "You", face: "you", colour: "#f3f6fb" },
  maya: { name: "Maya", face: "maya", colour: "#a76bb0" },
  dev: { name: "Dev", face: "dev", colour: "#f2804b" },
  riley: { name: "Riley", face: "riley", colour: "#5089c9" },
  sam: { name: "Sam", face: "sam", colour: "#8db85e" },
  r: { name: "Reddit", face: null, colour: "#ff4500" },
};
export const face = (k, size) => `<span class="k-face" style="width:${size}px;height:${size}px;background:${PEOPLE[k].colour}">${PEOPLE[k].face ? `<img src="a/face-${PEOPLE[k].face}.svg" alt="" width="${size}" height="${size}">` : ""}</span>`;
/** Every one's file by its own name, so the build finds them: a/face-you.svg a/face-maya.svg a/face-dev.svg a/face-riley.svg a/face-sam.svg */
export const FACES = ["a/face-you.svg", "a/face-maya.svg", "a/face-dev.svg", "a/face-riley.svg", "a/face-sam.svg"];
