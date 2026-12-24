// English strings: the source of truth. `fr.ts` must have every key (TypeScript checks it).
// Sections are by screen / system; add yours at the end of the section it belongs to.
// Placeholders are `{name}` (fill with `fmt`), plurals are `{ one, other }` (pick with `plural`).
import type { Human } from '../abduct/rooms/layout';
import type { RoomId, UpgradeId } from '../contracts';
import type { CommentKey, DeepZibEvent, ZibEvent } from '../levels/humor';
import { RELEASE_LABEL } from '../core/version'; // v0.2 release hygiene

type Lines = readonly string[];
type SpecimenNotes = { clue: string; pending: string; once: string; again: string };
type Plural = { one: string; other: string };

const routes = {
  // v4 L9 1955
  // v4 Birch Lane
  mabel_stockroom: { route: "Stockroom door", difficulty: "rack & Crumb" },
  mabel_vent: { route: "Roof vent", difficulty: "trolley & vent" },
  nora_side: { route: "Side door", difficulty: "workbench & laser" },
  nora_loft: { route: "Loft hatch", difficulty: "tool chest & laser" },
  len_workshop: { route: "Workshop door", difficulty: "counter & vice" },
  len_skylight: { route: "Skylight", difficulty: "handlebars & lift" },
  // v4 1122
  rodney_flap: {"route": "Supply flap", "difficulty": "rack & timed curtain"},
  rodney_loft: {"route": "Banner loft", "difficulty": "chest & swinging shield"},
  black_knight_arch: {"route": "Toll arch", "difficulty": "counter & portcullis"},
  black_knight_loft: {"route": "Portcullis loft", "difficulty": "wheel & gate"},
  tom_stair: {"route": "Stone stair", "difficulty": "lectern & sparks"},
  tom_smoke: {"route": "Smoke hole", "difficulty": "flue & sparks"},
  // v4 2199
  artie_garden: { route: "Garden door", difficulty: "long & clear" },
  artie_bath: { route: "Bathroom hatch", difficulty: "short & timed" },
  penny_service: { route: "Service door", difficulty: "long & clear" },
  penny_loft: { route: "Ticket loft", difficulty: "short & timed" },
  moe_returns: { route: "Side returns", difficulty: "long & clear" },
  moe_vent: { route: "Voice vent", difficulty: "short & timed" },
  inventor_balcony: { route: "Clock balcony", difficulty: "gears & cable" },
  inventor_service: { route: "Service door", difficulty: "bell & gate" },
  // v4 1953
  forester_kitchen: { route: "Kitchen window", difficulty: "trolley & creaks" },
  forester_attic: { route: "Attic hatch", difficulty: "searching probe" },
  van_bell_staff: { route: "Staff door", difficulty: "rail & castors" },
  van_bell_vent: { route: "Booth vent", difficulty: "timed shutter" },
  collier_vestry: { route: "Vestry door", difficulty: "pew & loose boards" },
  collier_bell: { route: "Bell hatch", difficulty: "swinging clapper" },
  bully_transom: { route: "Awning transom", difficulty: "jukebox & fan" },
  bully_kitchen: { route: "Kitchen door", difficulty: "cart & sleeping Lyle" },
  band_hatch: { route: "Bandstand hatch", difficulty: "mic stand & balloons" },
  band_canopy: { route: "Loading canopy", difficulty: "amp trolley & floorboards" },
  farm_window: { route: 'Window', difficulty: 'easy' },
  farm_chimney: { route: 'Chimney', difficulty: 'fast & risky' },
  laundry_skylight: { route: 'Skylight', difficulty: 'short & risky' },
  laundry_loading: { route: 'Loading door', difficulty: 'long & safe' },
  dave_roof: { route: 'Roof hatch', difficulty: 'attic, swingy' },
  dave_patio: { route: 'Patio door', difficulty: 'creaky stairs' },
  barb_chimney: { route: 'Chimney', difficulty: 'short, sooty' },
  barb_backdoor: { route: 'Back door', difficulty: 'long, Biscuit' },
  gary_skylight: { route: 'Skylight', difficulty: 'lasers' },
  gary_garagedoor: { route: 'Garage door', difficulty: 'timed door' },
  nigel_skylight: { route: 'Skylight', difficulty: 'dino maze, lasers' },
  nigel_loading: { route: 'Loading bay', difficulty: 'gift shop' },
  kev_vent: { route: 'Roof vent', difficulty: 'bass & fans' },
  kev_fireescape: { route: 'Fire escape', difficulty: 'past Tiny' },
  mayor_clocktower: { route: 'Clock tower', difficulty: 'gears' },
  mayor_elevator: { route: 'Elevator shaft', difficulty: 'moving car' },
  // L5 pier code
  bubbles_roof: { route: 'Roof panel', difficulty: 'sea lion, keep Bubbles wet' },
  bubbles_tunnel: { route: 'Service tunnel', difficulty: 'flooded, jellyfish' },
  pete_gallery: { route: 'Lamp gallery', difficulty: 'turning lens' },
  pete_slipway: { route: 'Down the tower', difficulty: 'stairs & slipway' },
  sal_loft: { route: 'Ice chute', difficulty: 'climb the draught' },
  sal_dock: { route: 'Cold store', difficulty: 'Kipper & crates' },
  // L6 clinic code
  hank_front: { route: 'Front doors', difficulty: 'revolving door' },
  hank_rear: { route: 'Rear entrance', difficulty: 'laundry cart' },
  osei_helipad: { route: 'Roof helipad', difficulty: 'lift shaft' },
  osei_pharmacy: { route: 'Pharmacy hatch', difficulty: 'pill shelves' },
  pemberton_window: { route: 'Recovery window', difficulty: 'past Roland' },
  pemberton_chute: { route: 'Laundry chute', difficulty: 'chute draft' },
  // L7 cruise code
  captain_mast: { route: 'Mast hatch', difficulty: 'chart room, timed hatch' },
  captain_funnel: { route: 'Funnel', difficulty: 'engine room, sooty' },
  marco_skylight: { route: 'Galley skylight', difficulty: 'hood fans' },
  marco_promenade: { route: 'Promenade door', difficulty: 'dessert trolley' },
  greg_awning: { route: 'Sun-deck awning', difficulty: 'deckchair stack' },
  // v4 L8
  echo_appeal: { route: "Appeals hatch", difficulty: "shaft, hanging bell" },
  greg_cabin: { route: 'Porthole', difficulty: 'cabins, camera' },
} satisfies Record<RoomId, { route: string; difficulty: string }>;

const upgrades = {
  beam_dampener: {
    name: 'Beam Dampener',
    effect: 'Less limb swing',
    desc: 'Specimens arrive 30% less noodly. Warranty void if used on actual noodles.',
  },
  hush_drive: {
    name: 'Hush Drive',
    effect: 'Spotting fuse 1.25 s · Wake fills slower',
    desc: 'A tiny muffler for your anti-gravity. Dogs now hear only a faint, polite hum.',
  },

  snooze_ray: {
    name: 'Snooze Ray',
    effect: 'Double-tap: calm every sleeper',
    desc: 'Once per building, a double-tap hums a lullaby that knocks 40 off every wake meter. Side effects: yawning.',
  },
} satisfies Record<UpgradeId, { name: string; effect: string; desc: string }>;

const zib = {
  start: ['Okay. Okay okay okay. Be cool, Zib.', "Deep breaths. Don't throw up. Again."],
  start2: ['Does the dryer take Glorbs?', 'Doyle lived. I can do this. Breathe.'],
  cone: ['Headlights! Act natural!', 'Look like a cloud. LOOK LIKE A CLOUD.'],
  bark: ['Good doggy… sleepy doggy…', "Shh! Shhh! Who's a quiet boy?"],
  neon: ['The buzzy light is scrambling my brain!', 'Ooh, pretty. Ow, steering.'],
  powerline: ['OW. Who puts string in the SKY?', 'Power line! Earth is so badly designed.'],
  highSus: ["They're looking! THEY'RE LOOKING!", 'Think innocent thoughts!'],
  nearRing: ["Hover… hover… don't sneeze…", "That's the one. Hold still…"],
  locked: ['Locked on! Mom would be so proud.', 'Beam time. Gently, Zib. Gently.'],
  respawn: ['Nobody saw that. Nobody saw anything.', 'Take two. Totally fine. Totally.'],
} satisfies Record<ZibEvent, Lines>;

const vrell = {
  rejected: [
    "Specimen not delivered. I've filed this under 'learning experiences'.",
    'No specimen. Just vibes. Vibes do not count toward quota.',
    "The hatch was right there. It's a very big hatch.",
  ],
  woke: [
    'The specimen woke up and saw your face. HR has questions.',
    "He's awake and telling everyone. Next time: gentler. Like a sigh.",
    "'Gentle beam' does not mean 'beam while screaming'.",
  ],
  perfect: [
    'Excellent work. I will be taking credit for this at the quarterly review.',
    "Look at all those stars. Don’t let it go to your antennae.",
    "Textbook. We're putting you in the textbook. As a footnote.",
  ],
  spotted: [
    'Spotted {spotted} times. The town has a WhatsApp group about you now.',
    "You're a local legend. That is the opposite of the job.",
  ],
  bonks: [
    '{bonks} bonks. The specimen is now more bruise than human.',
    'I asked for a specimen, not a piñata.',
    'Every bonk is a form. You owe me {bonks} forms.',
  ],
  stole: [
    'You also brought back {item}. Accounting is thrilled. Accounting is never thrilled.',
    '{item}, logged as "Earth artefact". Please stop shoplifting from planets.',
  ],
  dignity: ['Dignity at {dignity}%. Honestly, about average for a human.', 'Dignity at {dignity}%. Do not worry, they will blame it on the mattress.'],
  slow: ['Delivered, eventually. Overtime is unpaid, by the way.', 'That took a while. I aged. I do not age.'],
  clean: ['Zero bonks. Are you even trying to make my day interesting?', 'Zero bonks. I had already pre-filled the bruise forms. Thanks for nothing.'],
  default: [
    "Adequate. My favourite word. It means I don't have to talk to anyone.",
    'Specimen received. Please wipe down the beam.',
  ],
} satisfies Record<CommentKey, Lines>;

const deepZib = {
  // v4 Birch Lane
  birchHandprint: ["Caught white-handed. And it isn’t even my hand."],
  birchRetry: ["Around the lamp this time. It knows what I look like now."],
  birchLaunch: ["Two sleepers. One neighbour who never blinks. I can do this. Probably."],
  birchBinLid: ["Is that one of ours? …It’s a bin lid. Nice lines, though."],
  birchReturned: ["One aboard. That ties my record. They’re making me do it twice."],
  // v0.2 copy: the Bakery opener (Zib's first live call)
  birchBakery: ["First live call. Right. Do I knock, or will that wake the cat?"],
  // v4 L9 1955
  // v4 1122
  start10: ["No horses. Just coconuts. Vrell, is that what you meant by a company car?"],
  // v4 1953
  start1953: ["Vrell, the special effects are in the car park."],
  queue1953: ["Is that… Vrell? With a clipboard? Of course it’s Vrell."],
  projector1953: ["They spotted me and clapped. They think I’m the 3-D."],
  sneeze1953: ["A war machine just sneezed on me. Does that count as a sick day?"],
  // v4 openings
  evacuees1953: ["Headlights! Never overtake an evacuation. It's rude, and it's evidence."],
  cruisers1955: ["Cruisers on the cross street! Wait for a gap, like a well-raised hubcap."],
  // engine merge (F1): a neighbour’s car (the farm pickup, the laundry van)
  driver: ['Headlights on the road! Who drives around at this hour? Besides me.'],
  spotter1953: ['Binoculars on the church tower! Is that a Pruitt? They’ve been watching since 1953?!'],
  // v4 2199
  start12: ["They’ve sent poets. Vrell, are their books loaded?"],
  demolition: ["Demolition in thirty seconds!"],
  start9: [
    "1955! Do I blend in better with chrome, or does that make me look like a hubcap?",
    "1955! If I pass my grandad's saucer, do I wave or act like I don't know him?",
  ],
  timeCarWarn: [
    'Hear that engine? Take the west turnout and meet it up the road!',
    'Engine revving! Cut through the west turnout to intercept it!',
  ],
  timeCarLaunch: [
    "It's flooring it! Match its speed before 10:04!",
    'Sparks off the wheels! Match its pace before it hits 88!',
  ],
  lightning: [
    '1.21 gigawatts into the clock! My antennae are standing straight up!',
    "10:04! Lightning nailed the tower—glad I'm rubber! Wait, AM I?",
  ],
  timeCarMissed: [
    'Gone in two trails of fire! See you in 1985, I guess.',
    "88 mph and poof! Vrell's making me file Form 88-MPH by hand.",
  ],
  timeCarCaught: [
    'Impounded at 87 mph! Does this void its warranty?',
    'Got it! One stainless time car in the hold—take THAT, continuum!',
  ],
  stormClosing: ['Thirty seconds until the storm passes. After that, our pass expires!'],
  // v4 1122
  grailSentry: ["Down behind the wall!"],
  cow: ["Incoming dairy!"],
  clop: ["Those hooves are nuts."],
  rabbit: ["Look at the teeth!"],
  // v4 2199
  poetry: ["Poetry ahead. Ears shut!"],
  dozer: ["Mind the blade!"],
  eraLight: ["That lamp's looking at ME. Back into the dark!", 'Spotlight! Act like a cloud. A completely ordinary cloud.'],
  eraWatcher: ["That regular's looking straight out the window!"],
  eraPolice: ['1955 patrol car. Its headlights can see just fine!'],
  start3: ['Three houses before dawn. Suburbia: ring doorbells, dogs, and grudges.', 'Three houses in one cul-de-sac. Do I park in the middle or keep the engine running?'],
  start4: ['Downtown Grimsby. Mom said cities are where saucers go to get towed.', 'Okay. Downtown. Be cool. Act like a pigeon.'],
  // v4 story
  start5: ["Barnacle Bay! Wait—I'm abducting a DOLPHIN? Do I need a bucket?", 'Does a dolphin fit in the hold, or do I leave the dome cracked?'],
  start6: ["St. Mildred's. Humans pay to get probed here? Earth is deeply weird.", 'Wait—do I knock before I probe, or does the beam count as knocking?'],
  start7: ['A whole cruise ship, off-books. Vrell is definitely getting us both fired.', "The floor's moving! Do saucers get seasick, or is that just me?"],
  start8: ["Three million years ago and it's STILL Grimsby. Where's Krix?!", "If I'm three million years early, do I still have to clock in?"],
  twoOfThree: [
    "Two in the hold! They’re snoring in stereo. Is that normal?!",
    "Two down, one to go. Nobody sneeze. Especially me.",
    "One more! I can almost hear Vrell saying 'adequate'.",
  ],
  police: ['Police cruiser! Look like weather!', "That's a COP. Do I have my licence? Do saucers HAVE licences?"],
  patrol: ['Patrol car! Act like a streetlight. A tall, wobbly streetlight.', 'Another police car. This town has more cops than crimes. Until now.'],
  traffic: ['Traffic! Why is anyone driving at 3 AM? Go HOME.', "Taxi headlights! He's seen weirder. Probably."],
  porch: ["The porch light clicked! Motion sensor! I MOVE, that's my whole thing!", "Porch light! Freeze! No, don't freeze, that's worse!"],
  watcher: ['Mrs. Pruitt has BINOCULARS. Who has binoculars at 3 AM?!', "The lady in the window. She's writing something down. Is it me?"],
  dog: ['Yard dog! Good boy. Sleepy boy. Boy who has seen nothing.', "The dog's awake! Act like a squirrel. A big, round, glowing squirrel."],
  heli: ["That's a POLICE helicopter. Mom said if I get arrested I'm walking home.", 'Searchlight! Stay out of the circle! Everything bad is in the circle!'],
  camera: ["Rooftop camera! Smile! No! Don't smile! We don't have faces on record!", 'Rooftop CCTV! Blink! Wait, do cameras care if you blink?'],
  window: ["Someone's working late! Why is anyone working late? Oh. Right. Me.", 'Office light! Wait for it to flicker off!'],
  neon: ['Billboard! My steering is full of BURGERS.', 'The neon is in my brain again. Left is right. Right is lunch.'],
  wire: ['OW. Power line. Earth has strings everywhere.', 'Bonk! Who strings cables over a whole street?!'],
  tram: ['Tram wire! Ow! Why does a city need a ceiling?', 'Bonk. The tram people really should label these.'],
  bat: ['BATS! Bats bats bats! Sorry! Sorry, bats!', "A bat hit me. Or I hit a bat. Either way, it's my fault, apparently."],
  pigeon: ["Pigeons! They don't move! Why don't they MOVE?", "Pigeon strike! Mom said they're just rats with a pilot's licence."],
  crane: ["The crane! It's a giant metal arm and it HATES me.", 'Crane boom! Duck! Can saucers duck?'],
  sprinkler: ["It's a sprinkler. Just a sprinkler. I knew that.", 'The sprinkler is unbothered by me. I respect the sprinkler.'],
  cropcircle: ["Hey, I didn't make that one! That's the Tuesday crew's handwriting.", 'Crop circle! Vrell says that counts as one signature on a probe form.'],
  tripwire: ["Gary's tripwire. Rings a bell by his bed. He's slept through it every time.", 'Another Gary tripwire. It only catches Gary. Gary is the threat.'],
  checkpoint: ['One in the hold! Nobody saw a thing. Hopefully.', 'Specimen secured. Back to the sky, Zib. Act natural.'],
  dawn: ["The sky's going orange! That's the bad colour!", 'Sunrise in thirty seconds! The humans will be AWAKE. On PURPOSE.'],
  nearRing: ["Hover… hover… don't sneeze…", "That's the one. Hold still…"],
  locked: ['Locked on! Beam time. Gently.', 'Going in. Shoes off. Do I have shoes?'],
  respawn: ['Nobody saw that. Nobody saw anything.', 'Take two. Totally fine. Totally.', 'Okay. Again. From the last specimen. Like a professional.'],
  // L5 pier code: the lighthouse beam sees you, a gull flock bumps you
  lighthouse: ["Lighthouse! I'm not a boat! I'm a very small, very guilty cloud!", "The lighthouse beam! Hide behind something tall! Mom always said I'm not tall enough!"],
  gull: ['GULLS! They want my chips! I do not have chips!', 'A gull hit the saucer. The gull is fine. The gull is always fine.'],
  // L6 clinic code
  ambulance: ["The ambulance sees me! Do I look like an emergency? Don't answer that.", 'Headlights AND a beacon! That is two kinds of looking!'],
  scramble: ["The bay door's going up! They're scrambling an ambulance! For ME?", "Flashing arrows! That ambulance is coming OUT! Get out of the lane!"],
  // L7 cruise code
  // v4 L8
  hum: ['The rock just put me on hold. Out of the ring!'],
  photographer: ["The ship photographer! Mom said never end up on a souvenir mug!", 'Shutter! Inside the frame is bad! Outside the frame is where I should be!'],
  framed: ["He's lining up a shot! Move before the iris closes!", "Amber frame! Say cheese! No! Don't say cheese! LEAVE!"],
  steward: ['A steward with a torch! Act like a seagull. A big, round seagull.', 'Torch beam! Stewards check everything. Even the sky, apparently.'],
} satisfies Record<DeepZibEvent, Lines>;

/** Keyed by spot cause (`SpotCause`, src/flight/hazards.ts). */
const spotCaptions = {
  police: ['Officer Dobbs radios in "a large hubcap, airborne". Dispatch asks if he has eaten.', "The cruiser's dashcam got a clip. It will be shown at the station party. Twice."],
  patrol: ['Patrol car logs "unusual lights". The report will be filed under "Thursday".', 'An officer spills coffee on his own lap in shock. He will blame the Mayor.'],
  traffic: ['A taxi driver sees you, shrugs, and adds a 20% surcharge for the sighting.', 'A delivery van films you at a red light. Five stars. Would see again.'],
  porch: ['The porch light caught you. Then the doorbell camera caught the porch light.', 'Motion light, doorbell camera, neighbourhood app. 41 comments by breakfast.'],
  watcher: ['Mrs. Pruitt adds you to her logbook, between "suspicious cat" and "the Hendersons\' bins".', 'Mrs. Pruitt calls the council. The council knows her voice. The council hangs up. You are still seen.'],
  dog: ['The dog barks. A light goes on. A man in a dressing gown says "what IS that".', 'The yard dog has finally barked at something real. He is so proud.'],
  heli: ['"Unidentified aircraft, state your call sign." "Zib" was not the right answer.', "The helicopter's searchlight finds you. The pilot asks for a photo. Then for backup."],
  camera: ['Rooftop CCTV saves a clip. Security will watch it on Tuesday, at 4× speed.', "Camera footage sent to the cloud. You were briefly a cloud. It didn't take."],
  window: ['An accountant working late sees you. He tells nobody. He has nobody to tell.', 'A night-shift clerk sees you, waves, and goes back to the spreadsheet. Still counts.'],
  // L5 pier code
  lighthouse: ['Pete\'s lighthouse logs "one saucer, low, no lights, rude". The coastguard frames it.', 'The lighthouse beam sweeps over you. Somewhere, a trawler captain says "huh".'],
  // L6 clinic code
  ambulance: ['The paramedics log "one saucer, conscious, breathing". They give it a four-hour wait.', 'An ambulance crew photographs you for the staff newsletter. Caption: "Not our busiest night".'],
  // L7 cruise code
  // v4 L8
  hum: ["The monolith recorded your flyby in a very permanent format."],
  photographer: ['The ship photographer gets the shot. It will be on sale at the gift shop by breakfast, £14.99 framed.', 'Long exposure, perfect focus. The cruise line puts you on next year\'s brochure.'],
  steward: ['A steward logs "one unauthorised deck light". It is the third this week. Nobody can explain the other two.', 'The torch finds you. The steward asks to see your boarding card.'],
  // v4 L9 1955
  // v4 1122
  grailSentry: ["A French lookout has filed a formal insult."],
  cow: ["A cow has identified you at a line-up."],
  clop: ["The cavalry is on foot. They are still faster than Legal."],
  rabbit: ["The rabbit has taken the minutes. In teeth marks."],
  // v4 1953
  projector1953: ['The drive-in crowd spots you and claps for the "3-D".'],
  sneeze1953: ["A tripod sneezes straight on your hull. You are now on camera."],
  // v4 openings
  evacuees1953: ['A station wagon full of evacuees swerves, honks and reports one flying saucer, barely used.'],
  cruisers1955: ['A convertible full of teens slams on the brakes. By Monday the whole school "saw it first".'],
  // engine merge (F1): a neighbour’s car (the farm pickup, the laundry van)
  driver: ['The driver brakes, stares, and decides he needs a new job. Or new glasses.', 'A man at the wheel rings the late-night radio show about you. They put him on hold.'],
  spotter1953: ['Edna Pruitt of the volunteer sky watch logs “one saucer, cheap chrome”. Her daughter will keep the logbook going.'],
  // v4 2199
  poetry: ["The guard insists everyone stayed for the encore. Most of them were unconscious."],
  dozer: ["The driver marks the saucer as an obstruction. Artie’s house already has a file."],
  eraLight: ['The storm lamp pins you in mid-air. Three teens on Main Street blame a flying Buick.', 'Caught in the dance spotlight. Tomorrow morning the Gazette runs "HUBCAP OVER PROM".'],
  eraWatcher: ["A regular at Lyle's drops his malt and swears the pie case is haunted.", "Someone at Lyle's window sketches your saucer on a napkin. Surprisingly accurate."],
  eraPolice: ['A 1955 patrolman radios in "one shiny pie tin, heading north". Dispatch tells him to lay off the coffee.', 'Caught in chrome high beams. The sheriff puts out an APB on "a very rude weather balloon".'],
};

export const en = {
  meta: {
    /** Browser tab title. */
    docTitle: 'Night Shift — Abductions Dept.',
    /** Shown on the language toggle. */
    short: 'EN',
    name: 'English',
  },

  common: {
    back: '‹',
    retry: 'Retry',
    next: 'Next',
    workOrders: 'Work orders',
    backToFlight: 'Back to flight',
    quit: 'QUIT',
    restart: 'RESTART',
    tapToSkip: 'tap to skip',
    glorbs: 'Glorbs',
    dash: '—',
  },

  // the pause card (docs/REGRESSIONS.md U1)
  pause: {
    button: 'PAUSE',
    title: 'SHIFT PAUSED',
    confirm: 'ABANDON SHIFT?',
    clock: 'The clock is stopped. Vrell is not.',
    aboard: '{n} aboard so far. Retry or abandon the shift, and they go home.',
    nobody: 'Nobody aboard yet, so nobody to give back.',
    resume: 'Resume',
    keep: 'Keep going',
    restart: 'Restart room',
    retryShift: 'Retry shift',
    leave: 'Leave this room',
  },

  title: {
    clockIn: 'Clock in',
    logo: 'NIGHT SHIFT',
    logoSub: 'Abductions Dept.',
    bureau: 'GALACTIC CENSUS BUREAU',
    taglines: [
      'One thumb. No witnesses.',
      'Now hiring: interns with steady thumbs.',
      'Abducting responsibly since 1947.',
      'Your specimen is our priority.',
      'We never sleep. Well, they do.',
      'Quiet beam. Zero witnesses.',
      // v4 story
      'Grimsby night beat. Unpaid.',
      'Brass thermometers since 1953.',
      'Zero permits. Zero witnesses.',
    ],
    build: `v${RELEASE_LABEL} · night shift build`, // v0.2 release hygiene: from package.json
    language: 'Language',
    // v4 reset
    reset: {
      button: 'Reset progress',
      title: 'Start over from scratch?',
      // v4 council R8 (Neon): the helpers economy has Saucer Bay looks and helpers, not upgrades
      body: 'The Bureau will shred your whole file: every star, Glorb, Saucer Bay look, helper and trophy, and the Specimen Archive. Sound and language settings stay.',
      erase: 'Erase everything',
      keep: 'Keep my progress',
      done: 'File shredded. Welcome aboard, intern.',
      // v0.2 damaged save
      damagedKept: 'Your file got chewed. We kept what we could.',
      damagedLost: 'File chewed to bits. Here’s a fresh one.',
      damagedBody: 'Your file came back damaged and the Bureau patched what it could. Shredding it erases whatever survived. Sound and language settings stay.',
      // v0.2 damaged save: an unreadable file, nothing survived
      damagedLostBody: 'Your file came back unreadable, so the Bureau started a fresh one. Shredding clears the damaged file for good. Sound and language settings stay.',
      keepFresh: 'Keep the fresh file',
      // v0.2 damaged save: the erase could not be stored, so the old file is still there
      shredFailed: 'Shredder jammed. Your file is still here.',
    },
  },

  loading: {
    clockingIn: 'Clocking in…',
    calibrating: 'Calibrating tractor beam · {pct}%',
    tips: [
      'Tip: humans are 60% water and 40% complaints.',
      'Tip: a sleeping human weighs the same as an awake one, but complains less.',
      'Tip: dogs can smell fear. And saucers.',
      'Tip: headlights are just angry flashlights.',
      'Tip: if the human wakes up, act casual. Hum something.',
      'Tip: power lines are not decorative. Ask the last intern.',
      'Tip: cats are not specimens. Cats are management.',
      'Tip: dignity cannot be refunded.',
      'Tip: Glorbs are not edible. Please stop trying.',
      'Tip: "gently" is a beam setting, not a suggestion.',
      "Tip: probe requests need two signatures. A crop circle counts as one.",
      'Tip: if a human starts sculpting mashed potatoes, you hovered too low.',
      "Tip: screaming voids the saucer's third-party insurance.",
    ],
    // v4 story: progress-gated loading tips (unlocked by delivered milestones)
    tierTips: {
      // v4 L9 1955
      afterL8: [
        'Tip: if a stainless car hits 88 mph in a thunderstorm, step aside. Our hull insurance stops at 85.',
        'Tip: Temporal Dispatch runs on Form 88-MPH. File expenses before yesterday.',
      ],
      afterL2: [
        'Tip: every odd sock lost in Spin City since 1998 is in Bureau Warehouse 4.',
      ],
      afterL4: [
        'Tip: The Grimsby Gazette pays £20 for blurry saucer photos. Do not subsidise them.',
        'Tip: Mayor Whitlock has still not noticed his toupee is in orbit.',
      ],
      afterL5: [
        'Tip: Bubbles the dolphin has her own Bureau parking ring. Hers comes with a pool.',
        'Tip: Form 7-B is strictly medical. Stop giggling in the Endoscopy wing.',
        // v0.2 season review (Neon): the tips GDD-6 planned (S9, S10): Vrell's field past, Bubbles' tank before the 2199 outro
        'Tip: Vrell flew field shifts in 1953. He says the uniform was warmer then.',
      ],
      afterL7: [
        'Tip: OBELISK™ charges for dramatic music. Our beam is silent and costs nothing.',
        'Tip: Bubbles now audits Accounting from the porthole tank by Vrell’s desk. Knock twice.',
      ],
    },
  },

  // v4 progression
  routeAdvice: {
    farm_window: 'open lift',
    farm_chimney: 'tight flue, sleeping cat', // v0.2 teaching: the cat on the shelf (room.cat)
    laundry_skylight: 'one slow fan',
    laundry_loading: 'longer, moving cart',
    // v0.2 pills: pill advice, kept short in French so the pill fits and reads in time
    pete_gallery: 'turning lens',
    band_hatch: 'mic stand & balloons',
  },
  // v4 progression
  lessons: {
    farmVerge: 'Cross the road behind the pickup',
    wireGap: 'Fly between the two streetlights',
    porch: 'Stay outside the sensor. Watch the porch light.',
    coolOff: 'Move into shadow and let the fuse clear',
    traffic: 'Cross one lane at a time',
    lighthouse: 'Wait in shadow, then cross after the beam',
    ambulance: 'Leave the lane when the arrows turn amber',
    shutter: 'When the frame appears, slide out of it',
    hum: 'Wait outside the ring or slip into its quiet centre',
    settle: 'Let go to steady the sleeper before the gap',
    laser: 'Wait here. An active laser trips on contact.',
    refill: 'Dip Bubbles back in the water',
    roll: 'Watch the ship roll, then move with it',
    probe: 'Hold {joint} in the ring for {seconds} s',
    // v4 council: {joint} in the probe prompt, with its article
    probeJoint: { thermo: 'the head', hammer: 'the knee', feather: 'the foot' },
    // v0.2 teaching: first-encounter room prompts (src/abduct/room-lessons.ts)
    patrol: 'It does its rounds. Let it pass, then go.',
    fragile: 'Fragile! One crash wakes the whole house.',
    // zone tells: a draught's prompt is picked by the way its force pushes (src/abduct/zone-tells.ts `draftWay`)
    draftUp: 'Air pushes up along the arrows. Ride it.',
    draftDown: 'Arrows show air blowing down. Lift harder.',
    draftRight: 'Crosswind blows right. Pull against it.',
    // zone tells: the sound zones (a floor that creaks under a hurried drag, a speaker's ring)
    creak: 'It creaks if you rush. Take it slow.',
    speaker: 'Thumps inside the ring wake them. Stay out.',
    camera: 'Gary’s camera fills its own fuse. Dodge the cone.',
    pop: 'The cuckoo pops out on a timer. Go while it hides.',
    // v0.2 follow-up: first-encounter flight lesson for L10 (the rabbit)
    rabbit: 'That’s no ordinary rabbit! Don’t linger.',
  },
  // v4 progression
  fieldCheckControls: {
    short: 'Field Check',
    // v4 field check card (2026-11-29): the done card reads complete (one specimen, one check)
    checkpoint: 'Decoy delivered, still asleep',
  },
  workOrders: {
    // v4 progression
    nextDispatch: 'NEXT DISPATCH',
    title: 'WORK ORDERS',
    subtitle: "Tonight's specimens · tap to open",
    rank: 'RANK',
    upgrades: 'Upgrades',
    stars: '★ {n}/{max}',
    nextRank: 'Next rank at ★{n}',
    deliverFirst: 'Deliver {name} first.',
    lastSpecimen: 'the last specimen',
    orderNo: 'WORK ORDER #{num}',
    training: 'TRAINING',
    learner: 'L',
    deepShift: 'DEEP SHIFT ×{n}',
    locked: 'LOCKED',
    par: 'Par {time}',
    best: 'Best {time}',
    notAttempted: 'Not yet attempted',
    deliverToUnlock: 'Deliver {name} to unlock',
    missionConcept: 'MISSION CONCEPT · NOT PLAYABLE',
    /** The whole shift's length, in minutes. */
    nightLength: '{n} min of night',
  },

  memo: {
    // v4 progression
    recommended: 'Start with {route} · {tip}',
    incoming: 'INCOMING MEMO',
    to: 'TO: Intern Zib',
    // v4 L9 1955
    toAgentSenior: 'TO: Agent Zib',
    toAgent: 'TO: Agent Zib (junior)',
    from: 'FROM: Supervisor Vrell',
    re: 'RE: {re}',
    goals: 'PERFORMANCE GOALS',
    deepGoals: ['{star} — before sunrise ({time})', '{star} — never spotted, no failed jobs', '{star} — finish before {time}'],
    tutorialGoals: ['{star} — specimen through the hatch', '{star} — never wakes up', '{star} — finish in {time} or less'],
    // v4 town pickup star
    pickupGoal: '{star} — bonus, grab it on the way',
    signoff: '— Vrell. Sent from my clipboard.',
    startShift: 'Start shift',
  },

  /** Work order text per level id. */
  // v4 Birch Lane
  birch: {
    goAround: "Go around the gate light",
    crossWatcher: "Cross when she looks away",
    crossLaser: "Wait for the line to go dark",
    mabelMumble: "I knead five more minutes…",
    noraMumble: "I’m asleep for security reasons…",
    lenMumble: "There’s the tick… oh. It’s my watch…",
    crumb: "Crumb",
    alarm: "ALARM CODE",
    open: "OPEN",
    bakeryCover: "The first loaf clocked in. Mabel is still listed as out on delivery.",
    neighboursCover: "The Hendersons’ fern is still in perfect health.",
    deliverGoal: "{star} — bring Mabel aboard",
    neighboursGoal: "{star} — bring Nora and Len aboard before dawn ({time})",
    owlGoal: "{star} — finish in {time} or less",
    timeAgainstPar: "{used} elapsed · par {par}",
    post1122: "Wet. Cows. Wish you were here.",
    post1953: "Drive-in. The main feature needed a tissue.",
    post2199: "The future. Nearly a road. Saved by paperwork. Typical.",
    collectBakery: "Collect Mabel",
    collectNeighbours: "Collect both specimens",
    pruittTip: "Tip: if Mrs. Pruitt waves at you, she is not being friendly. She is calibrating.",
  },
  levels: {
    // v4 Birch Lane
    birch_bakery: {
      title: "Baker Mabel’s First Batch",
      location: "Birch Lane Bakery",
      blurb: "The dough’s up. Mabel isn’t.",
      human: "Baker Mabel",
      collect: "Mabel",
      body: "Zib, your first live call is at the bakery on Birch Lane. Collect Mabel. There’s a cherry pie cooling on the back windowsill. If it comes aboard, I’ll handle quality control.",
      joke: "Her cat Crumb sleeps on the bakery keys. Lift Mabel gently. One bump and he’ll be opening the shop.",
      signoff: "— Vrell. Leave the till.",
      re: "Work Order #{num} · Baker Mabel’s First Batch",
    },
    birch_neighbours: {
      title: "While the Hendersons Are Away",
      location: "Birch Lane, Maple Court turn",
      blurb: "Two sleepers. One neighbour who isn’t.",
      human: "Nora Finch & Len Briggs",
      collect: "Nora & Len",
      body: "Bring in Nora from the Hendersons’ garage and Len from next door before dawn. Mrs. Pruitt watches from across the lane. The garden gnome is by Len’s east drive.",
      joke: "Gary from Neighbourhood Watch fitted the Hendersons’ alarm. He taped the code behind the laser. So far he’s caught himself four times.",
      signoff: "— Vrell. Don’t water the fern. It’s plastic.",
      re: "Work Order #{num} · While the Hendersons Are Away",
    },
    // v4 L9 1955
    // v4 1122
    level10: {
      title: "Ni!",
      location: "Grimsby Keep · 1122",
      blurb: "Three witnesses. The cows are hostile.",
      human: "Rodney, the Knight & Tom",
      collect: "Three witnesses",
      re: "Work Order #{num} · Ni!",
      body: "Agent Zib, bring in three witnesses before dawn so Legal can void their signatures. They signed in their sleep. Krix is back with OBELISK™. Our rivals want the Holy Grail to charge by the month for eternal life. The exit only takes still passengers. Let go and wait for the bar to fill. Half-wake Sir Rodney and he runs away. The knights by the west hedge demand a shrubbery.",
      joke: "The French are throwing cows. If the road moos, move.",
      signoff: "— Vrell. No jousting on Bureau time.",
    },
    // v4 1953
    level11: {
      title: "The War of the Colds",
      location: "Route 9 Drive-In · 1953",
      blurb: "Please remain seated for the evacuation.",
      human: "Clive, Sylvie & Matt",
      collect: "Clive, Sylvie & Matt",
      re: "Work Order #{num} · The War of the Colds",
      body: "Agent Zib, I was a rookie pilot in 1953. We went to the drive-in to count people. Only three saw that our machines were real. Bring them in before dawn. A tripod leg props up the coop in the west farmyard. Three tripods have colds. Each glows amber, then sneezes. Cross after a sneeze.", // v0.2 follow-up: teaches the sneezing tripod; v4 council R8 (Neon): three sick tripods on the map
      joke: "I’ll tell you how we handled sick leave when you get back.",
      signoff: "— Vrell. Keep your windows up.",
    },
    // v4 2199
    level12: {
      title: "Your Town Is in the Way",
      location: "Grimsby · 2199",
      blurb: "Artie’s house was in the way. Then they zoomed out.",
      human: "Artie, Penny & Moe",
      collect: "Artie, Penny & Moe",
      re: "Work Order #{num} · Grimsby, 2199",
      body: "Agent Zib, the dial went dark. Then Bubbles found a notice. OBELISK™ plans to bulldoze Grimsby for a bypass in 2199. Krix sold the town as vacant. Bring in Artie, Penny and Moe before the fleet starts digging. Your towel is on the west harbour rack.",
      joke: "No local permit, no hearing, and the notice was filed in a cellar in Alpha Centauri. I am taking this personally.",
      signoff: "— Vrell. On Form 12-C, tick WHOLE TOWN.",
    },
    level9: {
      title: "The 10:04 Time Car",
      location: "Crest Valley · Nov 12, 1955",
      blurb: "Three passengers by 10:10. One bonus car.",
      human: "Doc, Buff & Marvin",
      collect: "Doc, Buff & Marvin",
      re: "Work Order #{num} — Crest Valley, Nov 12, 1955",
      body: "Temporal Dispatch picked up 1.21 gigawatts in Crest Valley. In 1955 the Grimsby Gazette covered this neighbouring valley too. Who built a time machine without Form 88-MPH? Get all three aboard before the storm passes at 10:10. Doc’s on the clock tower, Buff’s at Lyle’s Coffee Shop and Marvin Cherry’s backstage at the school dance.",
      joke: "For a bonus, impound the gull-wing time car before lightning strikes at 10:04. Wait at the west turnout, then fly right above it and match its speed.",
      signoff: "— Vrell. We should have unplugged the dial.", // v0.2 season review (Neon): nobody touched it; it lit up on its own
    },
    level1: {
      title: 'Farmer Doyle Sleeps Like a Log',
      location: 'Doyle Farm · Route 9',
      blurb: 'Big man. Bigger snore. Watch the dog.',
      human: 'Farmer Doyle',
      collect: 'Farmer Doyle',
      re: 'Work Order #{num} — Farmer Doyle (Probation)',
      body: "Welcome to the night shift, Zib. Your first specimen is Farmer Doyle, 58: sleeps like a log, snores like a chainsaw. Dodge the pickup's headlights and the yard dog. Pass probation and we might even issue you a lanyard.",
      joke: "Reminder: specimens must arrive undamaged, unbruised and ideally unaware. Last quarter's intern returned a man still clutching his toaster. We do not speak his name.",
      signoff: '— Vrell. Sent from my clipboard.', // v4 story
    },
    level2: {
      title: 'Laundromat Larry, Night Attendant',
      location: 'Spin City Laundromat · Main St',
      blurb: 'Asleep in a rolling chair. Boxers in the dryer.',
      human: 'Larry',
      collect: 'Laundromat Larry',
      re: 'Work Order #{num} — Laundromat Larry',
      body: "Collect Larry, the night attendant at Spin City Laundromat. Avoid the van and the diner’s neon sign. Power lines are solid. Fly through the gap. Doyle’s missing-slipper flyer is pinned up at Spin City.",
      joke: "Six years asleep on duty. A Bureau role model. If anything comes out of the dryer with him, use tongs.",
      signoff: '— Vrell. Still watching.', // v4 story
    },
    level3: {
      title: 'Cul-de-Sac Sweep',
      location: 'Maple Court · suburbia',
      blurb: 'Three specimens. One cruiser. One Mrs. Pruitt.',
      human: 'Dave, Barb & Gary',
      collect: 'Dave, Barb & Gary',
      re: 'Work Order #{num} — Maple Court (bulk order)',
      body: "Bring in Dentist Dave, Coach Barb and Gary from Neighbourhood Watch before dawn. Avoid the cruiser and Mrs. Pruitt’s binoculars. Wait for the rooftop cameras’ beams to sweep past. Skirt the solid flocks of bats. They’ll knock you off course.", // v0.2 follow-up: teaches the cameras and bat flocks
      joke: "Gary’s new lasers have caught him eleven times. A volunteer astronomer is on Birch Lane with a SETI dish, if you fancy a detour.",
      signoff: '— Vrell. Co-signed under mild protest.', // v4 story
    },
    level4: {
      title: 'Downtown Graveyard Shift',
      location: 'Grimsby city centre',
      blurb: 'A museum, a nightclub and City Hall. A helicopter.',
      human: 'Nigel, Kev & the Mayor',
      collect: 'Nigel, Kev & the Mayor',
      re: 'Work Order #{num} — Grimsby Centre (containment)',
      body: "Bring in Night Guard Nigel, DJ Kev and Mayor Whitlock for a civic audit. Gary’s CCTV complaint and Mrs. Pruitt's photo got Head Office’s attention. Avoid the police chopper, traffic and neon. Stay clear of the crane’s swinging boom. Office windows flicker before they light the street.", // v0.2 follow-up: teaches the crane and the office windows
      joke: "The Mayor is an elected official, so file Form 9-V. Check Nigel’s ledger. Someone shipped the black rock out of the museum without a permit.",
      signoff: '— Vrell. My eye is twitching.', // v4 story
    },
    level5: {
      title: 'Pier Pressure',
      location: 'Barnacle Bay · seaside',
      blurb: 'A dolphin, a lighthouse and a fish accountant.',
      human: 'Bubbles, Pete & Sal',
      collect: 'Bubbles, Pete & Sal',
      re: 'Work Order #{num} — Barnacle Bay (species revision)',
      body: "The Mayor’s office flagged an unaccounted crate at Barnacle Bay. Head Office now doubts humans are even the second-smartest species here. Collect Bubbles the dolphin, Harbourmaster Pete and Sal. Dodge the lighthouse beam in the shadows of boats and buildings. Keep Bubbles damp.",
      joke: 'We tried whales once; the paperwork ran four volumes. If Bubbles offers legal advice, ignore her—you are not authorised to lose an argument to a mammal who outranks you.',
      signoff: '— Vrell. Smells like fish in here.', // v4 story
    },
    level6: {
      title: 'Probe Compliance',
      location: "St. Mildred's General · Endoscopy Wing",
      blurb: 'Form 7-B. Two readings each. Nobody wakes up.',
      human: 'Hank, Dr. Osei & Mr. Pemberton',
      collect: 'Hank, Dr. Osei & Mr. Pemberton',
      re: 'Work Order #{num} — Mandatory Form 7-B Audit',
      body: "Pete’s lighthouse log reached Head Office. No probes recorded all quarter! Here, humans queue up to be probed and leave four-star reviews. Collect Hank, Dr. Osei and Mr. Pemberton. Get both readings on Form 7-B to open each exit.",
      joke: "We’ve used a brass thermometer and a clipboard since 1953. Their other theories are frankly insulting. There’s a spare defibrillator marked IT’S ALIVE! by the drop-off lane.",
      signoff: '— Vrell. Co-signed in triplicate (send help).', // v4 story
    },
    // v4 L8
    level8: {
      title: "Prior Contact",
      location: "Patent Valley · before dawn",
      blurb: "Four field witnesses and one patent clerk before dawn.",
      human: "Flint, Reed & Echo",
      collect: "Four field witnesses and Echo",
      re: "Work Order #{num} — Prior Art (Deadline)",
      body: "Temporal Dispatch found our old toaster intern, Krix, three million years back. His new firm, OBELISK™, sent a slab to teach apes to patent our beam. Hover over two apes from Flint's troop and two from Reed's, then lift Echo from the archive before she files at dawn. A slab's centre is quiet.",
      joke: "I broke into Temporal Dispatch for this, Zib. If a bone flies in Echo's cave, duck—Legal says catching it counts as signing their licence.",
      signoff: "— Vrell. Don't tell Head Office. Good luck, kid.", // v4 story
    },
    level7: {
      title: 'A Whole Cruise Ship',
      location: 'The SS Buffet Royale · at sea',
      blurb: 'The captain, the chef and Greg. The ship rolls.',
      human: 'Captain Sterling, Chef Marco & Greg',
      collect: 'Captain Sterling, Chef Marco & Greg',
      re: 'Work Order #{num} — SS Buffet Royale (off-books)',
      body: "A clinic patient sailed from Pete’s harbour on the very ship carrying Grimsby’s missing black stone. Collect Captain Sterling, Chef Marco and all-inclusive Greg. Dodge the deck photographer and brace for the swell. Stewards patrol with torches, hunting towels on sunloungers.", // v0.2 follow-up: teaches the deck stewards
      joke: "Budget approved by nobody; we're billing this as maritime research. Mrs. Pruitt's sister Doris is on deck with the same binder. Do not beam up the shrimp tower.",
      signoff: '— Vrell. Burn this memo after reading.', // v4 story
    },
  },

  missionConcepts: [
    { title: 'The Gym Bro', blurb: 'Bench-presses 140 kg. Mostly protein shake by weight.' },
    { title: "Grandma's Bingo Night", blurb: 'Forty grandmas. One of them is armed with a dabber.' },
    { title: 'Area 51 Gift Shop', blurb: 'They sell plush Vrells. Vrell did not sign a likeness release.' },
  ],

  /** Entry labels on the flight map ("Window — easy"). */
  routes,

  /** In RANKS order. */
  ranks: [
    { title: 'Intern', flavour: 'Unpaid. No parking ring.' },
    { title: 'Probationary Abductor', flavour: 'Promising, if bonky. No toasters.' },
    { title: 'Abductor', flavour: 'Lanyard privileges unlocked.' },
    { title: 'Senior Abductor', flavour: 'Parking ring: queued behind Bubbles.' }, // v0.2 follow-up: fits the rank card unsqueezed
    { title: 'Abduction Lead', flavour: 'Signs everyone’s forms. Reads none.' }, // v0.2 follow-up: fits the rank card unsqueezed
    { title: 'Head of Internal Affairs', flavour: 'Trusted with the brass thermometer.' }, // v0.2 follow-up: fits the rank card unsqueezed
    // v0.2 copy: the ladder runs to 55 stars; ranks from 36 stars need L8, so they may mention pay
    { title: 'Fleet Admiral of Naps', flavour: 'Own beanbag. Vrell sits on a crate.' }, // v0.2 follow-up: fits the rank card unsqueezed
    { title: 'Chief Paradox Officer', flavour: 'Salaried. Payday is yesterday.' }, // v0.2 follow-up: fits the rank card unsqueezed
    { title: 'Employee of the Millennium', flavour: 'Framed forever. Plaque: "Zibb".' }, // v0.2 follow-up: fits the rank card unsqueezed
  ],

  // v4 L9 1955
  // v4 1122
  grail: {
    settle: "Let go in the time window",
    steady: "Steady… the time window is locking on",
    wobble: "Too wobbly. Let the swing die down",
    archive: "1122 ARCHIVE",
    board: "TOO HIGH",
    ni: "Ni!",
    taunts: ["I fart in your general airspace, you flying saucepan!", "A census? We’ve already got one!", "Your mother was a hamster!", "Is that a species correction? I’ll need a form."],
    rabbit: ["Aw, a bunny!", "Run away! Run away!"],
    ghost: "Bridge reopens. Black Knight’s post ‘temporarily unarmed’.",
    greenery: "Knights fall quiet at last. Neighbours suspect a shrubbery.",
    retreat: "Bravely… back the way we came!",
    knight: ["‘Tis but a dent.", "Merely a flesh wound.", "Fine. We’ll call it a draw."],
  },
  // v4 1953
  invasion1953: {
    archive: "1953 ARCHIVE",
    firstCover: "Census never filed: on paper, Grimsby is still vacant. The fever log became Form 7-B.", // v0.2 1953 story (user pick E, Fable): the census nobody filed sets up 2199's 'sold as vacant'
    legCover: "Coop loses a leg overnight. Farmer blames a very tall fox.",
    bless: "Bless you!",
    inhale: "Ah… ah…",
    sneeze: "CHOO!",
    mumbles: ["It blinked first… I win…", "It’s only a meteor… meteors don’t unscrew…", "If the screen comes down… that’s the interval…", "Row by row… you first, sir, you’re on fire…", "We come in peace… mind the step…", "That was the shortbread…", "Those were for the Martians…", "AAAAH! …Oh, it’s you."] as readonly [string, string, string, string, string, string, string, string],
  },
  // v4 2199
  dispatch2199: {
    // v0.2 presentation
    banner: "Collect all three before demolition",
    parking: "Parking ring: Zib. Pool included.",
    sign: "DON’T PANIC",
    deadline: "DEMOLITION",
    duration: "Demolition in {time}",
    deliverGoal: "{star} — all 3 before demolition ({time})",
    owlGoal: "{star} — {time} left before demolition",
    lost: "The demolition went ahead. We’ve been invited to comment on the rubble.",
    cover: "TOWN FOUND IN AREA MARKED VACANT",
    ghost: "POETRY GUARDS PRAISE AUDIENCE FOR SITTING VERY STILL.",
    gazette: "WITNESSES SAW SAUCER. WITNESSES WOULD NOW LIKE A LIFT.",
    verses: ["Ode, verse 1 of 300:\nO squat and crumbly house of brown,\nI’ll pave you flat. And all the town.", "O bypass, gleaming slab of tar.\nI paved my heart. There’s room for a car.", "Roses are red, your roof is slate.\nKindly vacate by half past eight."],
    sulks: ["Ow.", "That’s all right. I’m used to it.", "Don’t pretend you care."],
    void: "ORDER VOID",
    bill: "DEMOLITION CHARGES · BILL TO KRIX",
    received: "RECEIVED",
    note: "Audit closed. Sardines were stale. Back to the sea, Zib.",
    transfer: "Nobody coached me. I’m just that good.",
    vested: "PENSION VESTED",
    later: "LATER",
    pool: "It has a POOL.",
    tray: "HOME ADDRESS: THIS DESK",
    practice: "Practice flight",
    skip: "Skip",
    permit: "PARKING TRANSFER",
    towel: "Towel",
    artie: ["Tea first. Then the end of the world.", "I’m decent. It’s a dressing gown."],
    penny: ["Ch. 1: Leave Grimsby. Ch. 2: See ch. 1…", "Local delicacy… bring your own…"],
    moe: ["Life. Don’t talk to me about life.", "Brain the size of a planet. They want me to nap."],
  },
  crestValley: {
    left: "PM",
    banner: "Collect all three by 10:10",
    order: "WORK ORDER #{num} · CREST VALLEY, 1955",
    duration: "Storm passes in {time}",
    deliverGoal: '{star} — by 10:10',
    owlGoal: '{star} — {time} to spare',
    carGoal: '{star} — bonus, before 10:04',
    deadline: "THE STORM IS PASSING",
    ranOut: "Pass expired at 10:10",
    stamp: "PASS EXPIRED",
    launch: "Launch in {n} s",
    strike: "Strike in {n} s",
    strikeTime: '10:04',
    match: "Match speed",
    dance: "Enchantment Beneath the Waves",
    marquee: 'DOUBLE FEATURE',
    flyerHeadline: ['SAVE THE', 'CLOCK TOWER!'],
    trophyUnfiled: "{hint} Take the west turnout and match the car’s speed until it beams up.",
    archive: "1955 ARCHIVE",
    sleepers: {
      doc: { caption: "Doc woke up shouting about gigawatts and drew a diagram on your hull.", mumbles: ["One point two one… snoozewatts…", "Where we're napping, no pillows…", "Great… somebody check the clock…"] },
      buff: { caption: "Buff woke up swinging. Luckily he mostly hit the jukebox.", mumbles: ["Knock, knock… anybody dreaming?", "Make like a pillow and… fold…", "Ugh… not the manure truck again…"] },
      marvin: { caption: "Marvin woke up, grabbed a guitar and invented three decades of noise complaints.", mumbles: ["Chuck? Listen to this… snore…", "They're not ready for this nap yet…", "Play it in B-flat, boys… zzz…"] },
    },
  },

  // v4 L8 time trial
  timeTrial: {
    // v4 council
    left: "LEFT",
    banner: "Two from each troop + Echo",
    hover: "Hover for a second to beam up an ape",
    ghost: "{star} — never spotted",
    count: "{n}/5 apes",
    stars: ["Quota met", "Ghost", "Night owl"],
    ranOut: "Time's up",
    badge: "TIME TRIAL ×5",
    // L8 keeps Echo's in-story dawn; its screens count down like its HUD (src/ui/deadline.ts)
    duration: "Time limit: {time}",
    timeLeft: "{time} left",
    warning: "TIME'S ALMOST UP!",
    owlGoal: "{star} — {time} left on the clock",
    deliverGoal: "{star} — all 5 before dawn ({time})",
    expired: [
      "Dawn. Echo filed the patent. OBELISK™ now owns the beam for the next three million years.",
      "Sunrise, and the paperwork won. The apes are already invoicing us for the bone.",
    ],
  },

  // engine merge (G2): named by star, not by engine (src/ui/star-labels.ts picks them from the level's data)
  starLabels: {
    delivered: 'Delivered',
    deliveredAll: 'Delivered all 3',
    asleep: 'Still asleep',
    ghost: 'Ghost',
    nightOwl: 'Night owl',
  },

  shop: {
    title: 'BEAM SHOP',
    subtitle: 'Supplies for the discerning abductor',
    whereRoom: 'IN THE ROOM',
    whereBoth: 'FLIGHT + ROOM',
    whereFlight: 'IN FLIGHT',
    buy: 'Buy · {price}',
    need: 'Need {price}',
    installed: 'INSTALLED',
    salesFinal: 'All sales final. Refunds are a human concept.',
    snoozeIcon: 'Zz',
    hushIcon: 'shh',
    upgrades,
  },

  deepChoice: {
    titles: { woke: 'SPECIMEN AWAKE', sleeper: 'SOMEONE WOKE UP', alarm: 'ALARM!', aborted: 'CHANGE OF PLAN' },
    failed: 'FAILED',
    building: '{name} · {route}',
    retry: 'Retry ({name})',
    abandon: 'Abandon shift',
    sunriseAt: '{now} · sunrise {end}',
    // v4 L9 1955
    stormIn: 'Storm passes in {time}',
  },

  report: {
    title: 'SPECIMEN REPORT',
    subtitle: 'Form 27-B/6 · Subject: {name} · Via: {route}',
    subtitleDeep: 'Form 27-B/6 (bulk) · {location}',
    totalTime: 'Total time',
    totalTimeValue: '{total}  (fly {fly} · beam {beam})',
    bonked: 'Times bonked',
    dignity: 'Dignity remaining',
    snores: 'Snores recorded',
    items: 'Items stolen from Earth',
    spotted: 'Times spotted',
    shiftTime: 'Shift time',
    ranOut: 'Sunrise at {h}:00 AM',
    usedSpare: '{used} used · {left} to spare',
    /** Under a time-of-day clock: how long it took and what the clock read at the end. */
    usedClock: '{used} · done at {clock}',
    delivered: 'Specimens delivered',
    deliveredValue: '{n}/{total}',
    deliveredNames: '{n}/{total}  ({names})',
    failedAbductions: 'Failed abductions',
    avgDignity: 'Avg. dignity remaining',
    percent: '{n}%',
    stampDelivered: 'DELIVERED',
    stampSunrise: 'SUNRISE',
    stampRejected: 'REJECTED',
    newStar: 'NEW!',
    plusGlorbs: '+{n} Glorbs',
    promoted: 'PROMOTED: {rank}!',
    unlocked: 'New work order unlocked!',
    /** Joins name lists: "Dave, Barb". */
    listSep: ', ',
  },

  /** v3 report additions (docs/GDD-3-new-shifts.md): ID photo, cover story, tabloid. Report code. */
  reportExtras: {
    approved: 'APPROVED',
    masthead: 'THE GRIMSBY GAZETTE',
    readings: 'Form 7-B readings',
    /** Vrell's cover story. {cause} from `causes`, {item} one souvenir, {n} sightings. */
    cover: {
      // v4 L9 1955
      storm: ['Filed as: {cause}. Temporal Dispatch closed the file at 10:10.', 'Filed as: {cause}. Storm passed; pass expired on schedule.'],
      item: ['Filed as: {cause}. Evidence: one {item}.', 'Filed as: {cause}. Also missing: one {item}. Unrelated.', 'Filed as: {cause}. Only clue: one {item}.'],
      spotted: ['Filed as: {cause}. {n} witnesses, all reclassified as dreaming.', 'Filed as: {cause}. {n} sightings, mostly by people in dressing gowns.'],
      clean: ['Filed as: {cause}. Nobody saw a thing. Nobody ever does.', 'Filed as: {cause}. Case closed before it opened.'],
      sunrise: ['Filed as: {cause}, at dawn. Head Office is not buying it.', 'Filed as: {cause}. The sunrise made it hard to argue.'],
    },
    causes: {
      // v4 Birch Lane
      birch_bakery: ["a cloud of flour"],
      birch_neighbours: ["a blue bin lid"],
      // v4 L9 1955
      // v4 1953
      level11: ["a projector malfunction"],
      // v0.2 copy
      level10: ['an unladen swallow', 'two coconut halves in the fog', 'a cow on a very high trajectory'],
      level12: ['a planning notice nobody was meant to read', 'a bulldozer on a moonlit test drive', 'a hitchhiker with a very bright thumb'],
      level9: ["ball lightning off the courthouse", "a prototype tailfin reflection", "too many chocolate malts"],
      level1: ['swamp gas', 'a very tall barn owl', 'a combine harvester with ambitions'],
      level2: ['a washing machine on spin', 'reflections off the diner sign', 'static from a lost sock'],
      level3: ['a weather balloon', "Gary's neighbourhood watch drone", 'Venus, again'],
      level4: ['a drone show nobody booked', "the Mayor's new streetlight scheme", 'a lost blimp'],
      level5: ['a glowing jellyfish', 'the lighthouse having a funny turn', 'unusually assertive sea mist'],
      level6: ['an air ambulance', 'a routine fire drill', 'the vending machine'],
      // v4 L8
      level8: ['an overly dramatic drumroll', 'a very shiny black boulder'],
      level7: ['a fireworks display', "the captain's karaoke spotlight", 'a very large seagull'],
      generic: ['swamp gas', 'a weather balloon', 'Venus'],
    } as Record<string, Lines>,
    /** Stamped on the report when the saucer was spotted twice or more. All caps, PG. */
    headlines: {
      // v4 Birch Lane
      birch_bakery: ["BAKER’S BUNS SEEN RISING INTO NIGHT SKY"],
      birch_neighbours: ["MRS. PRUITT REPORTS SAUCER FOR 37TH TIME. FIRST TIME SHE’S RIGHT."],
      // v4 L9 1955
      // v4 1122
      level10: ["COW CLEARS CASTLE WALL. LANDING SCORES A FOUR.", "COWS STILL DENY ALL KNOWLEDGE"],
      // v4 1953
      level11: ["SAUCER SEEN OVER DRIVE-IN. AUDIENCE DEMANDS SEQUEL."],
      // v0.2 copy: delivered and spotted (the demolition report keeps dispatch2199.gazette)
      level12: ['SAUCER BEATS BULLDOZERS TO TOWN, RESIDENTS STILL IN PYJAMAS', 'POETRY GUARDS FILE COMPLAINT: "AUDIENCE LEFT DURING VERSE TWO"'],
      level9: [
        'LIGHTNING STOPS COURTHOUSE CLOCK AT 10:04 — FLYING HUBCAP BLAMED',
        'CHROME HUBCAP OVER MAIN ST — LOCAL BULLY STILL OUT COLD IN BOOTH',
        "PROM BANDLEADER VANISHES MID-RIFF — SOUND CALLED 'OUT OF THIS WORLD'",
      ],
      level1: ['FARMER FLOATS OUT OF PYJAMAS, DOG "SAW NOTHING"', 'COWS DENY ALL KNOWLEDGE OF SAUCER'],
      level2: ['LAUNDROMAT MAN VANISHES MID-SPIN, COFFEE STILL WARM', 'SOCK SHORTAGE: ALIENS BLAMED AT LAST'],
      level3: ['BLURRY HUBCAP MOVES FROM FARM TO SUBURBS — GARY DEMANDS LASER BUDGET', 'CUL-DE-SAC "TOO QUIET", SAYS WOMAN WITH BINOCULARS', 'GARY WAS RIGHT, SAYS GARY'],
      level4: ['PRUITT PHOTO HITS CITY HALL AS MAYOR VANISHES MID-NAP', 'MAYOR BEAMED UP, CITY HALL RUNS AS NORMAL', 'HELICOPTER CHASES "HUBCAP WITH HEADLIGHTS" FOR TWO HOURS'],
      level5: ['FLYING HUBCAP STEALS DOLPHIN, LEAVES POLITE NOTE', 'HUBCAP SPOTTED AT PIER — AQUARIUM DOLPHIN LEAVES NOTE, QUITS', 'LIGHTHOUSE KEEPER: "IT WASN\'T A BOAT"'],
      level6: ['LOCAL MAN PROBED WITH GOOSE FEATHER, RATES EXPERIENCE 4/5', "ST. MILDRED'S PATIENTS PROBED BY FEATHER, RATE WAIT TIME 'FASTER'", 'HOSPITAL WAITING TIMES DROP AS PATIENTS VANISH'],
      // v4 L8
      level8: ['PREHISTORIC APE CLAIMS THE SKY. CLERK ASKS FOR PROOF OF ADDRESS.', 'PREHISTORIC APE INVENTS STICK — DEMANDS ROYALTY FROM SKY', 'SLAB INVOKES RIGHT TO REMAIN SILENT, HUMS ANYWAY'],
      level7: ["CRUISE GUESTS SNAP UFO — MRS. PRUITT'S SISTER CLAIMS £14.99 BOUNTY", 'CRUISE GUESTS REPORT UFO, ALSO FREE SHRIMP', 'CAPTAIN MISSING, SHIP SAILS ON, NOBODY NOTICES'],
      generic: ['SAUCER SEEN AGAIN, COUNCIL "LOOKING INTO IT"', 'ALIENS SPOTTED: "THEY WAVED"', 'LOCAL SKY HAS "A THING IN IT", EXPERTS CONFIRM'],
    } as Record<string, Lines>,
  },

  hud: {
    time: 'TIME',
    seen: 'SEEN!',
    cooling: 'COOLING…',
    suspicion: 'SUSPICION',
    seconds: 's',
    fuse: '{s} s fuse',
    sunrise: 'SUNRISE!',
    /** A time of day on the shift's clock. */
    clockTime: '{h}:{m} AM',
    shift: 'SHIFT',
    sunComing: "SUN'S COMING UP!",
  },

  flight: {
    woof: 'WOOF!',
    woofQ: 'woof?',
    // v4 critters: a town cat that notices the saucer (decor, F20); one line per cat
    catMrrp: ['mrrp?', 'mrow?', 'prrt?'],
    specimen: 'specimen',
    orderNo: 'WORK ORDER #{num}',
    collect: 'Collect: {name}',
    tutDrag: 'Drag anywhere to fly',
    tutRelease: 'Let go to hover',
    tutHold: 'Hover in a ring for 1 s to lock on',
    spotted: 'SPOTTED!',
    timesSpotted: 'Times spotted tonight: {n}',
    tapRetry: 'Tap to try again',
    collected: 'COLLECTED',
    checkpoint: 'CHECKPOINT',
    collectAll: 'Collect all three before dawn',
    seenRule: 'Seen for {s} s = spotted',
    banner: 'WORK ORDER #{num} · SUNRISE AT {h}:00',
    secured: 'SPECIMEN SECURED',
    backToCheckpoint: 'Tap to go back to the last checkpoint',
    countOf: '{n}/{total}',
    /** "Window — easy" on the map. */
    entrySep: ' — ',
    spinCity: 'SPIN CITY',
    /** A delivered specimen is missed, eventually (by short name). */
    missed: {
      // v4 Birch Lane — reactions at the building after a delivery
      Nora: ["Nora? Her keys are here.", "Her list ends at ‘lock up’."],
      Len: ["Len? I need my drill back.", "His shed’s open! Get the tools back!"],
      // v4 L9 1955
      Doc: ["Doc? The cable’s dangling!", "Who’s plugging in the lightning?"],
      Buff: ["Who knocked Buff out AGAIN?", "Empty booth. Check the manure truck."],
      Marvin: ["Marvin? Who’s taking the solo?", "The trunk’s empty. Did the band leave him?"],
      Dave: ['Dave? DAVE?', 'He sleepwalks. It is fine.', 'Did the Hendersons take Dave?'],
      Barb: ['Coach? ...Coach?', 'Biscuit, where’s Barb?'],
      Gary: ['HQ, come in. HQ?', 'Watch log: Gary has left the chair.'],
      Nigel: ['Nigel? The desk is empty.', 'The dinosaurs are unsupervised.'],
      Kev: ['No DJ. No refunds.', 'Who is playing this silence?'],
      Mayor: ['Mr. Mayor? Sir?', 'His tea is still warm.'],
      // L5 pier code
      Bubbles: ['Bubbles? Who left a damp note?', 'The sea lion is running the show now.'],
      Pete: ['Pete? Who is minding the lamp?', 'The kettle is on, where is Pete?'],
      Sal: ['Sal? The ledger says one missing.', 'Kipper, where’s Sal?'],
      // L6 clinic code
      Hank: ["Now serving… 347? Anyone?", "Hank? You can eat now!"],
      Osei: ['Paging Dr. Osei. Still paging.', 'Her pager is buzzing by itself.'],
      Pemberton: ['Bay 3 is empty. He left four stars.', 'Mr. Pemberton? Did he float out?'],
      // L7 cruise code
      // v4 L8
      Flint: ["Flint? Who’ll show us the bone trick?", "His bone’s still spinning up there."],
      Reed: ["Reed? Who’s on drums now?", "The valley’s lost the beat."],
      Echo: ["Echo? Who’s stamping the rocks?", "Who signed her exit permit?"],
      Captain: ['Bridge to Captain? Anyone?', 'The ship is steering itself. Act calm.'],
      Marco: ['Chef? The soufflé is asking for you.', 'The dessert trolley is unsupervised.'],
      Greg: ['Anyone seen Greg? His towels are here.', 'Lounger 14 is free! Greg is gone!'],
      // v4 1122
      Rodney: ["Squire? Where’s your knight?", "He ran away. Upwards this time."],
      "Black Knight": ["Who’s guarding the bridge?", "The bridge is clear! Run!"],
      Tom: ["Tom? The fire’s gone out.", "Has anyone checked the rabbit?"],
      // v4 1953
      Clive: ["Clive? His notes just stop.", "The meteor’s gone quiet. So has Clive."],
      Sylvie: ["Sylvie? She never misses the ending.", "The reel’s run out. Who’s up there?"],
      Matt: ["Pastor? Who’s leading the hymn?", "The pulpit’s empty. Is this a sign?"],
      // v4 2199
      Artie: ["Artie’s gone. So’s the dressing gown.", "The bulldozers are here. Where’s Artie?"],
      Penny: ["Penny finally got a lift!", "She left her guide. That’s not like her."],
      Moe: ["Who turned off the sighing?", "Moe’s desk is free. Nobody wants it."],
    } satisfies Record<string, Lines>,
    /** The "Exhibit A" photo on the SPOTTED! card. */
    photo: {
      labels: {
        police: 'Exhibit A · Unit 4 dashcam',
        patrol: 'Exhibit A · patrol car dashcam',
        traffic: 'Exhibit A · taxi dashcam (1 star)',
        porch: 'Exhibit A · doorbell camera',
        watcher: "Exhibit A · Mrs. Pruitt's binoculars",
        dog: 'Exhibit A · photo taken by a dog',
        heli: 'Exhibit A · Air Unit 1, nose camera',
        camera: 'Exhibit A · CCTV, camera 3',
        window: 'Exhibit A · phone, 14th floor',
        // L5 pier code
        lighthouse: 'Exhibit A · lighthouse logbook',
        // L6 clinic code
        ambulance: 'Exhibit A · ambulance dashcam, Unit 7',
        // L7 cruise code
        // v4 L8
        hum: "Exhibit A · fossilised vibration",
        photographer: 'Exhibit A · official cruise photo, £14.99',
        steward: "Exhibit A · steward's phone, deck 9",
        // v4 L9 1955
        // v4 1122
        grailSentry: "Exhibit A · from the battlements",
        cow: "Exhibit A · hoof print",
        clop: "Exhibit A · coconut cavalry",
        rabbit: "Exhibit A · bite marks",
        // v4 1953
        projector1953: "Exhibit A · drive-in still",
        sneeze1953: "Exhibit A · heat-ray still",
        // v4 openings
        evacuees1953: 'Exhibit A · evacuation snapshot',
        cruisers1955: 'Exhibit A · snapshot from a convertible',
        // engine merge (F1): a neighbour’s car (the farm pickup, the laundry van)
        driver: 'Exhibit A · a very dirty windscreen',
        spotter1953: 'Exhibit A · the sky-watch logbook',
        // v4 2199
        poetry: "Recital Division",
        dozer: "Demolition fleet",
        eraLight: "Exhibit A · searchlight lookout",
        eraWatcher: 'Exhibit A · through the café window',
        eraPolice: "Exhibit A · from the sheriff's cruiser",
      },
      fare: 'FARE 12.40',
      unit4: 'UNIT 4',
      patrol2: 'PATROL 2',
      rec: 'REC',
      motion: 'MOTION AT YOUR DOOR',
      cam: 'CAM 03',
      air: 'AIR-1 · TARGET: UNCLEAR',
      alt: 'ALT 300 FT',
      live: 'LIVE',
      watching: '2 watching',
      clock: '{clock} AM',
      // v4 L9 1955: the spotted photo's time stamp on an evening shift
      clockPm: '{clock} PM',
    },
  },

  abduct: {
    // v0.2 presentation: the creaky floorboard's caption
    creak: 'creeeak',
    wake: 'WAKE',
    awake: 'AWAKE!',
    holdingOn: 'HOLDING ON!',
    cameraFuse: 'CAMERA FUSE',
    onCamera: 'ON CAMERA!',
    shakeGrip: 'Shake the beam to break their grip!',
    /** The beam heads for a held finger or mouse button. */
    pointBeam: 'Hold where they should go — gently!',
    /** Training rooms, after the first lift: the loose item can come along. */
    souvenirHint: 'Souvenir! Swing past the glinting item.',
    /** Caption under both rotate buttons (the arrow icon shows the direction). */
    turn: 'TURN',
    turnHintMouse: 'Wheel or Q / E to turn them',
    turnHintTouch: 'Twist two fingers to turn them',
    snoozeHint: 'Double-tap · Snooze Ray',
    alarmTripped: 'ALARM TRIPPED',
    sleeperWoke: 'LIGHT SLEEPER WOKE',
    specimenWoke: 'SPECIMEN WOKE',
    defaultCaption: 'So much for the element of surprise.',
    /** By sleeper name. */
    sleeperCaptions: {
      Crumb: "The cat’s opened the bakery. Fish pies only.",
      Brenda: 'Brenda was promised one night off.',
      Biscuit: 'The dog would like a word with the management.',
      Tiny: 'Your names are officially off the guest list.',
      // L5 pier code
      Barnacle: 'Barnacle demands fish, an apology and a louder clap.',
      Kipper: 'Kipper is management. You have woken management.',
      // L6 clinic code
      Gladys: 'Nurse Gladys has moved you to the back of the queue.',
      Roland: 'Roland has stamped your abduction NON-COMPLIANT.',
      // L7 cruise code
      // v4 L8
      Anchovy: 'Anchovy is now in command of the bridge.',
      // v4 L9 1955
      Lyle: 'Lyle woke up behind the counter and threatened to charge you for a coffee.',
      Chaperone: 'The prom chaperone spotted you and demanded to see a hall pass.',
    } satisfies Record<string, string>,
    sleeperShouts: {
      Crumb: "MEOW! FISH PIES!",
      Brenda: 'DAVE?! Who is THAT?',
      Biscuit: 'WOOF! WOOF! WOOF!',
      Tiny: 'NOT ON THE LIST!',
      // L5 pier code
      Barnacle: 'ARF! ARF! ARF!',
      Kipper: 'MRROW?!',
      // L6 clinic code
      Gladys: 'TAKE A TICKET!',
      Roland: 'OUT OF CODE!',
      // L7 cruise code
      // v4 L8
      Anchovy: 'MEOW! ALL HANDS!',
      // v4 L9 1955
      Lyle: 'BUY OR SCRAM!',
      Chaperone: 'FEET ON THE FLOOR!',
    } satisfies Record<string, string>,
    noSleeping: 'NO SLEEPING',
    onDuty: 'ON DUTY',
    zzz: 'Zzz',
    woof: 'WOOF!',
    crash: 'CRASH!',
    cuckoo: 'CUCKOO!',
  },

  humor: {
    spottedCaptions: [
      'Witness describes "a big rude frisbee".',
      'Local man calls his mum. She does not believe him either.',
      'Pyjama-clad human now has a podcast about this.',
      'Blurry photo posted. 3 likes. One is his mum.',
      'Sighting logged by the Neighbourhood Watch (one guy).',
      'Witness yells "MARGE". There is no Marge.',
      'Local paper headline: "Lights. Again. Probably Gary."',
      "Witness demands to see your probe permit. Vrell did not mention a permit.",
    ],
    spottedShouts: ['MAAARGE!', "IT'S THEM!", 'I KNEW IT!', 'Not again…', 'HONEY, CAMERA!'],
    zib,
    vrell,
    /** Stolen-items list when nothing came along. */
    itemsNone: 'none',
    deepZib,
    spotCaptions: spotCaptions satisfies Record<string, Lines>,
    spotShouts: {
      police: ['UNIT 4, UFO!', 'FREEZE! …PLEASE?'],
      patrol: ['10-4, SAUCER!', 'BACKUP!'],
      watcher: ['I KNEW IT!', 'DORIS! THE BOOK!'], // v0.2 season review (Neon): her sister is Doris (L7)
      heli: ['GOT A VISUAL!', 'TALLY-HO!'],
      dog: ['WOOF!', 'MAAARGE!'],
      // L5 pier code
      lighthouse: ['NOT A BOAT!', 'LIGHTS ON, MATE!'],
      // L6 clinic code
      ambulance: ['CLEAR THE LANE!', 'CODE… SAUCER?!'],
      // L7 cruise code
      // v4 L8
      hum: ["I HEAR YOU."],
      photographer: ['SAY CHEESE!', 'HOLD THAT POSE!'],
      steward: ['BOARDING CARD!', 'SIR! SIR!'],
      // v4 L9 1955
      // v4 1122
      grailSentry: ["GUARDS!"],
      cow: ["MOO!"],
      clop: ["CLOP CLOP!"],
      rabbit: ["SNAP!"],
      // v4 1953
      projector1953: ["A FLYING SAUCER!"],
      sneeze1953: ["Bless you!"],
      // v4 openings
      evacuees1953: ["THEY'RE HERE! FLOOR IT, HAROLD!"],
      cruisers1955: ['HEY, NICE RIDE!', 'WHO DRIVES A HUBCAP?'],
      // engine merge (F1): a neighbour’s car (the farm pickup, the laundry van)
      driver: ['WHAT IN THE…?!', 'WELL, I’M AWAKE NOW!'],
      spotter1953: ['UNIDENTIFIED CRAFT, BEARING SOUTH!', 'EDNA SAW IT FIRST!'],
      // v4 2199
      poetry: ["AN ENCORE!"],
      dozer: ["CLEAR THE ROAD!"],
      eraLight: ['WHAT THE—?!', 'A FLYING SAUCER!'],
      eraWatcher: ['HEY, LYLE! LOOK!', 'MY MALT!'],
      eraPolice: ['PULL OVER, HUBCAP!', 'CALL THE SHERIFF!'],
    } satisfies Record<string, Lines>,
    spotZib: {
      police: ['The cop saw me. Back to the checkpoint. Pretend that was a different saucer.', 'Unit 4 again! At this point we should exchange Christmas cards.'],
      patrol: ['Patrol car got me. Back to the checkpoint. Different saucer, different saucer.'],
      traffic: ['A TAXI saw me. Of all the things to be seen by.'],
      porch: ["Motion sensor. I was moving. That's on me.", 'Motion light again. Maybe if I hover VERY slowly? No. Tried that.'],
      watcher: ['Mrs. Pruitt. Of course. She sees everything. She saw the moon landing coming.', 'Mrs. Pruitt locked on faster than my tractor beam. Respect, honestly.'],
      dog: ['The dog told. Dogs always tell.'],
      heli: ['The circle got me. I said stay out of the circle.', 'Helicopter again! Why does this town have an air force?!'],
      camera: ["Camera. I'm on the internet now. Mom's going to see this.", 'Caught on CCTV. At least the resolution is terrible.'],
      window: ["The office light. I should've waited for the flicker."],
      // L7 cruise code
      // v4 L8
      hum: ["Aim for the middle, Zib. The rock is deaf in there."],
      photographer: ['Photographed. I blinked. I definitely blinked.', "The frame got me. Leave BEFORE the iris closes, Zib."],
      steward: ['The steward saw me. I am now a "deck incident".', 'Caught by a steward. I do NOT have a boarding card!'],
      // L5 pier code
      lighthouse: ['The lighthouse got me. Hide behind the TALL things, Zib.', 'Lit up like a buoy. Stay in the shadows of the masts.'],
      // L6 clinic code
      ambulance: ['An ambulance got me. Now I really need to lie down.', 'Siren AND headlights. Watch the bay arrows before it launches, Zib.'],
      // v4 L9 1955
      // v4 1122
      grailSentry: ["Next time, the west bank."],
      cow: ["That cow just grounded a spaceship."],
      clop: ["I have been overtaken by a pedestrian horse."],
      rabbit: ["I preferred it with its mouth shut."],
      // v4 1953
      projector1953: ["They spotted me and clapped. They think I’m the 3-D."],
      sneeze1953: ["A war machine just sneezed on me. Does that count as a sick day?"],
      // v4 openings
      evacuees1953: ['I overtook the evacuation. Next time I wait my turn like a civilised invader.'],
      cruisers1955: ['Caught crossing on a Saturday night. Next time I look both ways. Twice.'],
      // engine merge (F1): a neighbour’s car (the farm pickup, the laundry van)
      driver: ['Caught in the headlights. Next time the car goes by FIRST, then me.', 'The driver saw me. I froze. Freezing is a deer thing, Zib, not a pilot thing.'],
      spotter1953: ['A Pruitt spotted me. In 1953. Of course she did.'],
      // v4 2199
      poetry: ["I’ll take my chances in the airlock."],
      dozer: ["Artie stopped one of those in his dressing gown. Is that what I was supposed to wear?"],
      eraLight: ['Caught in a 1955 floodlight. Act like a thundercloud, Zib—a quiet one.', 'Spotted under the beam! Resetting before anyone writes a sci-fi paperback about me.'],
      eraWatcher: ["The diner regular saw me! Keep wide of Lyle's front window next pass.", "Caught through the café glass! Next time I'm taking the alley."],
      eraPolice: ['A 1955 cruiser caught me! Even their vintage headlights are too bright!', 'Spotted by the patrol car. Try again, Zib. This time, blend in.'],
    } satisfies Record<string, Lines>,
    /** `{by}` = what failed you (already translated). */
    abductFail: {
      woke: [
        '{by} woke up and saw everything. {by} is now "processing it" on a forum.',
        '{by} opened one eye. Then the other. Then their mouth. It went downhill from there.',
        "{by} is awake. Specimens are meant to be asleep. It's in the name. Well, it isn't, but it should be.",
      ],
      sleeper: [
        '{by} woke up. Nobody told {by} this was a two-person job.',
        '{by} is awake and has opinions. Loud ones. Retry, quietly.',
        'You woke {by}. {by} was not on the work order. {by} is now on a different work order.',
      ],
      alarm: [
        '{by} triggered. Security has logged it as "a moth". A very large moth.',
        '{by}: alert triggered. Somewhere a monitor is beeping at a man who is asleep.',
        '{by}. Turns out the night security budget was not entirely wasted.',
      ],
      aborted: ['Abduction abandoned. I have been notified. I am always notified.', 'You walked away. The specimen, blissfully, did not notice.'],
    } satisfies Record<string, Lines>,
    // v4 specimens: Vrell speaks after the wake caption. Keys are the original failure.by values.
    wakeReplies: {
      "Baker Mabel": [
        "{by} is up. The bakery opens early today. Thanks to you.",
        "{by} wants you on the morning shift. You’re good at waking people.",
        "{by} thinks that bang was her oven. I haven’t corrected her.",
      ],
      "Nora Finch": [
        "{by} is making a list. We’re on it twice.",
        "{by} has noted your number plate. We don’t have one. She drew one.",
        "{by} has asked us to take our shoes off. We’re hovering.",
      ],
      "Len Briggs": [
        "{by} would like to borrow the beam. I’ve seen his workshop. No.",
        "{by} has a cheaper way to do this. It involves a bicycle pump.",
        "{by} wants his ladder back. We’ve never had his ladder.",
      ],
      "Dentist Dave": [
        "{by} wants me to open wide. I regret answering the phone.",
        "{by} has seen our teeth. We’re going to need a bigger budget.",
        "{by} says this won’t hurt. He’s already lied to me twice.",
      ],
      "Coach Barb": [
        "{by} has benched you. I’m appealing. Give me a reason.",
        "{by} blew her whistle. I just ran a lap of my office.",
        "{by} wants to see that again in slow motion. So do I.",
      ],
      "Gary": [
        "{by} has called the police. They’ve asked him to stop calling.",
        "{by} is calling an emergency meeting. He’s just seconded his own motion.",
        "{by} has drawn you from memory. It’s a better likeness than your badge.",
      ],
      "Night Guard Nigel": [
        "{by} has put a price on your head. Half price for children.",
        "{by} is taking fingerprints. I hope you wore all your gloves.",
        "{by} has catalogued you. ‘Unidentified. Possibly modern art.’",
      ],
      "DJ Kev": [
        "{by} wants to play that noise again. I’ve said no on your behalf.",
        "{by} just dedicated the next song to me. It’s called ‘Resign’.",
        "{by} wants a bigger crowd. Please don’t wake one.",
      ],
      "Mayor Whitlock": [
        "{by} is giving a speech about the noise. It was quieter before.",
        "{by} wants a public inquiry. I’d settle for a private explanation.",
        "{by} says he was awake all along. It’s an election year.",
      ],
      "Bubbles": [
        "{by} made three clicks. Lab 4 translated two. I won’t repeat them.",
        "{by} gave you a mark out of ten. She held up a hoop.",
        "{by} splashed my desk. From the harbour.",
      ],
      "Harbourmaster Pete": [
        "{by} thinks that was a distress call. I’m beginning to agree.",
        "{by} has sent a tug. Do try to look less like a wreck.",
        "{by} is making tea for the rescue party. How many are we?",
      ],
      "Sal": [
        "{by} has billed us for the noise. By the decibel.",
        "{by} found a discrepancy. We claimed one fish too many. Put it back.",
        "{by} wants a name for the invoice. I spelled yours very slowly.",
      ],
      "Hank": [
        "{by} thinks it’s his turn. Somebody tell him. Not me.",
        "{by} brought a folding chair. I admire his faith in you.",
        "{by} has offered to wait while you practise. He’s good at waiting.",
      ],
      "Dr. Osei": [
        "{by} asked who trained you. I changed the subject.",
        "{by} took my pulse over the phone. Apparently I need a holiday.",
        "{by} has a cure for that noise. It involves taking away your keys.",
      ],
      "Mr. Pemberton": [
        "{by} is delighted to see you. Somehow that’s worse.",
        "{by} apologised for being in your way. I think that was your line.",
        "{by} wants to do it again. He’s the only one.",
      ],
      "Captain Sterling": [
        "{by} has ordered us to abandon ship. We’re in the air.",
        "{by} wants to speak to my captain. I’ve put the cat on.",
        "{by} called that a rough crossing. Put him down gently next time.",
      ],
      "Chef Marco": [
        "{by} says you’ve ruined the soufflé. It was taller than you.",
        "{by} wants you out of his kitchen. That was the plan.",
        "{by} gave me a recipe for disaster. Your name’s at the top.",
      ],
      "Greg": [
        "{by} wants a refund. I’ve offered him another ride. Don’t make me regret it.",
        "{by} says the brochure promised a smooth ride. What brochure?",
        "{by} wants a room with a view. He can see you. He’s complained.",
      ],
      "Echo": [
        "{by} sent a complaint carved in stone. It went straight through my desk.",
        "{by} has rejected our excuse. Apparently we used it last year.",
        "{by} insists we sign the rock. I’ve ordered a chisel.",
      ],
      "Doc": [
        "{by} says he saw this coming in 1985. I had rather less warning.",
        "{by} is measuring the beam. Leave before he works it out.",
        "{by} wants to go back and stop you. Form a queue.",
      ],
      "Buff Tanner": [
        "{by} wants to know who’s laughing. For the record, I’ve stopped.",
        "{by} has challenged you to a fight. I’ve accepted. For you.",
        "{by} says you dented his hair. He’s getting an estimate.",
      ],
      "Marvin Cherry": [
        "{by} thinks that was your solo. He hopes it was your last.",
        "{by} found the key you hit. It’s somewhere between two notes.",
        "{by} has offered us a gig. Do we know anything quiet?",
      ],
      "Sir Rodney the Not-Quite-So-Brave": [
        "{by} ran for it. So he has a head start.",
        "{by} has sent a challenge. To someone smaller.",
        "{by} wants a truce. We haven’t started fighting.",
      ],
      "The Black Knight": [
        "{by} says he never slept. The snoring was a war cry.",
        "{by} has declared victory. Over what, he won’t say.",
        "{by} demands satisfaction. That makes two of us.",
      ],
      "Tom the Enchanter": [
        "{by} has turned my report into smoke. I’m oddly grateful.",
        "{by} has offered to help. We’ve had enough explosions.",
        "{by} predicted a terrible fate. For my eyebrows, specifically.",
      ],
      "Clive Forester": [
        "{by} has a theory about that noise. I have your flight record.",
        "{by} would like another sample. Kindly avoid proving his point.",
        "{by} is writing this up. I’ve asked him to change our names.",
      ],
      "Sylvie Van Bell": [
        "{by} has put you on the big screen. I could see that mistake from here.",
        "{by} would like a happy ending. I’ll settle for a quiet one.",
        "{by} has called an interval. Go on. Fetch the popcorn.",
      ],
      "Pastor Matt Collier": [
        "{by} forgives you. I’m working on it.",
        "{by} has started a hymn. The whole street knows the words.",
        "{by} is looking for a sign. Switch off the headlights.",
      ],
      "Artie Duvet": [
        "{by} asked what’s going on. I promised to tell him when I know.",
        "{by} thinks it’s a very bad Thursday. He has a point.",
        "{by} has offered me a cup of tea. Give us a moment.",
      ],
      "Penny Thumb": [
        "{by} has given your driving half a star. She liked the seats.",
        "{by} is revising her guide. Apparently we need a warning label.",
        "{by} asked if it’s far. It was closer before you started.",
      ],
      "Moe Dread": [
        "{by} has asked for a quieter planet. I sympathise.",
        "{by} has filed a complaint about existing. I’ve countersigned it.",
        "{by} just cheered up. Apparently our day is worse than his.",
      ],
      // Named light sleepers
      "Crumb": [
        "{by} has seen you. Cats are management. Look busy.",
        "{by} is sitting on the keys. I’m not authorised to move a cat.",
        "{by} has left a paw print on your file. That counts as a signature.",
      ],
      "Brenda": [
        "{by} wants Dave back in bed. First sensible suggestion tonight.",
        "{by} has my number now. I’ve unplugged the phone.",
        "{by} threw a pillow at us. It was the warning shot.",
      ],
      "Biscuit": [
        "{by} heard ‘fetch’. He’s brought the saucer back.",
        "{by} won’t let go of our landing gear. Who’s got the lead?",
        "{by} is waiting for a treat. You’ll have to share your lunch.",
      ],
      "Tiny": [
        "{by} wants to see some ID. Your badge says ‘Earthling’. Really?",
        "{by} thinks you’re with the band. Can you play anything?",
        "{by} let the beam in. You have to queue outside.",
      ],
      "Barnacle": [
        "{by} clapped. That wasn’t applause. It was a warning.",
        "{by} has balanced our saucer on his nose. I’m impressed.",
        "{by} expects a fish. Check your pockets.",
      ],
      "Kipper": [
        "{by} has walked across my keyboard. Your review now reads ‘gggg’.",
        "{by} is guarding the fish. I wouldn’t argue.",
        "{by} has claimed the beam as a scratching post. It’s under warranty.",
      ],
      "Gladys": [
        "{by} has sent us back to reception. They remember you.",
        "{by} wants a urine sample. I’m putting you in charge.",
        "{by} just took my blood pressure. I was calmer before you started.",
      ],
      "Roland": [
        "{by} has asked for your permit. I’d like to see it too.",
        "{by} is inspecting my clipboard. Please stop giving him reasons.",
        "{by} has brought a second stamp. We’re in trouble.",
      ],
      "Lyle": [
        "{by} has added the damage to my tab. I only ordered coffee.",
        "{by} says the diner’s closed. He’s still charging for the booth.",
        "{by} has named a milkshake after you. It comes in pieces.",
      ],
      "Chaperone": [
        "{by} wants to call your parents. What time is it back home?",
        "{by} says you’re blocking the dance floor. A little more altitude, please.",
        "{by} wants a dance. I have two left feet.",
      ],
      "Anchovy": [
        "{by} has taken the wheel. I feel safer already.",
        "{by} has ordered the fish course. For the entire crew. Of cats.",
        "{by} has found a warm spot on the controls. We’re turning left now.",
      ],
    } satisfies Record<string, Lines>,
    garyFail: [
      "{by}. Gary's security system catches its first real intruder. Gary sleeps through it, as tradition demands.",
      "{by}. Gary’s system has caught Gary eleven times and you once. You’re in the record books. Gary’s.",
    ],
    /** Who failed you when nobody is named. */
    failAlarm: 'The alarm',
    failSleeper: 'The other sleeper',
    failSpecimen: 'The specimen',
    sunriseMemos: [
      'The sun has come up. On Earth this happens every day. Every. Single. Day. Please plan for it.',
      'Sunrise. The humans are now waking up on their own, which is the opposite of the service we provide.',
      'You ran out of night. Please return the night to the supply cupboard, and fill in the night-return form.',
      'Dawn. I have rescheduled you for tomorrow night. I have rescheduled myself for a lie-down.',
      "It is now morning. The specimens are making toast. We cannot abduct people who are making toast. It's in the treaty.",
      "Dawn. Someone in Payroll has already crossed out the night rate.",
    ],
    deepComments: {
      // v4 L9 1955
      clocktower: ["Doc, Buff and Marvin logged with {remaining} s to spare. The clock stopped at 10:04 right on time.", "Buff says the jukebox owes him a nickel. Doc tried to patent our tractor beam in his sleep."],
      clocktowerSpotted: {
        one: 'Delivered, and spotted once in 1955. The whole dance thinks aliens invented rock and roll.',
        other: 'Delivered, and spotted {n} times in 1955. The whole dance thinks aliens invented rock and roll.',
      },
      clocktowerExpired: ["10:10. The storm passed, the town clock is stuck, and the Temporal Dispatch pass just expired.", "Storm's over. Your pass expired at 10:10. Zib, please return the saucer to the century you found it in."],
      perfect: [
        'Strong shift. I have forwarded your report to Head Office with my name on it. Standard procedure.',
        "Well done. Your mother called Head Office to ask if you're eating enough. Please tell her to stop.",
      ],
      ghost: ['Nobody saw you. Nobody woke up. You are the rumour other interns tell each other.', "One witness did phone the radio. They assumed it was a radio play and hung up."],
      spotted: [
        'Delivered. Also: {spotted} sightings. Please stop becoming folklore on company time.',
      ],
      failed: [
        "{failed} failed attempts. The specimens didn't notice. Their neighbours did.",
      ],
      // v0.2 copy: {seconds} is a plural phrase from `units` ("1 second", "12 seconds")
      close: ["Delivered with {seconds} to spare. I watched the clock. I don't have a heart, but if I did."],
      default: ['Shift complete. Please wipe down the beam. Thrice.'],
      // v0.2 copy: lines that name the specimen count, by the level's count (src/levels/humor.ts adds them to the pool)
      bySpecimens: {
        1: {
          perfect: ['One specimen and a handful of stars. Head Office calls that a pilot scheme.'],
          spotted: ['One specimen delivered. They saw you {times}. For one human, Zib. One.'],
          failed: ['One specimen, {failed} retries. The specimen was asleep, Zib. It was not a moving target.'],
          default: ['One specimen. Travel-sized shift, full-sized paperwork.'], // v0.2 season review (Neon): "adequate" stays Vrell's story word (cap 5)
        },
        2: {
          perfect: ["Both aboard before dawn. Two for two. Try to look surprised."],
          spotted: ["Both aboard. You were spotted {times}. That's more witnesses than specimens. Please do the maths."],
          failed: ['Both of them, eventually. {failed} retries for two sleepers. The sleepers were the easy part.'],
          default: ['Two specimens. Twice the paperwork, and I still only have one pen.'],
        },
        3: {
          perfect: ['Three specimens, all aboard. I have nothing to complain about and I resent it.'],
          spotted: ['All three delivered. They saw you {times}. The local paper ran a special edition. You are on page one.'],
          failed: ['All three, eventually. After {failed} retries. Persistence is a virtue. Efficiency is a bigger one.'],
          default: ['Three specimens. Adequate. My favourite word, as you know.'],
        },
      },
      // v0.2 copy: counted words for {seconds}, {times} and {sightings}
      units: {
        seconds: { one: '{n} second', other: '{n} seconds' },
        times: { one: 'once', other: '{n} times' },
        sightings: { one: 'One sighting', other: '{n} sightings' },
      },
      gary: ["Gary's own cameras recorded the whole abduction. He'll review the tape in the morning and blame the Hendersons.", "Gary has already filed a neighbourhood alert about a 'suspiciously polite breeze'."],
      mayor: ['You abducted an elected official. On a weeknight. Head Office would like it noted that we did not vote for him.', 'The Mayor slept through the whole abduction. Honestly, an improvement on his council meetings.'],
      // L5 pier code
      pier: [
        'The dolphin left a damp note in perfect cursive. Someone has been coaching her. Accounting has opened a file.',
        'You insisted she is a fish. She is a mammal, intern, and she outranks you.',
      ],
      // L6 clinic code
      clinic: [
        'Form 7-B filed in triplicate. Temperatures normal, reflexes brisk, zero dignity complaints.',
        'Roland graded our clipboard ergonomics 8.5 out of 10 in his sleep. Frame this.',
      ],
      // L7 cruise code
      cruise: ['The cruise line will assume they went to early yoga. Nobody checks early yoga.', 'Captain, chef and Greg, beamed up. The ship is now run by the cat. Engage.'],
      // v4 council: L8 time trial (four apes and Echo, against the clock)
      monolith: [
        'Four witnesses, one patent clerk, {remaining} s to spare. OBELISK™ has filed a complaint. Late.',
        "Prior art seized. The apes are now 'consultants'. Flint wants a parking ring. Flint can wait.",
        "Echo is in the hold, still filing. I stamped every one of her forms 'VOID'. It felt wonderful.",
      ],
      monolithSpotted: [
        'Done, but the apes saw you {times}. They are already painting it on the cave wall.',
        "{sightings}, three million years ago. Historians will call it the first UFO. Thanks, Zib.",
      ],
    },
    // v4 story: Vrell's scripted arc lines on a level's first delivery
    storyFirstClear: {
      // v4 Birch Lane
      birch_bakery: "Mabel’s logged. Crumb can open up. Next stop up Birch Lane: the Hendersons’ garage and the workshop next door.",
      birch_neighbours: "Both aboard. Mrs. Pruitt logged us for building without planning permission. Now for Maple Court—all three houses.",
      // v4 L9 1955
      // v4 1122
      level10: "Claim denied. Krix called his toaster to the stand. The court gave it two minutes to pop. Back to the dial.",
      // v4 1953
      level11: "Doyle’s granddad lent me his brass thermometer. The drive-in mistook a fever check for a probe. Back to the dial.",
      // v4 2199
      level12: "Three residents. Grimsby stays. Your mother called, Zib. I told her: adequate.",
      level9: "1955 cleared. OBELISK™ can’t patent time travel. The dial’s showing two more dates, both in the past.",
      level1: "Not dead, not fired, and Doyle is in the hold. Take Route 9 into town—Spin City's night clerk is next.",
      level2: "Larry's logged. Accounting found forty socks on your saucer. Your temporary lanyard is in the tray. Come see me.",
      level3: "Suburbia cleared, though Gary filed a complaint and Mrs. Pruitt mailed your photo to City Hall. We're going downtown.",
      level4: "Mayor returned, mostly intact. The Gazette ran the photo anyway. Bring me Nigel's ledger, Zib. I'd like to read something that isn't about us.",
      level5: "Bubbles left a polite note—who taught a dolphin to write?—and Pete's log triggered a Compliance audit. Pack the brass thermometer.",
      level6: "Form 7-B passed, dignity barely bruised. Wait—one chart names the cruise ship carrying Grimsby's missing rock. Set sail.",
      level7: "Captain, chef and Greg logged—and this slipped out of Sterling's jacket: the crate's shipping manifest. My office, Zib.",
      level8: "Five apes logged. We beat the filing deadline. Krix is due at the hearing. My office, Zib. Bring your lanyard.",
    },
  },

  /** Tutorial sleep-talk (rooms without their own mumbles). */
  mumbles: {
    doyle: [
      "The rooster can wait…",
      "Don’t let the geese drive.",
      "The scarecrow needs a day off…",
      "No, the barn is wearing ME.",
      "Where’s my formal slipper?",
      "That’s my side of the haystack.",
      "Who taught the sheep to count?",
      "Don’t wake the tractor.",
      "Tell the bull I’m out.",
      "The hen wants her egg back.",
      "Get that cow off the roof.",
      "My turn to milk the moon…",
      "Save a seat for the pumpkin.",
      "Those are my indoor boots.",
      "No ploughing on Sundays…",
    ],
    larry: [
      "Five more minutes on low…",
      "That sock came in alone.",
      "The fitted sheet won again…",
      "Don’t iron the waffles.",
      "Sir, that’s a lint trap.",
      "The duvet’s eaten my shirt!",
      "One coin for the dream, please.",
      "The trousers want a refund.",
      "Tell dryer six I miss her.",
      "You can’t bleach a rainbow.",
      "My pillow shrank again…",
      "Whites, colours, sandwiches…",
      "Quiet. The towels are nesting.",
      "Hang me out to dry…",
      "Save the last spin for me.",
    ],
  },

  /** Stolen items, by the item's id (its English name in the room data). */
  items: {
    // v4 Birch Lane
    "sourdough starter": { one: "{n} sourdough starter", other: "{n} sourdough starters" },
    "kitchen timer": { one: "{n} kitchen timer", other: "{n} kitchen timers" },
    "house-sitting checklist": { one: "{n} house-sitting checklist", other: "{n} house-sitting checklists" },
    "magnetic parts dish": { one: "{n} magnetic parts dish", other: "{n} magnetic parts dishes" },
    "bicycle bell": { one: "{n} bicycle bell", other: "{n} bicycle bells" },
    "biscuit tin": { one: "{n} biscuit tin", other: "{n} biscuit tins" },
    // v4 L9 1955
    // v4 1122
    "coconut halves": {"one": "{n} pair of coconut halves", "other": "{n} pairs of coconut halves"},
    "stuffed swallow": {"one": "{n} Stuffed swallow", "other": "{n} stuffed swallows"},
    "black knight’s arm": {"one": "{n} Black Knight’s arm", "other": "{n} Black Knight’s arms"},
    "black knight’s shield": {"one": "{n} Black Knight’s shield", "other": "{n} Black Knight’s shields"},
    "holy hand grenade": {"one": "{n} Holy Hand Grenade", "other": "{n} Holy Hand Grenades"},
    "enchanter’s horns": {"one": "{n} set of enchanter’s horns", "other": "{n} sets of enchanter’s horns"},
    "spare flex capacitor": { one: "{n} spare flex capacitor", other: "{n} spare flex capacitors" },
    "yellow hazmat suit": { one: "{n} yellow hazmat suit", other: "{n} yellow hazmat suits" },
    // v4 1953
    "meteor fragment": { one: "{n} Meteor fragment", other: "{n} Meteor fragments" },
    "three-colour martian lens": { one: "{n} Three-colour Martian lens", other: "{n} Three-colour Martian lenses" },
    "drive-in programme": { one: "{n} Drive-in programme", other: "{n} Drive-in programmes" },
    "invasion reel": { one: "{n} Invasion reel", other: "{n} Invasion reels" },
    "white truce flag": { one: "{n} White truce flag", other: "{n} White truce flags" },
    "church bell clapper": { one: "{n} Church bell clapper", other: "{n} Church bell clappers" },
    "red puffy vest": { one: "{n} red puffy vest", other: "{n} red puffy vests" },
    // v4 2199
    "bowl of petunias": { one: "{n} bowl of petunias", other: "{n} bowls of petunias" },
    "spare dressing gown": { one: "{n} spare dressing gown", other: "{n} spare dressing gowns" },
    "ear fish": { one: "{n} ear fish", other: "{n} ear fish" },
    "electronic travel guide": { one: "{n} electronic travel guide", other: "{n} electronic travel guides" },
    "complaint stamp": { one: "{n} complaint stamp", other: "{n} complaint stamps" },
    "answer display": { one: "{n} answer display", other: "{n} answer displays" },
    "retro skateboard": { one: "{n} retro skateboard", other: "{n} retro skateboards" },
    "cherry electric guitar": { one: "{n} cherry electric guitar", other: "{n} cherry electric guitars" },
    "clock-tower flyer": { one: "{n} clock-tower flyer", other: "{n} clock-tower flyers" },
    slipper: { one: '{n} slipper', other: '{n} slippers' },
    'coffee mug': { one: '{n} coffee mug', other: '{n} coffee mugs' },
    'orthodontic slipper': { one: '{n} orthodontic slipper', other: '{n} orthodontic slippers' },
    'team-issued slipper': { one: '{n} team-issued slipper', other: '{n} team-issued slippers' },
    'neighbourhood watch mug': { one: '{n} neighbourhood watch mug', other: '{n} neighbourhood watch mugs' },
    'fossilized coffee': { one: '{n} fossilized coffee', other: '{n} fossilized coffees' },
    'limited-edition DJ mug': { one: '{n} limited-edition DJ mug', other: '{n} limited-edition DJ mugs' },
    'municipal mug': { one: '{n} municipal mug', other: '{n} municipal mugs' },
    // L5 pier code
    'sardine tin': { one: '{n} sardine tin', other: '{n} sardine tins' },
    'harbourmaster mug': { one: '{n} harbourmaster mug', other: '{n} harbourmaster mugs' },
    'accounts mug': { one: '{n} accounts mug', other: '{n} accounts mugs' },
    // L6 clinic code
    'jug of prep drink': { one: '{n} jug of prep drink', other: '{n} jugs of prep drink' },
    'on-call coffee': { one: '{n} on-call coffee', other: '{n} on-call coffees' },
    'hospital sock': { one: '{n} hospital sock', other: '{n} hospital socks' },
    // L7 cruise code
    "captain's mug": { one: "{n} captain's mug", other: "{n} captain's mugs" },
    'chocolate éclair': { one: '{n} chocolate éclair', other: '{n} chocolate éclairs' },
    // v4 L8
    'first-edition bone': { one: "{n} first-edition bone", other: "{n} first-edition bones" },
    'complimentary towel swan': { one: '{n} complimentary towel swan', other: '{n} complimentary towel swans' },
    // v4 items & recap humour
    'prize marrow': { one: '{n} prize marrow', other: '{n} prize marrows' },
    'heart-print boxers': { one: '{n} pair of heart-print boxers', other: '{n} pairs of heart-print boxers' },
    'odd sock': { one: '{n} odd sock', other: '{n} odd socks' },
    'demo dentures': { one: '{n} set of demo dentures', other: '{n} sets of demo dentures' },
    "coach's whistle": { one: "{n} coach's whistle", other: "{n} coach's whistles" },
    'tinfoil hat': { one: '{n} tinfoil hat', other: '{n} tinfoil hats' },
    'UFO snow globe': { one: '{n} UFO snow globe', other: '{n} UFO snow globes' },
    '12-inch remix': { one: '{n} 12-inch remix', other: '{n} 12-inch remixes' },
    'mayoral toupee': { one: '{n} mayoral toupee', other: '{n} mayoral toupees' },
    'rubber duck': { one: '{n} rubber duck', other: '{n} rubber ducks' },
    'ship in a bottle': { one: '{n} ship in a bottle', other: '{n} ships in bottles' },
    'petty cash tin': { one: '{n} petty cash tin', other: '{n} petty cash tins' },
    'silver butt plug': { one: '{n} silver butt plug', other: '{n} silver butt plugs' },
    'inflated rubber glove': { one: '{n} inflated rubber glove', other: '{n} inflated rubber gloves' },
    bedpan: { one: '{n} bedpan', other: '{n} bedpans' },
    "captain's log": { one: "{n} captain's log", other: "{n} captain's logs" },
    'giant pepper mill': { one: '{n} giant pepper mill', other: '{n} giant pepper mills' },
    'lime mankini': { one: '{n} lime mankini', other: '{n} lime mankinis' },
    // v4 easter eggs
    'blue heart pendant': { one: '{n} blue heart pendant', other: '{n} blue heart pendants' },
  } satisfies Record<string, Plural>,

  // v4 items & recap humour
  /**
   * Vrell on the souvenir in the recap (src/levels/souvenir-quips.ts). By item id: `got` = it came
   * back with the specimen, `missed` = it was on that route and stayed behind.
   */
  souvenirs: {
    items: {
    // v4 Birch Lane
    "sourdough starter": { got: ["Mabel’s oldest employee. Fed twice a day, never paid. Zib says they relate."], missed: ["Left behind: sourdough starter."] },
    "kitchen timer": { got: ["Goes off at four and wakes the whole street. Except Mabel. The street has asked us to keep it."], missed: ["Left behind: kitchen timer."] },
    "house-sitting checklist": { got: ["Bring the bins in. If Gary drops by, pretend to be on the phone."], missed: ["Left behind: house-sitting checklist."] },
    "magnetic parts dish": { got: ["Contains one screw. The household is waiting to find out what wobbles."], missed: ["Left behind: magnetic parts dish."] },
    "bicycle bell": { got: ["The only thing in Len’s workshop that belongs to Len. He thinks."], missed: ["Left behind: bicycle bell."] },
    "biscuit tin": { got: ["Contains bolts. The tin marked BOLTS contains biscuits. Len says the system works."], missed: ["Left behind: biscuit tin."] },
      // v4 L9 1955
      "spare flex capacitor": {
        got: ["A spare flex capacitor, pulsing gently in a biscuit tin. Our scientists say it shouldn't work. It's heating my lunch from yesterday.", "Spare flex capacitor, logged. Three blinking tubes and zero safety certification—classic Earth engineering.", "Doc built a time-bending capacitor out of junkyard relays. Meanwhile our Accounting server takes four hours to open a PDF."],
        missed: ["You left the spare capacitor in the clock riser. Good. If Zib had dropped it, we'd have owed last Thursday's overtime.", "No flex capacitor. Shame—Temporal Dispatch wanted to see how humans bent time without Form 88-MPH."],
      },
      "yellow hazmat suit": {
        got: ["A bright yellow radiation suit, complete with hairdryer tucked in the belt. Humans think we dress like this. Frankly, it's flattering.", "Yellow hazmat suit, logged. Zib wore it into Accounting and claimed to be a visitor from Planet Vulcan. Accounting believed them.", "Radiation suit from 1955. Smells faintly of storm ozone and terrible heavy-metal cassette tapes."],
        missed: ["You left the yellow hazmat suit on the service bench. Some poor 1955 farmer is going to wake up thinking we're giant bananas.", "No hazmat suit. Pity—it was cleaner than our official Bureau uniforms."],
      },
      "red puffy vest": {
        got: ["A red quilted vest from a crate at the dance. Everyone in 1955 kept asking why the kid jumped ship in a life preserver. Honestly, fair question.", "Red puffy vest, logged under 'buoyancy aids, suspiciously heavy'. Zib is wearing it over three sweaters and sweating.", "One 1985 puffy vest, stranded in 1955. Temporal fashion crime—and we don't even have a form for that."],
        missed: ["You left the red puffy vest behind the gym. The chaperone will keep it handy in case the Coast Guard crashes the prom.", "No puffy vest. Fine. Zib already has enough questionable jackets in the hold."],
      },
      // v4 2199
      "bowl of petunias": { got: ["Fell from a great height. Its only comment: “Oh no, not again.”"], missed: ["Still on the shelf: bowl of petunias."] },
      "spare dressing gown": { got: ["Artie’s formal one. Identical to the other, but he’s ironed the belt."], missed: ["Still on the shelf: spare dressing gown."] },
      "ear fish": { got: ["Fits in one ear. Zib tried it at a recital. It translated three stanzas as ‘Move your car.’"], missed: ["Still on the shelf: ear fish."] },
      "electronic travel guide": { got: ["Grimsby’s entry reads, in full: “Mostly harmless.” The author was trying to leave when she wrote it."], missed: ["Still on the shelf: electronic travel guide."] },
      "complaint stamp": { got: ["Worn smooth on the side that says RECEIVED. The reply side is pristine."], missed: ["Still on the shelf: complaint stamp."] },
      "answer display": { got: ["It displays 42. The customer is expected to supply the question."], missed: ["Still on the shelf: answer display."] },
      "retro skateboard": {
        got: ["A purple-and-yellow wooden skateboard, clearly snapped off a kid's crate scooter. Lyle says skating past the till still counts as dining and dashing.", "Retro skateboard, logged. Zib tried to ollie down the saucer ramp and invented three new bruise forms.", "One homemade skateboard. Humans invented extreme sports purely to escape one guy in a convertible."],
        missed: ["You left the skateboard by the counter. Buff will trip over it in the morning and blame the sky anyway.", "No skateboard. Good. Our medical plan does not cover alien ankle sprains."],
      },
      "cherry electric guitar": {
        got: ["A cherry-red hollow-body guitar, still warm from a solo that shouldn't exist for another twenty years. Security has confiscated the amp.", "Electric guitar, logged. Zib played one power chord in the hangar and shattered four specimen jars. Your kids are gonna love it.", "Marvin's cherry guitar. Half the gym fainted; the other half is still trying to figure out what happened to the prom playlist."],
        missed: ["You left the cherry guitar by the stage. Good. Zib would have started a band and billed the tour as fieldwork.", "No guitar. Marvin keeps his axe, and the timeline keeps rock and roll. Call it a draw."],
      },
      "clock-tower flyer": {
        got: ["'SAVE THE CLOCK TOWER!'—and somebody scribbled a frantic phone number on the back. Keep it away from Temporal Dispatch.", "A crumpled clock-tower flyer from 1955. Apparently the lightning hit at 10:04 sharp. Spoiler alert: we noticed.", "Save-the-Clock-Tower leaflet, logged. Legal says donating a quarter in 1955 counts as tampering with the timeline. Put it back."],
        missed: ["You left the clock-tower flyer on the kitchen tray. Someone's going to need that exact timestamp in thirty years.", "No flyer. Fine. We already know when the lightning hits—my fillings are still humming."],
      },
      // v4 L8
      'first-edition bone': {
        got: ["A first-edition throwing bone. Keep the receipt. Flint charges royalties every time you drop it.",
          "I asked the slab what this bone does. It played dramatic drums and put me through to Sales.",
          // v4 easter eggs
          "A first-edition bone, seized before filing. OBELISK™ wanted it as prior art. Now it's OUR prior art.",
          "Bone recovered with seconds to spare. Krix had already stamped it 'PATENT PENDING'. Pending denied."],
        missed: ["The bone stayed on Earth. Humanity gets to invent tools after all. Shame—they'll use them to build alarm clocks.",
          "Zib left the bone with Flint's lawyer. Good luck prising anything loose from that grip.",
          // v4 easter eggs
          'The bone stayed in the cave. OBELISK™ can still try patenting it. They can bill everyone with a dog.'],
      },
      // v4 easter eggs: the Captain's mast souvenir (L7)
      'blue heart pendant': {
        got: [
          "A blue heart pendant from the mast. Zib swears they will never, ever let go of it. Let go of it, Zib. It's evidence.",
          'An ocean-blue heart, gift-shop edition: PREMIUM DECK PASS. Mostly enamel. The markup is real.',
          'Zib asked me to sketch them on the sofa wearing only the pendant, like an old French painting. Request denied.',
          'Heart pendant, logged. The Captain will get over it. His heart will carry on. And on. Stop humming, Zib.',
        ],
        missed: [
          'You left the heart pendant on the mast. One day an old sailor will drop it in the sea, and nobody will understand why.',
          'No pendant. The Captain keeps his ocean-blue heart. And a deep, lasting fear of the sky.',
          "The pendant stayed aboard. Good. Zib would have clung to it like driftwood, and there's only room for one.",
        ],
      },
      // L1 Farmer Doyle
      slipper: {
        got: [
          'One slipper. Farmer Doyle now owns a single slipper and a deep suspicion of the sky.',
          'You took the left slipper. Head Office wants the other one by Friday.',
          'Cinderella, but backwards: we kept the slipper AND the man.',
        ],
        missed: [
          'The slipper stayed on the rug. Somewhere a lonely slipper is wondering where its human went.',
          'No slipper? Doyle arrives in one sock and total disbelief. Accounting wanted the full outfit.',
        ],
      },
      'prize marrow': {
        got: [
          "Farmer Doyle's prize marrow. Eleven pounds. He will be inconsolable. Zib, stop giggling.",
          "A prize-winning marrow. Our scientists call it 'impressive'. Our scientists need to get out more.",
          "He measured that marrow every night. Proudly. Out loud. We've filed it under 'agriculture'.",
        ],
        missed: [
          'You left the prize marrow by the hearth. Doyle will be relieved. He cuddles it at night. We saw.',
          'No marrow. Shame. Head Office wanted to know what the whole village keeps whispering about.',
        ],
      },
      // L2 Larry
      'heart-print boxers': {
        got: [
          'Heart-print boxers, fresh from the dryer. Still warm. Put them down, Zib.',
          "Larry's lucky boxers. Judging by Larry, they have never worked.",
          "Boxers, logged as 'Earth flag, small, romantic'. Wash your tentacles.",
        ],
        missed: [
          'You left the boxers in the dryer. Larry gets them back warm and fluffy. Larry wins this round.',
          'No boxers. The dryer kept them. The dryer always keeps something.',
        ],
      },
      'odd sock': {
        got: [
          "One odd sock. So that's where they go. It's us. It was always us.",
          'A single sock. Its partner vanished in 1998. We have that one too. Reunion on Thursday.',
          'The lost sock. Every laundromat on Earth will sleep better tonight. Except this one.',
        ],
        missed: [
          'You left the odd sock. Larry will blame the machine. The machine is innocent. We are not.',
          "No sock. The Bureau's sock collection stays one short of a pair. As always.",
        ],
      },
      // L3 suburbia
      'orthodontic slipper': {
        got: [
          'An orthodontic slipper. It has braces. Of course it has braces.',
          "Dave's orthodontic slipper. He will bill us for the fitting.",
          'Logged: one slipper, straightened. Dave flosses it. We checked.',
        ],
        missed: [
          'You left the orthodontic slipper. Dave arrives with one bare foot and perfect teeth. Small mercies.',
          'Brenda will find the slipper and assume Dave finally ran away. She seems fine with that.',
        ],
      },
      'demo dentures': {
        got: [
          "Dave's demo dentures. They chatter when you shake them. Zib has named them Gary.",
          'A set of demo dentures. They grinned the whole way up. Deeply unsettling.',
          'Dentures, logged. Head Office asks if humans often remove their teeth. Only the clever ones.',
        ],
        missed: [
          'You left the demo dentures grinning on the side. They saw everything. They will tell no one.',
          'No dentures. Pity. Our scientists wanted a closer look at the bite.',
        ],
      },
      'team-issued slipper': {
        got: [
          'A team-issued slipper. Coach Barb will make the whole squad run laps until it turns up.',
          'Team-issued slipper, number 9. The mothership finally has a home kit.',
        ],
        missed: [
          'You left the team slipper. Barb counts her kit every morning. She will blame the mascot.',
          'No slipper. The squad thanks you: one less thing Barb can throw.',
        ],
      },
      "coach's whistle": {
        got: [
          "Barb's whistle. She will have to shout now. She was already shouting.",
          'A whistle. Zib blew it in the corridor. Three departments are now doing push-ups.',
          'Whistle confiscated. Foul on the specimen. Yellow card for the intern.',
        ],
        missed: [
          'You left the whistle. Tomorrow Barb blows it at the sky. Indefinitely.',
          "No whistle. Fine. We'd only have blown it at Zib.",
        ],
      },
      'neighbourhood watch mug': {
        got: [
          "Gary's watch mug: 'I SAW SOMETHING'. Well. Now he has.",
          "The watch mug. Gary's only reliable witness is now in our cupboard.",
        ],
        missed: [
          'The mug is still on Gary’s desk. Tomorrow it goes back to judging him.',
          'No mug. Gary keeps proof that he has a hobby. Unfortunate.',
        ],
      },
      'tinfoil hat': {
        got: [
          "Gary's tinfoil hat. It works, by the way. Against everyone except us.",
          'A tinfoil hat, handmade. It picks up three radio stations and one of our pilots.',
          'Tinfoil hat, logged. Zib is wearing it. Zib says they can hear the Hendersons.',
        ],
        missed: [
          'You left the tinfoil hat. Gary will wake up, put it on and feel completely vindicated.',
          "No hat. Head Office wanted one for the museum: 'Humans who almost figured it out'.",
        ],
      },
      // L4 downtown
      'fossilized coffee': {
        got: [
          "Nigel's fossilized coffee. Carbon-dated to last Tuesday. Still more awake than Nigel.",
          'A coffee old enough for its own display case. The museum may want it back.',
        ],
        missed: [
          'You left the fossilized coffee. Good. It was the only thing in that museum still on duty.',
          "No coffee. Nigel's cup stays put, slowly becoming an exhibit.",
        ],
      },
      'UFO snow globe': {
        got: [
          'A gift-shop snow globe of a saucer. Wildly inaccurate: ours has cupholders.',
          'A UFO snow globe. Zib shook it and cried a little. Homesick, apparently.',
          "The museum sells snow globes of us. We've never seen a penny. Legal is on it.",
        ],
        missed: [
          'You left the snow globe. A tiny plastic saucer stays on Earth, doing a better job than you.',
          'No snow globe. Shame. It was the only accurate exhibit in the building.',
        ],
      },
      'limited-edition DJ mug': {
        got: [
          "Kev's limited-edition mug. Edition of one. On Earth, now an edition of none.",
          "The DJ mug says 'DROP THE BASS'. We dropped the DJ instead.",
        ],
        missed: [
          'You left the DJ mug. Kev keeps the vibe. The vibe is lukewarm tea.',
          'No mug. His fans can fight over it at auction. Both of them.',
        ],
      },
      '12-inch remix': {
        got: [
          "Kev's 12-inch. He says it's a remix. They always say it's a remix.",
          "A 12-inch remix. Zib played it backwards. It says 'go to bed, Kev'.",
          'One 12-inch, logged. Head Office asks if it is really twelve. The sleeve says so. Sleeves lie.',
        ],
        missed: [
          "You left the 12-inch on the decks. Kev will tell everyone it was abducted. It wasn't. He was.",
          'No 12-inch. Kev arrives empty-handed. Which is, frankly, his usual set.',
        ],
      },
      'municipal mug': {
        got: [
          'The municipal mug. Paid for by taxpayers. Technically we now owe your town a mug.',
          "A municipal mug: 'WORLD'S OKAYEST MAYOR'. Accurate.",
        ],
        missed: [
          'You left the municipal mug. It will outlast his term. Most things will.',
          'No mug. The council will vote on whether to miss the mayor. The motion is not expected to pass.',
        ],
      },
      'mayoral toupee': {
        got: [
          "The Mayor's toupee. He will tell the press it was a hostile takeover.",
          'A mayoral toupee. Zib thought it was a pet and fed it. It is now our pet.',
          'Toupee, logged. For once the Mayor is being transparent. On top.',
        ],
        missed: [
          'You left the toupee on the desk. The Mayor arrives bald and furious. Mostly bald.',
          'No toupee. Fine. It had more charisma than he does, and we only had room for one.',
        ],
      },
      // L5 Barnacle Bay
      'sardine tin': {
        got: [
          'An empty sardine tin, fished off the pool floor. Bubbles has already invoiced us for the contents.',
          'A sardine tin. Bubbles ate them in 2019. She still brings it up.', // v0.2 season review (Neon): Bubbles is 14
        ],
        missed: [
          'You left the sardine tin on the pool floor. Bubbles will notice. Half of her, anyway.',
          "No tin. You'd have had to dive for it. Zib can't swim. Zib can barely fly.",
        ],
      },
      'rubber duck': {
        got: [
          "A rubber duck. Bubbles' emotional-support duck. She is furious. In two halves.",
          'A rubber duck. Zib squeaked it all the way home. The pilots have filed a grievance.',
          "A rubber duck bobbed up behind the specimen. Zib screamed 'we're gonna need a bigger saucer'.",
        ],
        missed: [
          'You left the rubber duck bobbing in the pool. It saw everything. Ducks always see everything.',
          'No duck. Bubbles is relieved. She lets it win the races.',
        ],
      },
      'harbourmaster mug': {
        got: [
          "The harbourmaster's mug. Still half full of tea. The tea is half full of gull.",
          "Pete's mug. One cup a night, very slowly, staring at the sea. We get it now.",
        ],
        missed: [
          "You left Pete's mug. The tea keeps the kettle company. Pete would want that.",
          'No mug. The gulls will finish his tea. They always do.',
        ],
      },
      'ship in a bottle': {
        got: [
          "Pete's ship in a bottle. Nine years' work. We'll never know how he got it in. Neither does he.",
          "A ship in a bottle. Zib asked how they get in. I said: like specimens, carefully, at night.",
          'Ship in a bottle, logged. Zib held it out at the bow, arms wide, and crowned themself king of the hold.',
        ],
        missed: [
          'You left the ship in a bottle. Good. Pete would have gone down with it.',
          'No bottle. Pity. It was the only ship in the bay that never ran aground.',
        ],
      },
      'accounts mug': {
        got: [
          "Sal's accounts mug, logged under 'assets'. Sal would be proud. Then Sal would invoice us.",
          "The accounts mug: 'I LOVE SPREADSHEETS'. Nobody has ever meant it more.",
        ],
        missed: [
          'You left the accounts mug. One outstanding. Sal will balance it in the morning.',
          'No mug. The ledger stays tidy. The only tidy thing in Barnacle Bay.',
        ],
      },
      'petty cash tin': {
        got: [
          "Sal's petty cash. Fourteen pounds and a button. We're now the most solvent department in the Bureau.",
          'Petty cash tin, logged. Sal\'s ledger now reads "two outstanding".',
          'The petty cash. Kipper says it was never petty. Kipper is a cat. Kipper has opinions.',
        ],
        missed: [
          'You left the petty cash. Good. Sal counts it twice a night, and once more in her sleep.',
          'No cash tin. Kipper will guard it. Kipper takes a cut.',
        ],
      },
      // L6 St. Mildred's
      'jug of prep drink': {
        got: [
          "Hank's prep drink. Four litres. We asked what it's for. The answer was redacted. Twice.",
          'Prep drink: humans drink this voluntarily, the night before. Then they queue. Then they leave a review.',
          "Prep drink, logged. Don't let Zib drink it. Too late. Clear the corridor.",
        ],
        missed: [
          'You left the prep jug. Hank finishes it in the morning. The whole waiting room will hear about it.',
          'No jug. Hank stays fasted and grumpy. Procedurally, he is ready.',
        ],
      },
      'silver butt plug': {
        got: [
          'A silver butt plug from the Internal Affairs corridor. Zib, that is not a very good probe.',
          "That's not a very good probe, Zib. It doesn't even take a temperature. Stop polishing it.",
          "One silver 'device', logged as lost property, Internal Affairs. Nobody will be claiming it.",
          "Silver plug, Form 7-B annex. Under 'purpose' Zib wrote 'decorative?'. Oh, Zib. No.",
        ],
        missed: [
          'You left the silver… item in the corridor. Wise. Some matters are best left to Internal Affairs.',
          'The shiny thing in Endoscopy stays on Earth. Head Office breathes a sigh of relief. Then a second one.',
          'No silver plug. Good. I was not ready to explain that receipt to Accounting.',
        ],
      },
      'on-call coffee': {
        got: [
          "Dr. Osei's on-call coffee. Reheated eleven times. Technically a medical event.",
          'Her coffee. She will look for it before she looks for us. Priorities.',
        ],
        missed: [
          "You left the on-call coffee. Good. Taking a doctor's coffee is how wars start.",
          'No coffee. Dr. Osei keeps the one thing she actually needs. We took the rest of her.',
        ],
      },
      'inflated rubber glove': {
        got: [
          'A rubber glove blown up into a chicken at 4 AM. The happiest thing in the hospital.',
          'An inflated glove. Zib asked what the other gloves are for. I changed the subject. Firmly.',
          "Glove balloon, logged. Cheaper than a hospital bill, twice as squeaky.",
        ],
        missed: [
          'You left the glove balloon. Somewhere in the pharmacy a latex chicken keeps watch. Respect.',
          "No glove. Fine. I don't want to know where that glove has been. I know where that glove has been.",
        ],
      },
      'hospital sock': {
        got: [
          'A hospital sock with grips on both sides. In case Pemberton walks on the ceiling. We will test that.',
          "Pemberton's hospital sock. One size fits nobody.",
          'Hospital sock, logged. It still smells of sedative and regret.',
        ],
        missed: [
          "You left the hospital sock. Pemberton will keep his grip on the floor. And, briefly, on reality.",
          'No sock. Pemberton arrives with one cold foot and four stars to give.',
        ],
      },
      bedpan: {
        got: [
          'A bedpan. Unused, Head Office sincerely hopes. Zib, take it off your head.',
          "One bedpan, logged under 'ceremonial helmets'. Zib filed that. Zib may no longer file.",
          'The bedpan came down the laundry chute with us. Some journeys you do not choose.',
        ],
        missed: [
          'You left the bedpan. The right call. The one right call of the shift.',
          "No bedpan. Good. We have our own. Don't ask what for.",
        ],
      },
      // L7 SS Buffet Royale
      "captain's log": {
        got: [
          "The captain's log. A literal log. Stardate: 47634.4. Don't open it, Zib. Don't sniff it, Zib.",
          "Captain's log, supplemental. Found in the funnel. We chose not to ask how it got there.",
          "One captain's log, logged. Yes, I hear it. No, I'm not changing the form.",
        ],
        missed: [
          "You left the captain's log in the funnel. Good. Some logs are better left unread. And untouched.",
          'No log. The ship keeps its records on board. Downwind, ideally.',
        ],
      },
      'chocolate éclair': {
        got: [
          "One éclair from Marco's trolley. It did not survive the debrief. Neither did my diet.",
          'An éclair. Zib licked it to claim it. Apparently that is how Earth works.',
        ],
        missed: [
          'You left the éclair. Marco will count the pastries. He always does.',
          "No éclair. I'm not angry. I'm hungry. It's worse.",
        ],
      },
      'giant pepper mill': {
        got: [
          "Marco's giant pepper mill. He says size matters in a kitchen. Zib has been grinding it all night.",
          "A giant pepper mill. Waiters wave it over plates and say 'say when'. Nobody ever says when.",
          "Pepper mill, logged. Head Office has classed it as a light weapon. Marco calls it 'seasoning'.",
        ],
        missed: [
          'You left the giant pepper mill. Marco keeps his dignity. And his pepper. Mostly his pepper.',
          "No pepper mill. Fine. Everything on that ship is giant except the cabins.",
        ],
      },
      'complimentary towel swan': {
        got: [
          'A complimentary towel swan. Greg took three. We took one. Greg would like to speak to the manager.',
          'A towel swan. Zib unfolded it to see how it works. It is now a towel. Zib is grieving.',
        ],
        missed: [
          'You left the towel swan. Greg will complain it was looking at him.',
          'No swan. Housekeeping left a damp nest on the bed.',
        ],
      },
      'lime mankini': {
        got: [
          "Greg's lime-green mankini. We have quarantined it. It keeps trying to escape.",
          "A mankini. Greg wore it to the captain's dinner. Twice. Very nice. Not nice.",
          "Mankini, logged under 'hazardous textiles'. Do not try it on, Zib. ZIB.",
        ],
        missed: [
          'You left the mankini. The cruise ship will have to live with it. It deserves that.',
          'No mankini. Thank you. Truly. The hold smells of fish already.',
        ],
      },
    } satisfies Record<string, { got: Lines; missed: Lines }>,
    /** Deep levels: every delivered specimen came with its souvenir (`all`), or none did (`none`). */
    levels: {
      // v4 L9 1955
      level9: {
        all: ["A souvenir from every 1955 stop. Congratulations—you've officially turned a Temporal Audit into a vintage flea market.", "Three 1955 artefacts in the hold. If anyone from 1985 starts fading out of family photos, I'm blaming you."],
        none: ["Zero souvenirs from 1955. Textbook non-interference—and deeply boring for Warehouse 4.", "Nothing taken from Crest Valley. History stays intact, and Zib's shelf stays painfully tidy."],
      },
      level3: {
        all: [
          'A souvenir from every house. The Neighbourhood Watch will call it a crime wave. For once, Gary is right.',
          "Three houses, three souvenirs. The street's group chat has never been so busy.",
        ],
        none: [
          'Three specimens and not one souvenir. The suburb keeps its slippers. I keep my disappointment.',
          'Nothing from the cul-de-sac? You were in their houses, Zib. Their HOUSES.',
        ],
      },
      level4: {
        all: [
          'A souvenir from every stop. The city calls it a crime spree. The museum calls it Tuesday.',
          'Three souvenirs from downtown. Zib has opened a gift shop. Zib is charging me.',
        ],
        none: [
          'Not one souvenir from the whole city. You had a museum, a nightclub and City Hall. A MUSEUM.',
          'Nothing from downtown. The city keeps its stuff, we keep its Mayor. Fair trade.',
        ],
      },
      level5: {
        all: [
          'A souvenir from every building on the pier. The gift shop is filing for bankruptcy.',
          'Three souvenirs, all damp. The hold smells like a harbour. The harbour smells like us.',
        ],
        none: [
          'Not one souvenir from the seaside. Not a tin, not a mug. Just a lot of sand in the hatch.',
          'Nothing from the pier. Head Office wanted a postcard. I sent them the dolphin instead.',
        ],
      },
      level6: {
        all: [
          'A souvenir from every ward. Compliance has opened an inquiry. Internal Affairs, specifically.',
          'Three souvenirs from a hospital. Wash all of them. Some of them twice.',
        ],
        none: [
          "Not one souvenir from St. Mildred's. Hygienic of you. Suspiciously hygienic.",
          'Nothing from the clinic. Wise. Nothing in a hospital should be touched without gloves. Or a form.',
        ],
      },
      level7: {
        all: [
          'A souvenir from every deck. The cruise line calls it theft. We call it all-inclusive.',
          "Three souvenirs from the ship. Greg wants a word with our complaints department. We don't have one.",
        ],
        none: [
          'Not one souvenir from the cruise. All-inclusive, Zib. ALL. INCLUSIVE.',
          'Nothing from the ship. Even Greg takes the towels, and Greg is an amateur.',
        ],
      },
    } satisfies Record<string, { all: Lines; none: Lines }>,
  },

  // v4 easter eggs
  /** Film cameos on the flight maps (src/flight/easter-eggs.ts): Zib's line, once per run. */
  easterEggs: {
    zib: {
      // L2: the time car in Spin City's back lot
      timeCar: [
        'Someone parked a time machine in a laundromat lot. The meter ran out in 1985.', // v0.2 season review (Neon): the Tuesday gag is retired
        'Scorch marks, gull-wing door, no plates. Whoever owns it is late. Or early.',
        "If that car hits 88 miles per hour, I'm not doing the paperwork.",
      ],
      // L7: the iceberg off the bow
      iceberg: [
        'Iceberg, dead ahead. The buffet will be fine. The buffet is always fine.',
        "Pretty sure that's just the first-class ice bucket.",
        'Small iceberg off the bow. Somebody tell the band to keep playing.',
      ],
    },
  },

  /**
   * Display text for strings that live in level and room data (names, rooms, hazards, exits,
   * captions, mumbles, signs), keyed by that English source text. Game logic keeps using the
   * source text as an id; only drawing goes through `gt()`.
   */
  data: {
    // v4 specimens: wake captions and sleep talk, keyed by the room data.
    "The whole street can hear her kneading now.": "The whole street can hear her kneading now.",
    "Nora’s changed the locks. Even ours.": "Nora’s changed the locks. Even ours.",
    "Len’s found the squeak. It’s you.": "Len’s found the squeak. It’s you.",
    "He’s called for his squire. The squire fled first.": "He’s called for his squire. The squire fled first.",
    "He’s challenging the ceiling to a duel.": "He’s challenging the ceiling to a duel.",
    "He’s looking for his matches. Run.": "He’s looking for his matches. Run.",
    "He’s got you under the microscope now.": "He’s got you under the microscope now.",
    "She wants a second take. With a better pilot.": "She wants a second take. With a better pilot.",
    "He’s praying for you. Loudly.": "He’s praying for you. Loudly.",
    "He’s asked the universe for five more minutes.": "He’s asked the universe for five more minutes.",
    "She’s decided to hitch a lift with someone else.": "She’s decided to hitch a lift with someone else.",
    "You’ve ruined his favourite part of the day. Standby.": "You’ve ruined his favourite part of the day. Standby.",
    "No paws in the pastry, Crumb…": "No paws in the pastry, Crumb…",
    "One croissant short of a full moon…": "One croissant short of a full moon…",
    "The spare’s under the other mat…": "The spare’s under the other mat…",
    "I’ve counted the teaspoons twice…": "I’ve counted the teaspoons twice…",
    "I’ll give it back on Monday…": "I’ll give it back on Monday…",
    "It had two wheels when I parked it…": "It had two wheels when I parked it…",
    "Sound the retreat… quietly…": "Sound the retreat… quietly…",
    "Amen… now who’s snoring in the choir?": "Amen… now who’s snoring in the choir?",
    Mabel: "Mabel",
    Nora: "Nora",
    Len: "Len",
    "Nora Finch": "Nora Finch",
    "Len Briggs": "Len Briggs",
    Skylight: "Skylight",
    // v4 Birch Lane
    "Baker Mabel": "Baker Mabel",
    "Crumb": "Crumb",
    "Garage laser": "Garage laser",
    "Stockroom": "Stockroom",
    "Service bay": "Service bay",
    "Henderson garage": "Henderson garage",
    "Henderson loft": "Henderson loft",
    "Len’s workshop": "Len’s workshop",
    "Len’s skylight": "Len’s skylight",
    "Stockroom door": "Stockroom door",
    "Roof vent": "Roof vent",
    "Side door": "Side door",
    "Loft hatch": "Loft hatch",
    "Workshop door": "Workshop door",
    "I knead five more minutes…": "I knead five more minutes…",
    "I’m asleep for security reasons…": "I’m asleep for security reasons…",
    "There’s the tick… oh. It’s my watch…": "There’s the tick… oh. It’s my watch…",
    "Artie Duvet": "Artie Duvet",
    "Penny Thumb": "Penny Thumb",
    "Moe Dread": "Moe Dread",
    "Artie": "Artie",
    "Penny": "Penny",
    "Moe": "Moe",
    "Garden door": "Garden door",
    "Bathroom hatch": "Bathroom hatch",
    "Service door": "Service door",
    "Ticket loft": "Ticket loft",
    "Side returns": "Side returns",
    "Voice vent": "Voice vent",
    "Shower rail": "Shower rail",
    "Baggage cart": "Baggage cart",
    "Luggage shutter": "Luggage shutter",
    "Stamp counterweight": "Stamp counterweight",
    // v4 1953
    "Clive": "Clive",
    "Clive Forester": "Clive Forester",
    "Sylvie": "Sylvie",
    "Sylvie Van Bell": "Sylvie Van Bell",
    "Matt": "Matt",
    "Farmhouse laboratory": "Farmhouse laboratory",
    "Kitchen passage": "Kitchen passage",
    "Attic laboratory": "Attic laboratory",
    "Attic rafters": "Attic rafters",
    "Ticket office": "Ticket office",
    "Office service passage": "Office service passage",
    "Projection booth": "Projection booth",
    "Projector duct": "Projector duct",
    "Church vestry": "Church vestry",
    "Vestry passage": "Vestry passage",
    "Church belfry": "Church belfry",
    "Bell loft": "Bell loft",
    "Creaky boards": "Creaky boards",
    "Loose boards": "Loose boards",
    "Film-can trolley": "Film-can trolley",
    "Bell clapper": "Bell clapper",
    "Kitchen window": "Kitchen window",
    "Attic hatch": "Attic hatch",
    "Staff door": "Staff door",
    "Booth vent": "Booth vent",
    "Vestry door": "Vestry door",
    "Bell hatch": "Bell hatch",
    "It blinked first… I win…": "It blinked first… I win…",
    "It’s only a meteor… meteors don’t unscrew…": "It’s only a meteor… meteors don’t unscrew…",
    "If the screen comes down… that’s the interval…": "If the screen comes down… that’s the interval…",
    "Row by row… you first, sir, you’re on fire…": "Row by row… you first, sir, you’re on fire…",
    "We come in peace… mind the step…": "We come in peace… mind the step…",
    "That was the shortbread…": "That was the shortbread…",
    "Those were for the Martians…": "Those were for the Martians…",
    "AAAAH! …Oh, it’s you.": "AAAAH! …Oh, it’s you.",
    "Pastor Matt Collier": "Pastor Matt Collier",
    "Martian probe": "Martian probe",
    "Inspection lamp": "Inspection lamp",
    // v4 2199
    "Tea first. Then the end of the world.": "Tea first. Then the end of the world.",
    "I’m decent. It’s a dressing gown.": "I’m decent. It’s a dressing gown.",
    "Ch. 1: Leave Grimsby. Ch. 2: See ch. 1…": "Ch. 1: Leave Grimsby. Ch. 2: See ch. 1…",
    "Local delicacy… bring your own…": "Local delicacy… bring your own…",
    "Life. Don’t talk to me about life.": "Life. Don’t talk to me about life.",
    "Brain the size of a planet. They want me to nap.": "Brain the size of a planet. They want me to nap.",

    // v4 L9 1955
    Doc: "Doc",
    Buff: "Buff",
    Marvin: "Marvin",
    "Doc woke up shouting about gigawatts and drew a diagram on your hull.": "Doc woke up shouting about gigawatts and drew a diagram on your hull.",
    "One point two one… snoozewatts…": "One point two one… snoozewatts…",
    "Where we're napping, no pillows…": "Where we're napping, no pillows…",
    "Great… somebody check the clock…": "Great… somebody check the clock…",
    "Buff woke up swinging. Luckily he mostly hit the jukebox.": "Buff woke up swinging. Luckily he mostly hit the jukebox.",
    "Knock, knock… anybody dreaming?": "Knock, knock… anybody dreaming?",
    "Make like a pillow and… fold…": "Make like a pillow and… fold…",
    "Ugh… not the manure truck again…": "Ugh… not the manure truck again…",
    "Marvin woke up, grabbed a guitar and invented three decades of noise complaints.": "Marvin woke up, grabbed a guitar and invented three decades of noise complaints.",
    "Chuck? Listen to this… snore…": "Chuck? Listen to this… snore…",
    "They're not ready for this nap yet…": "They're not ready for this nap yet…",
    "Play it in B-flat, boys… zzz…": "Play it in B-flat, boys… zzz…",
    "Clock ledge": "Clock ledge",
    "Clock riser": "Clock riser",
    "Winch gallery": "Winch gallery",
    "Lyle's booth": "Lyle's booth",
    // v4 abduction room extensions
    'Surveillance bay': 'Surveillance bay',
    'Fossil packing room': 'Fossil packing room',
    'Dial room': 'Dial room',
    'Outlet duct': 'Outlet duct',
    'Discharge lounge': 'Discharge lounge',
    'Pie loft': 'Pie loft',
    "Awning gallery": "Awning gallery",
    "Back kitchen": "Back kitchen",
    "Trunk bay": "Trunk bay",
    "Stage rigging": "Stage rigging",
    "Tower draft": "Tower draft",
    "Lightning cable": "Lightning cable",
    "Clock gear": "Clock gear",
    "Service gate": "Service gate",
    "Service bell": "Service bell",
    "Jukebox": "Jukebox",
    "Ceiling fan": "Ceiling fan",
    "Hinged sash": "Hinged sash",
    "Bus cart": "Bus cart",
    "Pie case": "Pie case",
    "Lyle": "Lyle",
    "Microphone stand": "Microphone stand",
    "Party balloons": "Party balloons",
    "Amp trolley": "Amp trolley",
    "Canopy floorboards": "Canopy floorboards",
    "Lightning shutter": "Lightning shutter",
    "Kitchen swing door": "Kitchen swing door",
    "Loose kitchen tiles": "Loose kitchen tiles",
    "Stage hatch": "Stage hatch",
    "Loading door": "Loading door",
    "Chaperone": "The chaperone",
    "Café watcher": "Café watcher",
    // v4 openings
    'Edna Pruitt': 'Edna Pruitt',
    // v4 1122
    "Supply flap": "Supply flap",
    "Banner loft": "Banner loft",
    "Toll arch": "Toll arch",
    "Portcullis loft": "Portcullis loft",
    "Stone stair": "Stone stair",
    "Smoke hole": "Smoke hole",
    "SUPPLY FLAP": "SUPPLY FLAP",
    "BANNER LOFT": "BANNER LOFT",
    "TOLL ARCH": "TOLL ARCH",
    "PORTCULLIS LOFT": "PORTCULLIS LOFT",
    "STONE STAIR": "STONE STAIR",
    "SMOKE HOLE": "SMOKE HOLE",
    "Bravely… back the way we came!": "Bravely… back the way we came!",
    "I’ll guard the rear… from home…": "I’ll guard the rear… from home…",
    "‘Tis but a dent.": "‘Tis but a dent.",
    "Merely a flesh wound.": "Merely a flesh wound.",
    "Fine. We’ll call it a draw.": "Fine. We’ll call it a draw.",
    "Some call me Tim. Blame the sign painter.": "Some call me Tim. Blame the sign painter.",
    "Just a pilot light… stand back… further…": "Just a pilot light… stand back… further…",
    "Rodney": "Rodney",
    "Black Knight": "Black Knight",
    "Tom": "Tom",
    "Pavilion": "Pavilion",
    "Bridge gatehouse": "Bridge gatehouse",
    "Candle tower": "Candle tower",
    "West gallery": "West gallery",
    "Upper gallery": "Upper gallery",
    "Hanging shield": "Hanging shield",
    "Portcullis": "Portcullis",
    "Sleep-sparks": "Sleep-sparks",
    "Tent flap": "Tent flap", // v0.2 L10 retune: the timed door in Rodney's west gallery
    "Shield rack": "Shield rack",
    "Toll counter": "Toll counter",
    "Stone bookstand": "Stone bookstand",
    "Banner chest": "Banner chest",
    "Winding wheel": "Winding wheel",
    "Flue lip": "Flue lip",
    "Sir Rodney the Not-Quite-So-Brave": "Sir Rodney the Not-Quite-So-Brave",
    "The Black Knight": "The Black Knight",
    "Tom the Enchanter": "Tom the Enchanter",
    "CLOCK BALCONY": "CLOCK BALCONY",
    "SERVICE DOOR": "SERVICE DOOR",
    "AWNING TRANSOM": "AWNING TRANSOM",
    "KITCHEN DOOR": "KITCHEN DOOR",
    "BANDSTAND HATCH": "BANDSTAND HATCH",
    "LOADING CANOPY": "LOADING CANOPY",
    "Buff Tanner": "Buff Tanner",
    "Marvin Cherry": "Marvin Cherry",
    // v4 progression
    'Practice decoy': 'Practice decoy',
    Landing: 'Landing',
    // v0.2 presentation: the Field Check stand-in (it comes before Maple Court, so it is not Dave)
    'Practice dummy': 'Practice dummy',
    Dummy: 'Dummy',
    "The decoy woke up. On a live call, that's a police report.": "The decoy woke up. On a live call, that's a police report.",
    // people
    'Farmer Doyle': 'Farmer Doyle',
    Doyle: 'Doyle', // engine merge (F5): his chip on the flight HUD
    Larry: 'Larry',
    'Dentist Dave': 'Dentist Dave',
    'Coach Barb': 'Coach Barb',
    Gary: 'Gary',
    'Gary, Neighbourhood Watch': 'Gary, Neighbourhood Watch',
    'Night Guard Nigel': 'Night Guard Nigel',
    'DJ Kev': 'DJ Kev',
    'Mayor Whitlock': 'Mayor Whitlock',
    'Mrs. Pruitt': 'Mrs. Pruitt',
    Dave: 'Dave',
    Barb: 'Barb',
    Nigel: 'Nigel',
    Kev: 'Kev',
    Mayor: 'Mayor',
    Brenda: 'Brenda',
    Biscuit: 'Biscuit',
    Tiny: 'Tiny',
    // signs on the flight maps
    EAT: 'EAT',
    BURGERS: 'BURGERS',
    "OPEN 24 HRS": "OPEN 24 HRS",
    // Dave's house
    'Master bedroom': 'Master bedroom',
    'Upstairs hall': 'Upstairs hall',
    Attic: 'Attic',
    Stairwell: 'Stairwell',
    'Living room': 'Living room',
    'Grandfather clock': 'Grandfather clock',
    'Hall vacuum': 'Hall vacuum',
    'Attic ladder hatch': 'Attic ladder hatch',
    'Attic bulb': 'Attic bulb',
    'Dental trophy': 'Dental trophy',
    'Creaky stairs': 'Creaky stairs',
    'Living room chandelier': 'Living room chandelier',
    'Living room fan': 'Living room fan',
    'Fish tank': 'Fish tank',
    'Patio screen': 'Patio screen',
    'ROOF HATCH': 'ROOF HATCH',
    'PATIO DOOR': 'PATIO DOOR',
    // Barb's house
    'Fireplace flue': 'Fireplace flue',
    Kitchen: 'Kitchen',
    'Utility room': 'Utility room',
    'Soot draft': 'Soot draft',
    'Soot damper': 'Soot damper',
    'Hanging pans': 'Hanging pans',
    'Dinner plates': 'Dinner plates',
    'Kitchen vacuum': 'Kitchen vacuum',
    'Swinging back door': 'Swinging back door',
    CHIMNEY: 'CHIMNEY',
    'BACK DOOR': 'BACK DOOR',
    // Gary's garage
    "Gary's laser": "Gary's laser",
    'Garage HQ': 'Garage HQ',
    'Loft storage': 'Loft storage',
    'Side workshop': 'Side workshop',
    'Work lamp': 'Work lamp',
    "Gary's camera": "Gary's camera",
    'Watch dog': 'Watch dog',
    'Garage door': 'Garage door',
    'GARAGE SKYLIGHT': 'GARAGE SKYLIGHT',
    'GARAGE DOOR': 'GARAGE DOOR',
    // museum
    'Security office': 'Security office',
    'Dinosaur hall': 'Dinosaur hall',
    'Laser vault': 'Laser vault',
    'Gift shop': 'Gift shop',
    'Loading bay': 'Loading bay',
    Pterodactyl: 'Pterodactyl',
    'Vault grid': 'Vault grid',
    'Skylight grid': 'Skylight grid',
    'Snow globe': 'Snow globe',
    'Cargo shutter': 'Cargo shutter',
    'MUSEUM SKYLIGHT': 'MUSEUM SKYLIGHT',
    'LOADING BAY': 'LOADING BAY',
    // club
    'DJ booth': 'DJ booth',
    'Dance floor': 'Dance floor',
    'Vent duct': 'Vent duct',
    'Green room': 'Green room',
    'Disco ball': 'Disco ball',
    'Bass stack': 'Bass stack',
    'Duct fan': 'Duct fan',
    'Vent updraft': 'Vent updraft',
    'Roof vent flap': 'Roof vent flap',
    'Champagne tower': 'Champagne tower',
    'Fire-escape sash': 'Fire-escape sash',
    'ROOF VENT': 'ROOF VENT',
    'FIRE ESCAPE': 'FIRE ESCAPE',
    // city hall
    'City hall camera': 'City hall camera',
    'Mayor’s office': 'Mayor’s office',
    'City hall corridor': 'City hall corridor',
    'Clock tower': 'Clock tower',
    'Elevator shaft': 'Elevator shaft',
    Vase: 'Vase',
    'Elevator lobby camera': 'Elevator lobby camera',
    'Drive gear': 'Drive gear',
    'Idle gear': 'Idle gear',
    'Tower pendulum': 'Tower pendulum',
    'Clock service hatch': 'Clock service hatch',
    'Shaft safety shutter': 'Shaft safety shutter',
    'Elevator car': 'Elevator car',
    Counterweight: 'Counterweight',
    'Cuckoo bird': 'Cuckoo bird',
    'CLOCK TOWER': 'CLOCK TOWER',
    'ELEVATOR ROOF': 'ELEVATOR ROOF',
    // specimen captions (shown when one wakes)
    'The dentist will be billing for this wake-up call.': 'The dentist will be billing for this wake-up call.',
    'Coach is calling a mandatory time-out.': 'Coach is calling a mandatory time-out.',
    'Gary finally caught something. It was his own abduction.': 'Gary finally caught something. It was his own abduction.',
    'The museum has added you to its Incident Collection.': 'The museum has added you to its Incident Collection.',
    'The beat dropped. So did the performance review.': 'The beat dropped. So did the performance review.',
    "The council has voted to ban your saucer.": "The council has voted to ban your saucer.",
    // deep-level sleep-talk
    'Floss the moon, please.': 'Floss the moon, please.',
    'That’s a load-bearing molar.': 'That’s a load-bearing molar.',
    'The plaque has a lawyer.': 'The plaque has a lawyer.',
    'No, the drill dreams about me.': 'No, the drill dreams about me.',
    'Give me twenty more naps.': 'Give me twenty more naps.',
    'That’s a foul on the pillow.': 'That’s a foul on the pillow.',
    'Stop stretching the mascot.': 'Stop stretching the mascot.',
    'Everybody hydrate the couch.': 'Everybody hydrate the couch.',
    'That squirrel is casing us.': 'That squirrel is casing us.',
    'Put the begonias on the watchlist.': 'Put the begonias on the watchlist.',
    'Enhance the wheelie bin.': 'Enhance the wheelie bin.',
    'The cul-de-sac needs a password.': 'The cul-de-sac needs a password.',
    'The mummy has a parking pass.': 'The mummy has a parking pass.',
    'Stop feeding the fossils.': 'Stop feeding the fossils.',
    'The T. rex owes me a tenner.': 'The T. rex owes me a tenner.',
    'Please don’t tap on the sarcophagus.': 'Please don’t tap on the sarcophagus.',
    'Next track: ten hours of white noise.': 'Next track: ten hours of white noise.',
    'Drop the bass gently.': 'Drop the bass gently.',
    'My headphones are in a union.': 'My headphones are in a union.',
    'This one goes out to the duvet.': 'This one goes out to the duvet.',
    'I hereby declare it bedtime.': 'I hereby declare it bedtime.',
    'Motion to table the blanket.': 'Motion to table the blanket.',
    'The potholes are polling well.': 'The potholes are polling well.',
    'My pillow has diplomatic immunity.': 'My pillow has diplomatic immunity.',
    'The truth is out there. Lock the back door.': 'The truth is out there. Lock the back door.',
    'The mash needs more altitude.': 'The mash needs more altitude.',
    'Go Saucers! Defence!': 'Go Saucers! Defence!',
    "Lost property. One umbrella. Still wet.": "Lost property. One umbrella. Still wet.",
    'This one goes out to the Martians.': 'This one goes out to the Martians.',
    'The Hendersons moved the hedge again.': 'The Hendersons moved the hedge again.',
    'July 4th speech first. Then upload the virus.': 'July 4th speech first. Then upload the virus.',
    // ---- L5 pier code
    Bubbles: 'Bubbles',
    'Harbourmaster Pete': 'Harbourmaster Pete',
    Pete: 'Pete',
    Sal: 'Sal',
    Barnacle: 'Barnacle',
    Kipper: 'Kipper',
    CHIPS: 'CHIPS',
    Moisture: 'Moisture',
    'Drying out!': 'Drying out!',
    'Show pool': 'Show pool',
    'Sea-lion rocks': 'Sea-lion rocks',
    'Service roof': 'Service roof',
    'Viewing tunnel': 'Viewing tunnel',
    'Jellyfish hall': 'Jellyfish hall',
    'Show hoop': 'Show hoop',
    'Beach ball': 'Beach ball',
    'Roof panel': 'Roof panel',
    Jellyfish: 'Jellyfish',
    'Loading dock door': 'Loading dock door',
    'ROOF PANEL': 'ROOF PANEL',
    'LOADING DOCK': 'LOADING DOCK',
    'Lamp room': 'Lamp room',
    'Lamp gallery': 'Lamp gallery',
    'Spiral stairs': 'Spiral stairs',
    'Weight shaft': 'Weight shaft',
    'Boat shed': 'Boat shed',
    'Lighthouse lens': 'Lighthouse lens',
    'Storm lantern': 'Storm lantern',
    'Spare lamp bulbs': 'Spare lamp bulbs',
    'Creaky spiral stairs': 'Creaky spiral stairs',
    'Clockwork weight': 'Clockwork weight',
    'Slipway door': 'Slipway door',
    'GALLERY WINDOW': 'GALLERY WINDOW',
    'SLIPWAY DOOR': 'SLIPWAY DOOR',
    'Market floor': 'Market floor',
    'Ice chute': 'Ice chute',
    'Cold store': 'Cold store',
    'Hanging scales': 'Hanging scales',
    'Crab pots': 'Crab pots',
    'Ice chute draught': 'Ice chute draught',
    'Chute flap': 'Chute flap',
    'Freezer hook': 'Freezer hook',
    'Fish-crate tower': 'Fish-crate tower',
    'Cold-store dock door': 'Cold-store dock door',
    'Squeaky wet tiles': 'Squeaky wet tiles',
    'Wet duckboards': 'Wet duckboards',
    'Frosty floor': 'Frosty floor',
    'LOFT HATCH': 'LOFT HATCH',
    'DOCK DOOR': 'DOCK DOOR',
    'Bubbles woke the other half of her brain. She is filing a complaint.': 'Bubbles woke the other half of her brain. She is filing a complaint.',
    'The lighthouse has logged you as a hazard to shipping.': 'The lighthouse has logged you as a hazard to shipping.',
    'Sal has entered you in the ledger under "one outstanding".': 'Sal has entered you in the ledger under "one outstanding".',
    'Eee-ee. Tell the penguins I am busy.': 'Eee-ee. Tell the penguins I am busy.',
    'The intern thinks I am a fish. Adorable.': 'The intern thinks I am a fish. Adorable.',
    'Two more laps, then the herring.': 'Two more laps, then the herring.',
    'Half my brain is asleep. Still ahead.': 'Half my brain is asleep. Still ahead.',
    'The bucket is half full. Of fish.': 'The bucket is half full. Of fish.',
    'Ships ahoy… ships asleep.': 'Ships ahoy… ships asleep.',
    'Who moved the sea again?': 'Who moved the sea again?',
    "Light's on, nobody's home.": "Light's on, nobody's home.",
    'Fog’s rolling in. Lovely.': 'Fog’s rolling in. Lovely.',
    'Keep the kettle lit for the gulls.': 'Keep the kettle lit for the gulls.',
    'One outstanding. Always one outstanding.': 'One outstanding. Always one outstanding.',
    'The cod does not balance.': 'The cod does not balance.',
    'Carry the haddock.': 'Carry the haddock.',
    'Kipper, that is not petty cash.': 'Kipper, that is not petty cash.',
    "Receipts or it didn't swim.": "Receipts or it didn't swim.",
    // ---- L6 clinic code
    'Hank': 'Hank',
    'Dr. Osei': 'Dr. Osei',
    'Mr. Pemberton': 'Mr. Pemberton',
    'Osei': 'Osei',
    'Pemberton': 'Pemberton',
    'Gladys': 'Gladys',
    'Roland': 'Roland',
    'NOW SERVING 12': 'NOW SERVING 12',
    'Supply room': 'Supply room',
    'Endoscopy corridor': 'Endoscopy corridor',
    'Waiting room': 'Waiting room',
    'Lobby': 'Lobby',
    'Vestibule': 'Vestibule',
    'Lift shaft': 'Lift shaft',
    'On-call room': 'On-call room',
    'On-call corridor': 'On-call corridor',
    'Pharmacy': 'Pharmacy',
    'Laundry chute': 'Laundry chute',
    'Linen room': 'Linen room',
    'Recovery bay': 'Recovery bay',
    'Ward corridor': 'Ward corridor',
    'Laundry cart': 'Laundry cart',
    'Rear service door': 'Rear service door',
    'Water cooler': 'Water cooler',
    'Revolving door': 'Revolving door',
    'Pager': 'Pager',
    'Lift car': 'Lift car',
    'Lift safety gate': 'Lift safety gate',
    'Corridor camera': 'Corridor camera',
    'Pill shelf': 'Pill shelf',
    'Pharmacy hatch': 'Pharmacy hatch',
    'Ward camera': 'Ward camera',
    'Squeaky lino': 'Squeaky lino',
    'Laundry flap': 'Laundry flap',
    'Chute draft': 'Chute draft',
    'FRONT DOORS': 'FRONT DOORS',
    'REAR ENTRANCE': 'REAR ENTRANCE',
    'ROOF HELIPAD': 'ROOF HELIPAD',
    'PHARMACY HATCH': 'PHARMACY HATCH',
    'RECOVERY WINDOW': 'RECOVERY WINDOW',
    'LAUNDRY CHUTE': 'LAUNDRY CHUTE',
    'Hank has lost his place in the queue.': 'Hank has lost his place in the queue.',
    'Dr. Osei has seen things. Now she has seen us.': 'Dr. Osei has seen things. Now she has seen us.',
    'Mr. Pemberton slept through his own procedure. He will not sleep through this.': 'Mr. Pemberton slept through his own procedure. He will not sleep through this.',
    'Is it my turn yet?': 'Is it my turn yet?',
    'Ticket three-four-seven, present.': 'Ticket three-four-seven, present.',
    'I fasted for this.': 'I fasted for this.',
    'Four stars. The chairs were comfy.': 'Four stars. The chairs were comfy.',
    'Now serving… me?': 'Now serving… me?',
    'Page me if it’s interesting.': 'Page me if it’s interesting.',
    'That is not where the appendix goes.': 'That is not where the appendix goes.',
    'My coffee needs a second opinion.': 'My coffee needs a second opinion.',
    'Hand me the… sandwich.': 'Hand me the… sandwich.',
    'Thirty-one hours. Thirty-two.': 'Thirty-one hours. Thirty-two.',
    'Is it over? Lovely.': 'Is it over? Lovely.',
    'Tell the nurse I was brave.': 'Tell the nurse I was brave.',
    'Four stars. Would sleep again.': 'Four stars. Would sleep again.',
    'No, the other arm.': 'No, the other arm.',
    'Initial here to continue dreaming.': 'Initial here to continue dreaming.',
    'FORM 7-B': 'FORM 7-B',
    'Form 7-B first': 'Form 7-B first',
    'Temperature': 'Temperature',
    'Reflexes': 'Reflexes',
    'Ticklishness': 'Ticklishness',
    'Temperature: lukewarm': 'Temperature: lukewarm',
    'Reflexes: brisk': 'Reflexes: brisk',
    'Ticklishness: extreme': 'Ticklishness: extreme',
    'Temperature: running on coffee': 'Temperature: running on coffee',
    'Reflexes: on call': 'Reflexes: on call',
    'Ticklishness: professionally denied': 'Ticklishness: professionally denied',
    'Temperature: sedated': 'Temperature: sedated',
    'Reflexes: eventually': 'Reflexes: eventually',
    'Ticklishness: unbothered': 'Ticklishness: unbothered',
    // ---- L7 cruise code
    // v4 L8
    "Flint": "Flint",
    "Reed": "Reed",
    "Echo": "Echo",
    "Practice toss": "Practice toss",
    "Loose shale": "Loose shale",
    "Iris stone": "Iris stone",
    "Appeal bell": "Appeal bell",
    "Patent office": "Patent office",
    "Appeal shaft": "Appeal shaft",
    "APPEALS HATCH": "APPEALS HATCH",
    "Echo has filed a claim on the beam.": "Echo has filed a claim on the beam.",
    "Patent pending. Gravity contested.": "Patent pending. Gravity contested.",
    "Please initial the rock.": "Please initial the rock.",
    "Prior art is still art.": "Prior art is still art.",
    "The slab declines to comment.": "The slab declines to comment.",
    Doris: 'Doris',
    'Captain Sterling': 'Captain Sterling',
    'Chef Marco': 'Chef Marco',
    Greg: 'Greg',
    Captain: 'Captain',
    Marco: 'Marco',
    Anchovy: 'Anchovy',
    CASINO: 'CASINO',
    Bridge: 'Bridge',
    'Chart room': 'Chart room',
    Mast: 'Mast',
    'Engine casing': 'Engine casing',
    Funnel: 'Funnel',
    Galley: 'Galley',
    'Galley hood': 'Galley hood',
    'Dining room': 'Dining room',
    'Lido bar': 'Lido bar',
    'Sun deck': 'Sun deck',
    'Cabin corridor': 'Cabin corridor',
    'Cabin 404': 'Cabin 404',
    'Ship roll': 'Ship roll',
    'Chart lamp': 'Chart lamp',
    'Brass compass': 'Brass compass',
    'Chart-room stairs': 'Chart-room stairs',
    'Mast hatch': 'Mast hatch',
    'Engine fan': 'Engine fan',
    'Steam updraft': 'Steam updraft',
    'Dessert trolley': 'Dessert trolley',
    'Hanging ladles': 'Hanging ladles',
    'Hood fan': 'Hood fan',
    'Upper hood fan': 'Upper hood fan',
    'Hood damper': 'Hood damper',
    Chandelier: 'Chandelier',
    'Busboy bot': 'Busboy bot',
    'Chocolate fountain': 'Chocolate fountain',
    'Promenade door': 'Promenade door',
    'Deckchair stack': 'Deckchair stack',
    Lifebuoy: 'Lifebuoy',
    'Awning flap': 'Awning flap',
    'Steward camera': 'Steward camera',
    'Room-service trolley': 'Room-service trolley',
    'MAST HATCH': 'MAST HATCH',
    FUNNEL: 'FUNNEL',
    'GALLEY SKYLIGHT': 'GALLEY SKYLIGHT',
    'PROMENADE DOOR': 'PROMENADE DOOR',
    'SUN-DECK AWNING': 'SUN-DECK AWNING',
    PORTHOLE: 'PORTHOLE',
    'The captain has gone down with the nap.': 'The captain has gone down with the nap.',
    'The chef has sent your compliments back to the kitchen.': 'The chef has sent your compliments back to the kitchen.',
    'Greg would like to speak to the manager of the sky.': 'Greg would like to speak to the manager of the sky.',
    'Make it so… comfy.': 'Make it so… comfy.',
    'Engage the snooze button.': 'Engage the snooze button.',
    'Set a course for the buffet. Warp nine.': 'Set a course for the buffet. Warp nine.',
    'Iceberg? Tell it to make an appointment.': 'Iceberg? Tell it to make an appointment.',
    'All hands to the hammocks.': 'All hands to the hammocks.',
    'More butter. No. More.': 'More butter. No. More.',
    'The soufflé can hear us.': 'The soufflé can hear us.',
    'Yes chef. No chef. Nap chef.': 'Yes chef. No chef. Nap chef.',
    'Fold the meringue, not the captain.': 'Fold the meringue, not the captain.',
    'The jelly wobbles for no one.': 'The jelly wobbles for no one.',
    'Is the tractor beam all-inclusive?': 'Is the tractor beam all-inclusive?',
    'I paid for the premium sunset.': 'I paid for the premium sunset.',
    'Three towels is the legal limit.': 'Three towels is the legal limit.',
    'Is there a buffet on the mothership?': 'Is there a buffet on the mothership?',
    'I want a refund on gravity.': 'I want a refund on gravity.',
    // ---- report code
  } satisfies Record<string, string>,

  // v4 story: Field Check copy (between L2 and L3; Sol owns the screen & logic)
  fieldCheck: {
    badge: 'FIELD CHECK · UNPAID',
    // v4 field check card (2026-11-29): the offer says optional, unscored, what it teaches and how to skip
    tag: 'OPTIONAL PRACTICE',
    title: 'Field Check',
    location: 'Birch Lane · Maple Court edge',
    blurb: 'No stars, no Glorbs, no clock. Practise dodging porch lights and clearing doorframes.',
    re: 'Field Check #{num}-B — Practice Run',
    body: "Your next calls are live. Try one practice house first: trip a porch sensor and get the decoy through the door without waking it.",
    joke: "Nothing goes on your permanent record—unless you break the saucer. My pension is eleven weeks away, Zib. Please don't ruin it.",
    signoff: '— Vrell. Unpaid drill, paid expectations.',
    start: 'Start practice',
    skip: "Skip the practice",
    replayHint: 'You can replay it later from the bakery memo.',
    replay: 'Replay Field Check',
    prompts: {
      porch: 'Pass the porch sensor — slide out to cool the fuse.',
      ring: 'Hover in the mint ring to lock on.',
      doorLip: 'Mind the doorframe. Swinging? Let go.',
      // v4 council: the clatter demo, a clipboard dropped down the beam
      clatter: 'A clipboard fell! Watch both meters.',
      retry: 'Retries reset this room, not your whole shift.',
      complete: "That's the whole drill. On a live shift the clock keeps running in every room, and some houses hold more than one specimen.",
    },
    completeTitle: 'PRACTICE COMPLETE',
    completeComment: "Keep your temporary lanyard handy.",
  },
  // v4 map collectibles
  mapCollectibles: {
    row: 'Town pickup',
    found: '{name} · collected',
    missed: '{name} · left behind',
    toast: 'Collected: {name}',
    flyerHeader: 'LOST',
    items: {
      // v4 Birch Lane
      cherry_pie: { name: "Cherry pie", memoHint: "a cherry pie", comment: "There’s a note under the pie. ‘Bring back the tin.’", missedComment: "You left the pie. Crumb sat in it." },
      garden_gnome: { name: "Garden gnome", memoHint: "garden gnome", comment: "He’s requested a window seat. And a little umbrella in his drink.", missedComment: "The gnome stayed. Tomorrow he’s trying the bus." },
      // v4 L9 1955
      // v4 1122
      shrubbery: {
        name: "Shrubbery",
        memoHint: "a shrubbery",
        comment: "You brought a shrubbery. Now they want a tree cut down with a herring. I’m hanging up.",
        missedComment: "No shrubbery. The knights are saying Ni to Accounting. Accounting is saying it back.",
      },
      // v4 1953
      tripod_leg: {
        name: "Tripod leg",
        memoHint: "a tripod leg",
        comment: "Into the cabinet. Our 1953 crew asked for a broom handle to prop the tripod.",
        missedComment: "Leave the leg, then. Without it, every egg would roll into the crater.",
      },
      // v4 2199
      bypass_towel: { name: "Bypass towel", memoHint: "your towel", comment: "Good. For once the emergency equipment is machine washable.", missedComment: "Left your towel on the rack. Do not ask Accounting to expense a second one." },
      time_car: {
        name: "Time car",
        memoHint: "gull-wing time car",
        comment: "You impounded a speeding time car mid-thunderstorm. The hangar crew is stripping it for parts. Legal says we never owned 1955.",
        missedComment: "You let a sports car outrun a saucer into 1985. That explains the scorched tyres behind Spin City. And my migraine.",
      },
      slipper_flyer: {
        name: 'Slipper flyer',
        comment: "First Doyle loses a slipper. Now you’ve taken his flyer. That’s rubbing his nose in it.",
        missedComment: "Doyle’s flyer is still up at Spin City. The slipper file is sitting on my desk. All three volumes.",
        memoHint: 'missing-slipper flyer',
      },
      astronomer: {
        name: 'Volunteer astronomer',
        comment: "He brought a folding chair and a thermos of cocoa. He's already asking if we can drop him off at Mars.",
        missedComment: "Left the astronomer on Birch Lane with his little dish. He's still waving at Venus.",
        memoHint: 'SETI dish',
      },
      saucer_photo: {
        name: "Pruitt's saucer photo",
        comment: "Pinned right beside 'Missing Cat'. At least we look thinner in this lighting.",
        missedComment: "Left Mrs. Pruitt's blurry photo on City Hall's board. The Gazette already bid twenty quid for it.",
        memoHint: "Mrs. Pruitt's photo",
      },
      obelisk_crate: {
        name: 'Unaccounted crate',
        comment: "Empty decoy. Just straw and a forwarding label for the SS Buffet Royale. Accounting is furious nobody paid customs.",
        missedComment: "Left that unaccounted crate on the pier. Customs cleared it as 'garden ornament'.",
        memoHint: 'unaccounted crate',
      },
      defibrillator: {
        name: 'Stray defibrillator',
        comment: 'The machine is alive. Its service contract expired last Tuesday.',
        missedComment: "Left the stray defibrillator by the drop-off lane. Probably fine, unless there's lightning.",
        memoHint: 'defibrillator',
        shout: "It's alive! IT'S ALIVE!",
      },
      shrimp_tower: {
        name: 'Shrimp tower',
        comment: 'I wrote one rule on that memo. One. And now the hold smells like cocktail sauce.',
        missedComment: 'You left the shrimp tower alone. Look at you, following one single instruction.',
        memoHint: 'shrimp tower',
      },
      krix: {
        name: 'Krix & toaster',
        comment: 'Krix, in the hold, still clutching the toaster. HR and Legal are arm-wrestling for first crack at him.',
        missedComment: "Left Krix on the ridge with his toaster. Three million years and he still hasn't returned his lanyard.",
        memoHint: 'toaster intern',
      },
    },
  },
  // v4 trophy room
  trophies: {
    // v4 trophy hunt
    hunt: 'Go get it',
    // v0.2 copy: on a find filed on a failed shift, while its star is still open
    huntStar: 'Bring it home for ★',
    button: 'Trophy room',
    buttonCount: 'Trophy room · {n}/{max}',
    title: 'TROPHY ROOM',
    subtitle: 'Bureau Evidence Locker · Warehouse 4',
    filed: '{n} / {max} FILED',
    complete: '{n} / {max} COMPLETE!',
    hauled: { one: '{n} haul total', other: '{n} hauls total' },
    tapHint: 'Tap any exhibit to inspect',
    emptyHint: 'Grab glinting items during shifts',
    exhibitNo: 'EXHIBIT #{num}',
    unfiledBadge: 'UNFILED EXHIBIT',
    unknownTitle: 'Unidentified artefact',
    takenFrom: 'Taken from',
    filedOn: 'Filed on',
    reportNo: 'Report #{n}',
    timesHauled: 'Taken home',
    timesCount: { one: '{n} time', other: '{n} times' },
    statusLabel: 'Status',
    stillOnEarth: 'Still on Earth — grab it on shift',
    unfiledHint: 'Spotted during Work Order #{num} ({location}). Sweep the specimen past the glinting item before leaving.',
    // v4 unlocks (2026-11-29): an exhibit from a level the player has not opened yet (REGRESSIONS C27)
    lockedOrder: 'Locked work order',
    lockedStatus: 'Classified',
    lockedHint: 'Classified. Keep clearing work orders to open this file.', // v4 council R8 (Neon): L12 needs both era orders
    // v4 council R8 (Neon F7): preprod's display-only "show all" toggle (src/ui/trophies.ts)
    previewMine: 'Preprod · my save',
    previewAll: 'Preprod · show all',
    close: 'Close',
    wing: 'Wing {n}/{total}',
    tabSouvenirs: 'Souvenirs · {n}/{max}',
    tabTown: 'Field finds · {n}/{max}',
    // v4 specimens
    tabSpecimens: 'Specimens · {n}/{max}',
    specimens: {
      subtitle: 'Specimen Archive · Warehouse 4C',
      archived: '{n} / {max} ARCHIVED',
      complete: '{n} / {max} COMPLETE!',
      // council R9 (Neon P3): a plural, so French can say "1 sondé"; English reads the same either way
      probedSummary: { one: '{n} probed · {u} pending', other: '{n} probed · {u} pending' },
      emptyHint: 'Deliver specimens during shifts',
      tapHint: 'Tap any dossier to inspect',
      exhibitNo: 'SPECIMEN #{num}',
      unfiledBadge: 'NOT COLLECTED',
      notCollected: 'Not yet collected',
      notCollectedDetail: "Deliver this specimen on Work Order #{num} to open the file.",
      ageLabel: 'AGE',
      heightLabel: 'HEIGHT',
      weightLabel: 'WEIGHT',
      cardProbed: 'PROBED',
      cardUnprobed: 'UNPROBED',
      probedStamp: 'PROBED',
      unprobedTag: 'UNPROBED · pending',
      // v4 specimens: open file clue, then 0, 1 or 2+ probes. Visit numbers are independent.
      notes: {
        doyle: {
          clue: "The cows have filed a noise complaint.",
          pending: "Won’t set foot in the lab in one slipper. We have the other.",
          once: "Asked if the probe came with a tractor hitch.",
          again: "Snores an octave higher these days. Otherwise unchanged.",
        },
        larry: {
          clue: "Only the dryers stay awake all night.",
          pending: "The nurse keeps sending him down the laundry chute.",
          once: "Slept through the exam. Woke up for the dryer buzzer.",
          again: "Asks for the delicate cycle and a warm towel.",
        },
        mabel: {
          clue: "All quiet in the bakery. Even the cat’s dusted with flour.",
          pending: "Her dough can’t wait. Apparently we can.",
          once: "Declared the probe underbaked. Gave it five more minutes.",
          again: "Always brings a bag of rolls. Counts us first.",
        },
        nora: {
          clue: "The spare key has a spare.",
          pending: "The exam room is locked. Nora has the key. Nora denies this.",
          once: "Filed the probe under ‘Keys I hope won’t fit’.",
          again: "Now checks we’ve turned the gas off before she lets us leave.",
        },
        len: {
          clue: "A pair of handlebars is sticking out of a toolbox.",
          pending: "The exam table squeaked. Len’s got it in pieces.",
          once: "Our equipment’s in Len’s shed. He says we can borrow it.",
          again: "Lends us our own tools now. Charges a deposit.",
        },
        dave: {
          clue: "Even the bedside glass has a set of teeth.",
          pending: "Gave us an appointment card. We’re to come back in six months.",
          once: "Two cavities found. Both in the technician.",
          again: "Makes the technician rinse and spit. Every time.",
        },
        barb: {
          clue: "One whistle and the whole sofa does a lap.",
          pending: "Nobody skips the warm-up. The technician’s on lap six.",
          once: "Made the technician do ten squats for poor form.",
          again: "Picked the technician for her team. He starts on Saturday.",
        },
        gary: {
          clue: "One house has a camera watching the other cameras.",
          pending: "He’s watching the door. We’re waiting for him to blink.",
          once: "Now lines both ends of his pyjamas with foil.",
          again: "Brings his own camera now. Points it at the wrong end.",
        },
        nigel: {
          clue: "The dinosaurs take turns watching the door.",
          pending: "Roped off the exam table. No touching the exhibits.",
          once: "Put the probe in Lost Property. We can claim it on Thursday.",
          again: "Fills in his own visitor badge now. Signs it ‘Exhibit’.",
        },
        kev: {
          clue: "The bass is awake. The rest of the nightclub is asleep.",
          pending: "Won’t go on without a smoke machine and his name in lights.",
          once: "Sampled the beep. It’s the chorus of his new single.",
          again: "Remixed the whole visit. The extended version runs eleven minutes.",
        },
        mayor: {
          clue: "There’s a queue of babies waiting to be kissed.",
          pending: "Referred to committee. The committee meets in spring.",
          once: "His statement credits the exam with creating local jobs.",
          again: "Lists every trip as a trade mission. We get the expenses.",
        },
        bubbles: {
          clue: "The pool is closed. Someone’s whistling for room service.",
          pending: "She read the consent form. She has corrections.",
          once: "One click and the technician was doing tricks for fish.",
          again: "She swims straight into the beam. Expects a sardine each way.",
        },
        pete: {
          clue: "Out in the fog, a light blinks twice. Then it winks.",
          pending: "All arrivals need docking clearance. Even the nurse.",
          once: "Mistook the flashing dial for a ship in fog. Waved it in.",
          again: "Logs the same reading every time. ‘Force three, gusting cold.’",
        },
        sal: {
          clue: "The fish are counted. The cat is under investigation.",
          pending: "Wants three quotes before anyone so much as switches it on.",
          once: "Rounded thirty seconds up to a full billable hour.",
          again: "Bills us for the time she spends billing us.",
        },
        hank: {
          clue: "The loudest thing in the waiting room is a stomach.",
          pending: "He’s got ticket 347. Still fasting. We’re still calling 346.",
          once: "Booked his next one before he’d even got off the table.",
          again: "Asks for ‘the usual’. We’re worried there is one.",
        },
        osei: {
          clue: "The coffee is on its third shift too.",
          pending: "Can’t get her to lie down. She’s taken over the ward.",
          once: "Finished the exam herself. It was quicker.",
          again: "Refers her patients to us now. We’ve asked her to stop.",
        },
        pemberton: {
          clue: "Fresh flowers on the ward. Addressed to the lift.",
          pending: "Thanked us warmly for the exam. We haven’t started.",
          once: "Told the technician his hands were freezing. Offered him a mint.",
          again: "Sends a thank-you card to everyone. Even the chair.",
        },
        sterling: {
          clue: "A hammock swings to the rhythm of the waves.",
          pending: "The captain goes last. Maritime law, he says.",
          once: "Logged the thermometer as acting captain. The cat filed a grievance.",
          again: "Logs every visit as a port of call. Asks where the gift shop is.",
        },
        marco: {
          clue: "Do not slam the door. There’s a soufflé at stake.",
          pending: "Chef insists we let him rest for twenty minutes. Like a roast.",
          once: "Sent the probe back to the kitchen. Needed a pinch of salt.",
          again: "Sends his compliments to Lab 4. Then a list of corrections.",
        },
        greg: {
          clue: "A cocktail umbrella is sticking out of the hot tub.",
          pending: "Reserved the exam table with his towel. Still at the buffet.",
          once: "Lime mankini survived. Asked where to get the souvenir photo.",
          again: "Brought the whole tour group. Only Greg is booked.",
        },
        flint: {
          clue: "An unusually round stone has rolled out of the valley.",
          pending: "Won’t sign until we tell him who invented the pen.",
          once: "Hit the machine with a bone. It works better now.",
          again: "Carves a notch for each visit. He’s just invented counting.",
        },
        reed: {
          clue: "Something in the valley is keeping time with your engine.",
          pending: "Still tuning his drum. Says it’s nearly there. It’s a rock.",
          once: "Tap-tap-BEEP. Reed insists the beep came in a beat early.",
          again: "Always gets a drumroll. We take turns on cymbals.",
        },
        echo: {
          clue: "A stone desk. A mountain of paperwork. Also stone.",
          pending: "Application received. Expect a reply within ten thousand years.",
          once: "Granted the device a patent. Rejected its bedside manner.",
          again: "Files her own Form 7-B now. It weighs forty kilos.",
        },
        doc: {
          clue: "The lights go out every time the clock strikes.",
          pending: "Says he’ll have had it done last week. We’re checking.",
          once: "Asked how much lightning it would take to run the exam backwards.",
          again: "Turns up before we’ve even picked him up. Won’t say how.",
        },
        buff: {
          clue: "There’s a dent in the jukebox. Fist-sized.",
          pending: "Won’t go in without his gang. His gang won’t go in.",
          once: "Lab 4 found one soft spot. It was under the hair gel.",
          again: "Back at the diner, he tells the guys he won. Every time.",
        },
        marvin: {
          clue: "There’s a snare drum in the trunk. It’s snoring.",
          pending: "Says his hand still hurts. We explained it isn’t the hand.",
          once: "Heard the squeak. Asked if we could do it again in B-flat.",
          again: "Insists on a sound check. The nurse has to sing the high part.",
        },
        rodney: {
          clue: "A trail of footprints. All heading away from danger.",
          pending: "Bravely fled the waiting room. Twice.",
          once: "Knighted the instrument. Now his squire has to polish it.",
          again: "Arrives at a gallop. We just hold the door open.",
        },
        black_knight: {
          clue: "The armour snores. Or it needs oiling.",
          pending: "Refuses to admit he’s been caught. Offers us a draw.",
          once: "The tip bounced off his armour. He demanded a rematch.",
          again: "We count the dents before and after. He calls them medals.",
        },
        tom_enchanter: {
          clue: "A singed hat is hovering over the tower.",
          pending: "He set fire to the form. And the spare.",
          once: "Suggested we try the rabbit first. The rabbit kept the equipment.",
          again: "Arrives in a puff of smoke. We meet him with a bucket.",
        },
        forester: {
          clue: "Someone’s taking notes at the edge of the crater.",
          pending: "Insists on a control group. The control group has left town.",
          once: "His editor wants to know why the instrument gets co-author credit.",
          again: "Keeps repeating the experiment. We’re starting to feel like lab rats.",
        },
        van_bell: {
          clue: "The sky’s putting on a double feature.",
          pending: "Wants top billing. Even on the consent form.",
          once: "Wore her 3D glasses. Said the special effects looked cheap.",
          again: "She’s seen all the sequels. Says the first one was scarier.",
        },
        collier: {
          clue: "Someone’s left the church doors open. Just in case.",
          pending: "Asked for a moment of prayer first. It’s been four days.",
          once: "Waved a white flag at the instrument. Then invited it to church.",
          again: "Turns the other cheek. Every time.",
        },
        artie: {
          clue: "One last cup before the end of the world.",
          pending: "Lying in front of the door in his dressing gown. In protest.",
          once: "Tried to heat his tea with the equipment. Lab 4 confiscated his mug.",
          again: "Brings his own towel. Refuses to lend it. Sensible.",
        },
        penny: {
          clue: "A cardboard sign on the bench reads ‘ANY PLANET’.",
          pending: "Running late. Her lift dropped her on the wrong moon.",
          once: "Hitched a lift off the exam table. Got as far as the door.",
          again: "Lab 4 gets two words in her guide. ‘Bring trousers.’",
        },
        moe: {
          clue: "Somewhere in the building, a desk is sighing.",
          pending: "We asked him to wait. ‘It’s what I was built for.’",
          once: "His review runs to four hundred pages of ‘I told you so’.",
          again: "Sighs on arrival. Sighs on departure. Calls this progress.",
        },
      } satisfies Record<Human, SpecimenNotes>,
      capturedVia: 'Captured via',
      outdoorCapture: 'Outdoor beam-up',
      firstLogged: 'First filed',
      reportCount: 'Report #{n} · ×{count}',
      workOrderLabel: 'Work order',
      entries: {
        // v4 Birch Lane
        mabel: { name: "Baker Mabel", age: "55", height: "5′4″ · 163 cm", weight: "157 lb · 71 kg", desc: "Bakes a breakfast roll for Larry from the laundromat every morning. He has never been awake to collect it." },
        nora: { name: "Nora Finch", age: "46", height: "5′6″ · 168 cm", weight: "161 lb · 73 kg", desc: "Sorts her key list by the door each key ought to open. There’s a column for surprises." },
        len: { name: "Len Briggs", age: "62", height: "5′10″ · 177 cm", weight: "179 lb · 81 kg", desc: "Has borrowed the Hendersons’ tools for so long he calls it ‘storage’. They’re too polite to ask." },
        doyle: {
          name: 'Farmer Doyle',
          age: '58',
          height: '6′1″ · 185 cm',
          weight: '238 lb · 108 kg',
          desc: "Sleeps at 95 decibels and snores straight through tractor beams. Rated his abduction 'quieter than the tractor'.",
        },
        larry: {
          name: 'Laundromat Larry',
          age: '34',
          height: '5′10″ · 178 cm',
          weight: '168 lb · 76 kg',
          desc: "Six years on the night shift without once seeing a spin cycle finish. Listed the medical bay as his second bedroom.",
        },
        dave: {
          name: 'Dentist Dave',
          age: '44',
          height: '5′11″ · 180 cm',
          weight: '154 lb · 70 kg',
          desc: "Told our medical bay to 'open wide' while still unconscious. Still billed the Bureau for a routine check-up.",
        },
        barb: {
          name: 'Coach Barb',
          age: '52',
          height: '5′7″ · 170 cm',
          weight: '174 lb · 79 kg',
          desc: 'Bench-presses interns in her sleep. Blew her whistle during debrief and got three alien flight crews doing burpees.',
        },
        gary: {
          name: 'Gary',
          age: '47',
          height: '5′9″ · 175 cm',
          weight: '192 lb · 87 kg',
          desc: 'Head of a one-man Neighbourhood Watch. Wears tinfoil to block alien mind rays; forgot it does nothing against a beam.',
        },
        nigel: {
          name: 'Night Guard Nigel',
          age: '63',
          height: '5′8″ · 173 cm',
          weight: '181 lb · 82 kg',
          desc: 'Guarded Grimsby Museum for thirty years, mostly from behind his eyelids. Mistook our mothership for the new space wing.',
        },
        kev: {
          name: 'DJ Kev',
          age: '26',
          height: '5′10″ · 178 cm',
          weight: '159 lb · 72 kg',
          desc: "Swears he's huge on the club circuit; both of his fans agree. Tried to sample our tractor beam hum for a remix.",
        },
        mayor: {
          name: 'Mayor Whitlock',
          age: '61',
          height: '5′9″ · 175 cm',
          weight: '216 lb · 98 kg',
          desc: 'Elected official with a wind-tunnel-tested toupee. Slept through the whole abduction—still livelier than his council meetings.',
        },
        bubbles: {
          name: 'Bubbles',
          age: '14',
          height: '8′2″ · 248 cm',
          weight: '419 lb · 190 kg',
          desc: 'Bottlenose dolphin who sleeps one hemisphere at a time. Outsmarted Lab 4 during debrief and negotiated her own parking ring.',
        },
        pete: {
          name: 'Harbourmaster Pete',
          age: '67',
          height: '5′11″ · 180 cm',
          weight: '205 lb · 93 kg',
          desc: "Runs Barnacle Bay's lighthouse on industrial-strength tea and pure stubbornness. Logged our saucer as 'rude weather'.",
        },
        sal: {
          name: 'Sal',
          age: '49',
          height: '5′5″ · 165 cm',
          weight: '139 lb · 63 kg',
          desc: 'Fish-market accountant who audits in her sleep. Invoiced the Bureau for emotional distress and two missing paperclips.',
        },
        hank: {
          name: 'Hank',
          age: '54',
          height: '5′10″ · 178 cm',
          weight: '209 lb · 95 kg',
          desc: "Fasted all day and chugged four litres of prep drink just to get probed. Left our beam four stars for 'shorter queues'.",
        },
        osei: {
          name: 'Dr. Osei',
          age: '39',
          height: '5′7″ · 170 cm',
          weight: '143 lb · 65 kg',
          desc: "Thirty-two hours on call and running on coffee thick enough to stand a spoon in. Called our brass probe 'a bit vintage'.",
        },
        pemberton: {
          name: 'Mr. Pemberton',
          age: '71',
          height: '5′9″ · 175 cm',
          weight: '165 lb · 75 kg',
          desc: 'So cheerfully sedated he thanked the tractor beam for the lovely lift. Left four stars and zero dignity complaints.',
        },
        sterling: {
          name: 'Captain Sterling',
          age: '56',
          height: '6′0″ · 183 cm',
          weight: '203 lb · 92 kg',
          desc: "Commands a luxury cruise ship from his hammock. Nobody noticed he was gone for six hours: the ship's cat was steering.",
        },
        marco: {
          name: 'Chef Marco',
          age: '43',
          height: '5′8″ · 173 cm',
          weight: '196 lb · 89 kg',
          desc: "Fiercely proud of his soufflés and his three-foot pepper mill. Demanded to know if our saucer's hold was properly seasoned.",
        },
        greg: {
          name: 'Greg',
          age: '46',
          height: '5′10″ · 178 cm',
          weight: '223 lb · 101 kg',
          desc: "All-inclusive tourist who wore a lime mankini to the captain's table. Asked whether the probing came with free buffet access.",
        },
        flint: {
          name: 'Flint',
          age: '19',
          height: '4′9″ · 145 cm',
          weight: '148 lb · 67 kg',
          desc: 'Prehistoric innovator who picked up a bone, threw it, and immediately asked about royalties. Still waiting on his parking ring.',
        },
        reed: {
          name: 'Reed',
          age: '22',
          height: '4′7″ · 140 cm',
          weight: '134 lb · 61 kg',
          desc: 'Prehistoric percussionist obsessed with dramatic drumrolls. Refused to rise up the beam until someone gave him a proper cue.',
        },
        echo: {
          name: 'Echo',
          age: '24',
          height: '4′6″ · 137 cm',
          weight: '126 lb · 57 kg',
          desc: 'Prehistoric patent clerk with stone spectacles and ruthless paperwork. Tried to trademark our tractor beam before breakfast.',
        },
        // v4 1122
        rodney: {
          name: "Sir Rodney the Not-Quite-So-Brave",
          age: "32",
          height: "5′8″ · 173 cm",
          weight: "157 lb · 71 kg",
          desc: "Rides into battle on his squire. The squire does the hoofbeats too.",
        },
        black_knight: {
          name: "The Black Knight",
          age: "41",
          height: "6′2″ · 188 cm",
          weight: "201 lb · 91 kg",
          desc: "His armour is held on by pride. We found the spare fasteners unopened.",
        },
        tom_enchanter: {
          name: "Tom the Enchanter",
          age: "56",
          height: "5′7″ · 169 cm",
          weight: "163 lb · 74 kg",
          desc: "Insisted on lighting his own birthday candles. We held it outdoors.",
        },
        // v4 1953
        forester: { name: "Clive Forester", age: "38", height: "5′11″ · 181 cm", weight: "174 lb · 79 kg", desc: "Published the first scientific paper to ask a meteor what the hell it wanted." },
        van_bell: { name: "Sylvie Van Bell", age: "29", height: "5′5″ · 164 cm", weight: "128 lb · 58 kg", desc: "Got the whole drive-in to leave. Had to promise the invasion would wait until after the credits." },
        collier: { name: "Pastor Matt Collier", age: "57", height: "5′9″ · 176 cm", weight: "183 lb · 83 kg", desc: "Offered sanctuary to the whole town. The congregation arrived with popcorn." },
        doc: {
          name: 'Doc',
          age: '65',
          height: '6′1″ · 185 cm',
          weight: '172 lb · 78 kg',
          desc: 'Wired a whole clock tower to catch a lightning bolt without a single Bureau permit. Tried to sketch our engine in his sleep.',
        },
        buff: {
          name: 'Buff Tanner',
          age: '18',
          height: '6′2″ · 188 cm',
          weight: '214 lb · 97 kg',
          desc: '1955 diner bully with a bulletproof pompadour and a deep hatred of manure trucks. Swung at the tractor beam and missed.',
        },
        // v4 2199
        artie: {
          name: "Artie Duvet",
          age: "39",
          height: "5′10″ · 178 cm",
          weight: "161 lb · 73 kg",
          desc: "Asked our machine for tea. Got something almost, but not quite, entirely unlike tea.",
        },
        penny: {
          name: "Penny Thumb",
          age: "33",
          height: "5′7″ · 170 cm",
          weight: "143 lb · 65 kg",
          desc: "Hitchhiked to her own driving test. The examiner made her get out and walk back.",
        },
        moe: {
          name: "Moe Dread",
          age: "16",
          height: "5′5″ · 165 cm",
          weight: "229 lb · 104 kg",
          desc: "His off switch is labelled NOT NOW. It is the only part of the manual he agrees with.",
        },
        marvin: {
          name: 'Marvin Cherry',
          age: '29',
          height: '5′10″ · 178 cm',
          weight: '163 lb · 74 kg',
          desc: "Bandleader who hurt his hand and slept through his own prom gig in a car trunk. Woke up phoning his cousin about a new sound.",
        },
      } satisfies Record<string, { name: string; age: string; height: string; weight: string; desc: string }>,
      // v4 specimen repeats
      abductedCount: 'Abducted ×{count}',
      probedStampCount: 'PROBED ×{count}',
      addendum3: 'ADDENDUM · 3RD VISIT',
      addendum10: 'ADDENDUM · 10TH VISIT',
      repeats: {
        // v4 Birch Lane
        mabel: { at3: "Brought her own oven gloves to the lab. Says ours are for amateurs.", at10: "Tried our complimentary biscuit. Sent it back. Called it a cracker with ambitions." },
        nora: { at3: "Took the spare saucer key home for safekeeping. She says it’s on the list. She won’t say which list.", at10: "Found out the fern was plastic. Watered it anyway, out of respect." },
        len: { at3: "Serviced the saucer while in the hold. It now has a bell. Nobody knows where he got the bell.", at10: "Fitted the saucer with stabilisers. Now it turns like a pram." },
        doyle: {
          at3: "Tucks his prize marrow under one arm at bedtime now so the saucer won't leave it behind.",
          at10: "Lines the farm with half-full glasses of water and sleeps with a baseball bat. Still hasn't hit us.",
        },
        larry: {
          at3: "Two agents in black suits flashed a memory pen at him. Larry just yawned and asked for coins.",
          at10: "Lists the Bureau as his emergency contact. And his laundry service.",
        },
        dave: {
          at3: "Flosses twice before bed now and leaves free travel toothbrushes on his chest for the crew.",
          at10: "Spotted a metallic alien implant in his neck on a dental X-ray. Admired the work and left it in.",
        },
        barb: {
          at3: "Punched a cargo crate in her sleep yelling \"Welcome to Earth!\" Lab 4 now wears helmets around her.",
          at10: "Bent the brass thermometer in one hand to show us her grip. Lab 4 switched to titanium.",
        },
        gary: {
          at3: "Pinned an \"I WANT TO BELIEVE\" poster over his bench, then crossed out \"WANT TO\" in thick red ink.",
          at10: "Now on local TV with wild hair and wide hands: \"I'm not saying it's aliens, but… it's aliens.\"",
        },
        nigel: {
          at3: "Moved his desk to the museum basement and files every odd night under \"X\". Calls himself Agent Nigel.",
          at10: "Built a \"1947 Roswell Weather Balloon\" display from foil and duct tape. It's now the museum's star.",
        },
        kev: {
          at3: "Dropped a club remix of the five-note Close Encounters tune. Both fans wept; the sky didn't reply.",
          at10: "His 3 AM set now opens with a yodelling track. Three Martians in the crowd screamed \"Ack ack!\" and fled.",
        },
        mayor: {
          at3: "Rehearses a speech in case we say \"Take me to your leader\". Nobody has told him our leader is Vrell, and Vrell does not take meetings.",
          at10: "Opens every council meeting by asking if anyone is from another planet. One hand goes up. It's Gary.", // v0.2 season review (Neon): X-Files cap (S15)
        },
        bubbles: {
          at3: "Bubbles taught the sea lion to clap twice. On the second clap, Bubbles backflips into the beam.",
          at10: "Speaks to Lab 4 in giant floating ink circles. Linguists took a week to read: \"Fresher sardines.\"",
        },
        pete: {
          at3: "Puts the kettle on at 2 AM sharp and sets out two chipped mugs—one for him, one for \"rude weather\".",
          at10: "His lighthouse blinks \"RUDE WEATHER\" in Morse whenever we pass. Ferries flash back \"NIGHT, PETE\".", // v0.2 season review (Neon): X-Files cap (S15)
        },
        sal: {
          at3: "Taped \"COUNT TWICE\" over the petty cash tin, aimed at Kipper the cat and glowing night visitors.", // v0.2 season review (Neon): X-Files cap (S15)
          at10: "Put the Bureau on a monthly retainer. Night rate applies. We’ve never seen the day rate.",
        },
        hank: {
          at3: "Brings a camp chair to the clinic roof now, clutching ticket 347 and a chilled lemon prep jug.",
          at10: "Swears our visits keep him as regular as clockwork. Cancelled the clinic and gave us five stars.",
        },
        osei: {
          at3: "Grades our interns' probe technique in her sleep and annotates the 1953 brass thermometer.",
          at10: "Logs our visits as continuing professional development. Claims the hours.", // v0.2 season review (Neon): X-Files cap (S15)
        },
        pemberton: {
          at3: "Wears his best grippy socks to bed and clips a thank-you note to his gown whenever the ceiling glows.",
          at10: "Points a glowing finger at the ward payphone and sighs, \"Pemberton phone home.\" Staff blame sedation.",
        },
        sterling: {
          at3: "Yawns \"Beam me up, Scotty\" from his hammock whenever our green light hits. Zib stopped correcting him.",
          at10: "Taught Anchovy to ring the ship's bell at the first sign of a saucer. Anchovy now rings it for dinner.",
        },
        marco: {
          at3: "Tucks his giant pepper mill under the duvet now, ready to fix our galley's \"tragic lack of butter\".",
          at10: "Sculpted a three-foot mountain of mashed potatoes and wept, \"This means something.\" Guests got soup.",
        },
        greg: {
          at3: "Something tried to burst out of his chest at dinner. Just buffet shrimp, yet the whole room bolted.",
          at10: "Treats Lab 4 like a cruise spa. Brings cucumber slices, asks for hot stones and never tips.",
        },
        flint: {
          at3: "Tosses his femur straight up at passing saucers, pointing at the sky for a free lift and royalties.",
          at10: "Warns his troop never to look straight at a cloud that never moves. Every time he peeks, up he goes.",
        },
        reed: {
          at3: "Shushes the whole valley and cues a mammoth-drum intro the second our saucer shadow hits his ridge.",
          at10: "Formed a cave-drum quartet inspired by our beam's hum. Patent Valley filed its first noise complaint.",
        },
        echo: {
          at3: "Chiselled a \"DO NOT BEAM WITHOUT INITIALS\" sign and props it beside her stone pillow every dusk.",
          at10: "Issued a cease-and-desist on gravity itself; Legal spent three hours arguing with a stone tablet.",
        },
        // v4 1122
        rodney: {
          at3: "Asked the beam to carry him backwards so he could claim he was advancing.",
          at10: "Commissioned a victory song. The minstrels keep adding verses about the running away.",
        },
        black_knight: {
          at3: "Declared the cargo bay a bridge. Nobody has crossed it since.",
          at10: "Asked for his armour back by weight. Swears we still owe him an elbow.",
        },
        tom_enchanter: {
          at3: "Warned the intake nurse about the rabbit. Showed her the size of the teeth with his hands.",
          at10: "Points at the canteen and whispers ‘Look at the bones!’ It’s chicken night.",
        },
        // v4 1953
        forester: { at3: "Brought a handkerchief to his intake interview. It was for us.", at10: "Asked the meteor for a second sample. It closed the lid." },
        van_bell: { at3: "Screamed when she saw the probe. Screamed again when she saw the form.", at10: "Put the saucers in the back row. Then had to tell them to stop steaming up the windows." },
        collier: { at3: "Blessed our probe. Lab 4 says it’s never worked better.", at10: "Put a collection plate under the hole in the roof. We paid half. He thanked the Martians." },
        doc: {
          at3: "Taped three kitchen timers to his coat to measure our tractor beam's exact gigawatt draw on lift-off.",
          at10: "Lost a whole year between visits—just scribbled \"temporal drift\" and blamed the courthouse lightning.",
        },
        buff: {
          at3: "Tucks a pocket comb in his leather jacket before napping so he can fix his pompadour mid-beam.",
          at10: "After ten visits he sits on a doughnut cushion at Lyle’s. Blames varsity football.",
        },
        // v4 2199
        artie: { at3: "Complained that the demolition fleet parked on his rhubarb. The fleet replied. In verse.", at10: "Still in the dressing gown. Says he’ll change when the universe makes sense." },
        penny: { at3: "Gave our saucer two stars. One for the lift, one for not crashing.", at10: "Thumbs a lift off every saucer that passes. Ours has started taking the long way round." },
        moe: { at3: "Filed a noise complaint against his own reboot chime. Refuses to meet with the accused.", at10: "“I live at this desk. They still make me book it.”" },
        marvin: {
          at3: "Keeps a spare amp and velvet cushion in his car trunk, treating every abduction like a tour bus.",
          at10: "Tuned his cherry guitar to our beam's hum. Half the prom floated two inches off the gym floor.",
        },
      } satisfies Record<string, { at3: string; at10: string }>,
    },
    town: {
      subtitle: 'Field Detours Annex · Warehouse 4B',
      logged: '{n} / {max} LOGGED',
      complete: '{n} / {max} COMPLETE!',
      remaining: { one: '{n} still out in town', other: '{n} still out in town' },
      allLogged: 'All town detours logged!',
      emptyHint: 'Hover over mint glints in town',
      tapHint: 'Tap any find to inspect',
      exhibitNo: 'FIELD FIND #{num}',
      unfiledBadge: 'UNFILED FIND',
      foundIn: 'Found in',
      stillInTown: 'Still out in town — hover to collect',
      // v4 L9 1955: the time car can't be hovered; it has to be caught on its run
      stillRacing: 'Still racing for the clock — catch it before 10:04',
      unfiledDetail: '{hint} Hover slowly over the mint glint during Work Order #{num} to bring it aboard.',
      memoHintFallback: 'Shift memo mentions "{hint}".',
      descriptions: {
        // v4 Birch Lane
        cherry_pie: "Its steam curled into a little finger and beckoned. Zib followed it by the nose.",
        garden_gnome: "Holds a fishing rod over a pond that was filled in years ago. Still hopeful.",
        // v4 L9 1955
        // v4 1122
        shrubbery: "The knights wanted a nice one. Not too expensive. The beam took it for free.",
        // v4 1953
        tripod_leg: "Grandpa Doyle put it under a coop. For years it was the only working part of our 1953 tripod.",
        // v4 2199
        bypass_towel: "The most useful thing a traveller can carry. Zib has used it as a cape, a pillow and a white flag. All tonight.",
        time_car: 'Brushed stainless coupe with gull-wing doors, scorched tyres and zero permits. Management hid the keys. Zib must never reach 88.',
        slipper_flyer: 'Photocopied in frantic Comic Sans with one tear-off tab already missing. Whoever took that number is about to be very disappointed.',
        astronomer: 'Spent twelve years aiming a dish at deep space; got beamed up mid-sip of cocoa. Asked if we could drop him off at Mars.',
        saucer_photo: 'Out of focus, tilted twenty degrees, and somehow still clearer than every UFO tabloid since 1947. Legal paid cash to bury the negatives.',
        obelisk_crate: 'Forward to SS Buffet Royale. Even the packing straw gets its own theme music.',
        defibrillator: 'Swiped off a hospital crash cart and labelled "IT\'S ALIVE!" in red marker. The mechanics swear it jump-started a dead saucer.',
        shrimp_tower: 'Three tiers of all-you-can-eat crustacean arrogance on crushed ice. Zib claims it jumped into the tractor beam of its own free will.',
        krix: "Our infamous ex-intern, still clutching that toaster. Insists a shiny black appliance counts as alien technology.",
      } satisfies Record<string, string>,
      statuses: {
        // v4 Birch Lane
        cherry_pie: "Half eaten. Vrell denies everything. There’s cherry on his clipboard.",
        garden_gnome: "On holiday at last.",
        // v4 L9 1955
        // v4 1122
        shrubbery: "Repotted · Nicer than the Hendersons’ hedge. Don’t tell them.",
        // v4 1953
        tripod_leg: "The Bureau now fields one bipod. It leans on things.",
        // v4 2199
        bypass_towel: "Standard issue. Laundering optional.",
        time_car: "Impounded · Capped at 87 mph",
        slipper_flyer: "Pinned to Vrell's corkboard",
        astronomer: 'Debriefed; refuses to leave',
        saucer_photo: 'Redacted · Eyes Only',
        obelisk_crate: 'Impounded · Empty, still humming',
        defibrillator: 'Charged · Rubber gloves only',
        shrimp_tower: 'Refrigerated, under protest',
        krix: 'Under HR review',
      } satisfies Record<string, string>,
      hints: {
        // v4 Birch Lane
        cherry_pie: "Cooling on the bakery’s back windowsill.",
        garden_gnome: "By Len’s east drive. Bring a passport.",
        // v4 L9 1955
        // v4 1122
        shrubbery: "The loudest voices on the west bank want a little greenery.",
        // v4 1953
        tripod_leg: "Look under the coop in the west farmyard.",
        // v4 2199
        bypass_towel: "On the west harbour rack.",
        time_car: "Check the shift memo for an unlicensed gull-wing coupe racing the clock tower before 10:04.",
        slipper_flyer: 'The shift memo mentions a desperate missing-footwear notice near the laundromat.',
        astronomer: 'Check the shift memo: someone in suburbia set up an optimistic backyard dish.',
        saucer_photo: 'The memo warns that Mrs. Pruitt left an unflattering snapshot somewhere downtown.',
        obelisk_crate: 'The shift memo flags an unaccounted cargo crate waiting somewhere along the harbour.',
        defibrillator: 'The shift memo hints at a stray piece of shocking clinic gear left outside.',
        shrimp_tower: 'Read the shift memo: Vrell gave one very specific buffet order on deck.',
        krix: 'The memo whispers about a rogue ex-intern with a small kitchen appliance on the ridge.',
      } satisfies Record<string, string>,
    },
    descriptions: {
      // v4 Birch Lane
      "sourdough starter": "Mabel’s oldest employee. Fed twice a day, never paid. Zib says they relate.",
      "kitchen timer": "Goes off at four and wakes the whole street. Except Mabel. The street has asked us to keep it.",
      "house-sitting checklist": "Bring the bins in. If Gary drops by, pretend to be on the phone.",
      "magnetic parts dish": "Contains one screw. The household is waiting to find out what wobbles.",
      "bicycle bell": "The only thing in Len’s workshop that belongs to Len. He thinks.",
      "biscuit tin": "Contains bolts. The tin marked BOLTS contains biscuits. Len says the system works.",
      // v4 L9 1955
      // v4 1122
      "coconut halves": "Nobody can explain how these got to England. The swallow refuses to comment.",
      "stuffed swallow": "Unladen. African or European? The taxidermist charged both rates.",
      "black knight’s arm": "Spare. He says he has another one somewhere. He said that last time.",
      "black knight’s shield": "NONE SHALL PASS on the front. OPENING HOURS on the back.",
      "holy hand grenade": "Count to three. Five is right out. Zib counted to five. The hold has a skylight now.",
      "enchanter’s horns": "Ram’s horns on a skullcap. Slightly singed. Everything Tom owns is slightly singed.",
      "spare flex capacitor": "Three blinking tubes wired inside a metal box. Makes time travel possible—and voids every warranty in the galaxy.",
      "yellow hazmat suit": "Blinding canary vinyl with a hairdryer holster. Officially listed in Earth folklore as \"typical Martian evening wear\".",
      // v4 1953
      "meteor fragment": "The biggest thing ever to hit Grimsby. The drive-in billed it as a coming attraction.",
      "three-colour martian lens": "Red means stop. Green means go. Blue means it’s already behind you.",
      "drive-in programme": "The bill promised an invasion. The audience asked for a refund when it actually arrived.",
      "invasion reel": "The last reel. The Martians lose to germs. Vrell won’t let us show it at the Bureau.",
      "white truce flag": "Pastor Matt waved it at ‘the Martians’. We’re not from Mars. We waved back anyway. With the heat ray.",
      "church bell clapper": "Rang all night. Half the crew thought it was last orders.",
      "red puffy vest": "Quilted crimson waistcoat from thirty years in the future. Every 1955 local assumed its owner fell off a boat.",
      // v4 2199
      "bowl of petunias": "Fell from a great height. Its only comment: “Oh no, not again.”",
      "spare dressing gown": "Artie’s formal one. Identical to the other, but he’s ironed the belt.",
      "ear fish": "Fits in one ear. Zib tried it at a recital. It translated three stanzas as ‘Move your car.’",
      "electronic travel guide": "Grimsby’s entry reads, in full: “Mostly harmless.” The author was trying to leave when she wrote it.",
      "complaint stamp": "Worn smooth on the side that says RECEIVED. The reply side is pristine.",
      "answer display": "It displays 42. The customer is expected to supply the question.",
      "retro skateboard": "Purple-and-yellow plank stripped off a crate scooter. Four steel wheels, zero brakes, and a 1955 diner receipt stuck to the deck.",
      "cherry electric guitar": "Semi-hollow 1950s beauty with a singed pickup. Played so loud at prom it briefly cracked the space-time continuum.",
      "clock-tower flyer": "Reads \"SAVE THE CLOCK TOWER!\" in bold 1955 ink. Someone wrote a frantic phone number and \"10:04 PM\" on the back.",
      // L1 Doyle Farm
      slipper: 'Left foot only. Somewhere in Grimsby, one very stubborn farmer is hopping to the barn.',
      'prize marrow': 'Eleven pounds of village envy. Doyle whispers sweet nothings to it; Lab 4 refuses to touch it.',
      // L2 Spin City
      'odd sock': 'The great laundromat mystery, solved. Warehouse 4 holds 40,000 singles and not one match.',
      'heart-print boxers': 'Tumble-dried to a romantic crisp. Larry calls them his lucky pair; the stats disagree.',
      // L3 Maple Court
      'orthodontic slipper': "Fitted with tiny braces and a retainer bill. Even Dave's footwear gets a six-month check-up.",
      'demo dentures': 'Oversized clinic chompers. They still snap shut whenever an intern reaches past them.',
      'team-issued slipper': 'Number 9, non-slip sole, smells faintly of half-time pep talks and locker-room spray.',
      "coach's whistle": 'One sharp blast in the hangar and three alien flight crews dropped for twenty push-ups.',
      'neighbourhood watch mug': 'Reads "I SAW SOMETHING" in bold. Beamed up right under Gary\'s own security camera.',
      'tinfoil hat': 'Hand-crimped for maximum paranoia. Blocks mind rays, boosts FM radio, zero protection against beams.',
      // L4 Grimsby City Centre
      'fossilized coffee': "Older than half the museum's Mesozoic wing. Lab 4 uses a chisel to take samples.",
      'UFO snow globe': 'Unlicensed Bureau merch from the gift shop. Shake it for glitter and a cease-and-desist.',
      'limited-edition DJ mug': 'Number 1 of 1. Keeps lukewarm energy drink at the exact temperature of a 3 AM club floor.',
      '12-inch remix': "Kev swears it's a full twelve inches of pure bass. Accounting measured; Accounting disagrees.",
      'municipal mug': 'Expensed as "civic infrastructure". Somehow the most productive object in City Hall.',
      'mayoral toupee': 'Aerodynamic auburn weave. Tested in our wind tunnel; refused to budge up to Mach 2.',
      // L5 Barnacle Bay
      'sardine tin': 'Pried open with suspiciously neat flipper-work. Licked clean, then filed as evidence.',
      'rubber duck': "Bubbles the dolphin's bath-time confidant. Squeaks louder than our hull-breach alarm.",
      'harbourmaster mug': "Salt-crusted stoneware that survives force-nine gales and Pete's industrial-strength tea.",
      'ship in a bottle': 'Nine years of tweezers and swearing. We beamed it out faster than Pete got the mast in.',
      'accounts mug': "Sal's bookkeeping mug. She already billed the Bureau for wear, tear and emotional distress.",
      'petty cash tin': 'Fourteen quid, two paperclips and a stern IOU signed with a paw print by Kipper the dock cat.',
      // L6 St. Mildred's General
      'jug of prep drink': 'Four litres of lemon clinic prep juice. Our engineers reclassified it as rocket fuel.',
      'silver butt plug': "Seized in Internal Affairs. Flared base, mirror polish, and it still didn't pass our probe standards.",
      'on-call coffee': 'Darker than deep space, thick enough to hold a spoon upright. Handle with lead gloves.',
      'inflated rubber glove': 'Five-fingered night-shift mascot with a Sharpie grin. Morale in the hold jumped 14%.',
      'hospital sock': 'Treaded on both sides for peak hallway traction. Zero style, maximum dignity loss.',
      bedpan: "Brushed steel, suspiciously gleaming. Zib wore it as a Viking helmet; HR said no.",
      // L7 SS Buffet Royale
      'blue heart pendant': "Souvenir-deck enamel on a gold-ish chain. Please don't toss it overboard; Accounting is watching.",
      "captain's log": 'A literal timber log with a brass plaque. Stardate 47634.4; splinters very real.',
      'chocolate éclair': 'Stasis-sealed to preserve the glaze. Only two bite marks—Zib blames turbulence.',
      'giant pepper mill': 'Three feet of walnut-turned intimidation. Say when, or spend eternity sneezing.',
      'complimentary towel swan': 'Origami terrycloth that survived re-entry. Greg has already asked for it back.',
      'lime mankini': 'Radioactive-lime sling stored behind double blast glass. Very nice—from two parsecs away.',
      // L8 Patent Valley
      'first-edition bone': "Humanity's very first tool—a heavy bone picked up by an ape. Security immediately filed it as an unlicensed weapon.",
    } satisfies Record<string, string>,
  },
  // v4 films: the Season 1 story films (src/ui/films.ts, docs/story/films.md)
  films: {
    skip: 'Skip',
    watch: 'Roll the film',
    replay: 'Watch film',
    loading: 'Loading film…',
    tap: 'Tap to continue',
    quote: { open: '“', close: '”' },
    speakers: { narration: 'Bureau file', vrell: 'Vrell', zib: 'Zib', krix: 'Krix', bubbles: 'Bubbles’ note' },
    opening: {
      title: 'The Opening',
      sub: 'Season 1 · Route 9, tonight',
      lines: {
        incident: 'Last quarter’s intern. Routine pickup. He glanced at his watch.',
        zap: 'The saucer hit a power line. The beam cut out. A neighbour took a photo.',
        fired: 'Vrell fired him. Someone else snapped him up before the ink dried.',
        arrives: 'Enter Zib. Works for free. Glowing reference from Mum.',
        keys: 'Here are the keys. That bandage is load-bearing. Leave it alone.',
        launch: 'Route 9. One sleeping farmer. Watch out for the dog, Zib.',
      },
    },
    probation: {
      title: 'Off Probation',
      sub: 'Season 1 · Birch Lane, next',
      lines: {
        hold: 'Second shift. One night clerk. Forty socks. Not a single pair.',
        nothing_to_stamp: 'You passed. And I’d set aside a whole display case for you.',
        tube: 'Head Office read the report. They want three sleepers tonight.',
        lanyard: 'A real lanyard! Does it have to say TEMPORARY on both sides?',
        two_calls_first: 'The baker first, then two neighbours. This is for real.',
        birch_lane: 'Birch Lane. Mind the porch lights. Try the drill. Or don’t.',
      },
    },
    missing_exhibit: {
      title: 'The Missing Exhibit',
      sub: 'Season 1 · Barnacle Bay, next',
      lines: {
        front_page: 'Mrs. Pruitt, awake since 1994, got her photo on the front page. She bought every copy.',
        // v4 council R10 (Sol P3): no count, the film follows L4 on any save (a v1 save reached it after four orders)
        signature_line: 'I signed every last report. There goes my eye again.',
        except_one: 'Nigel’s ledger! The black rock’s crossed out. What’s that purple stamp?',
        out_the_back: 'An offshore firm took the rock. They knew Nigel sleeps on duty.',
        no_permit: 'That purple stamp was on the recruiter’s car. Follow the crate.',
        barnacle_bay: 'City Hall traced the crate to Barnacle Bay. Mind the lighthouse.',
      },
    },
    prior_art: {
      title: 'Prior Art',
      sub: 'Season 1 · Patent Valley, very early',
      lines: {
        jacket: 'The captain slept through the debrief. His jacket had more to say.',
        signature: 'The museum’s black rock. Same offshore firm. Signed by Krix.',
        racket: 'Krix sent the slab back in time. The apes want to patent our beam.',
        royalties: 'If they do, we owe them for every beam we’ve ever fired.',
        basement: 'The old time vault. Sealed since 1985. Not a word to Head Office.',
        three_million_years: 'Back three million years, kid. Be home before my coffee gets cold.',
      },
    },
    adequate: {
      title: 'Hired',
      sub: 'Season 1 · Temporal Dispatch',
      lines: {
        witnesses: 'Three million years old. Our star witnesses work for biscuits.',
        void: 'Echo threw out her own claim. The second biscuit helped.',
        bone_bill: 'Krix came for his share. OBELISK™ sent him the bill for the bone.',
        hand_it_over: 'Hand over the lanyard, Zib. It did say TEMPORARY.',
        hired: 'You’re on the payroll. Head Office said genius. I said adequate.',
        dial: 'Uh, Vrell? The dial’s humming. It says 1955.',
      },
    },
    outro: {
      title: 'The Parking Ring',
      sub: 'Season 1 · The end',
      lines: {
        order_void: 'Hyperspace bypass cancelled. Zib signed. Vrell countersigned.',
        bill: 'All that for one little town? Do you take toast?',
        vested: 'Vrell’s pension came through. Zib dated the form for him back in 1953.',
        later: 'I’ll file it under ‘Later’. Somebody has to sign your forms.',
      },
    },
  },

  // v0.2 helpers & bay (docs/GDD-15-helpers-and-saucer-bay.md)
  options: {
    button: 'Options',
    title: 'OPTIONS',
    subtitle: 'Bureau form 1-A: your preferences',
    sound: 'Sound',
    soundOn: 'On',
    soundOff: 'Muted',
    vibration: 'Vibration',
    vibrationOn: 'On',
    vibrationOff: 'Off',
    vibrationNone: 'Unavailable',
    language: 'Language',
    helpers: 'HELPERS',
    disclaimer: 'You can finish every shift without help. Need a hand? Turn on a helper. You can still earn every star, including Ghost.',
    on: 'ON',
    off: 'OFF',
    whereRoom: 'ROOMS',
    whereFlight: 'FLIGHT',
    shopNote: 'Gameplay upgrades are sold in the Beam Shop, from Work Orders.',
    // v4 unlocks (2026-11-29): preprod's opt-in testing switch (off on every load, never saved; C27)
    preprodOpenAll: 'Preprod: open all levels · {state}',
    list: {
      beam_dampener: { name: 'Beam Dampener', effect: 'Specimens swing about 30% less.' },
      hush_drive: { name: 'Hush Drive', effect: 'Wake meters fill 25% slower.' },
      snooze_ray: { name: 'Snooze Ray', effect: 'Once per abduction, a double-tap calms every sleeper.' }, // v4 council R8 (Neon): single-screen rooms too
      low_detection: { name: 'Lower Town Detection', effect: 'You have 50% more time to get out of sight.' },
    },
  },
  economyNote: {
    title: 'UPGRADES ARE HELPERS NOW',
    body: 'Memo from Vrell: the Bureau stopped selling gameplay upgrades. Your {glorbs} Glorbs are refunded, and these helpers are switched on in Options › Helpers: {names}.',
    // v4 council R9: at the Glorb cap nothing is credited, so the note drops the refund
    bodyNoRefund: 'Memo from Vrell: the Bureau stopped selling gameplay upgrades. These helpers are switched on in Options › Helpers: {names}.',
    ok: 'Got it',
    options: 'Open Options',
  },
  bay: {
    button: 'Saucer Bay',
    fromShop: 'Saucer Bay ›',
    title: 'SAUCER BAY',
    subtitle: 'Looks only. She flies exactly the same.',
    tabs: { paint: 'Paint', ornament: 'Ornament', trail: 'Trail' },
    buy: 'Buy · {price}',
    need: 'Need {price}',
    wear: 'Wear it',
    takeOff: 'Take it off',
    worn: 'WORN',
    owned: 'OWNED',
    stock: 'STOCK',
    noOrnament: 'Bare Hull',
    trailHint: 'Trails show at full speed.',
    items: {
      stock_paint: { name: 'Bureau Teal', desc: 'Standard issue. Smells faintly of form ink.' },
      moon_chrome: { name: 'Moonlight Chrome', desc: 'Polished until the moon got jealous.' },
      grape_soda: { name: 'Grape Soda', desc: 'Fizzy purple. Zero sugar, zero witnesses.' },
      arctic_frost: { name: 'Arctic Frost', desc: 'Pale as a sleeper who just saw us.' },
      racing_stripes: { name: 'Racing Stripes', desc: 'Two stripes, no extra speed. Vrell checked.' },
      cow_print: { name: 'Cow Print', desc: 'For when you want the cows to trust you.' },
      deep_space: { name: 'Deep Space', desc: 'A little bit of home, buffed to a shine.' },
      rubber_duck: { name: 'Rubber Duck', desc: 'Squeaks on every bump. Zib named it Admiral.' },
      fluffy_slipper: { name: 'Fluffy Slipper', desc: 'Left foot only. Someone in town is still looking.' },
      chrome_toaster: { name: 'Chrome Toaster', desc: 'Unplugged, for everyone\'s safety. Mostly decorative.' },
      tiny_monolith: { name: 'Tiny Monolith', desc: 'Apes nearby feel oddly inspired.' },
      stock_trail: { name: 'Mint Streaks', desc: 'The classic Bureau getaway.' },
      stardust: { name: 'Stardust', desc: 'Leaves a sparkle. Leaves no evidence.' },
      bubble_wake: { name: 'Bubble Wake', desc: 'Like a bath, but faster.' },
      lavender_ribbon: { name: 'Lavender Ribbon', desc: 'Very calming. For you, not for them.' },
    },
  },
  // ads (docs/guides/ads.md): the question, its Options entry and the report's notice. Raise NOTICE_VERSION
  // (src/ads/consent.ts) when what players agree to changes.
  ads: {
    button: 'Ads',
    title: 'Ads on Night Shift?',
    body: [
      'Ads help pay for this free game. If you accept, a full-screen ad may follow a shift report now and then.',
      'Playgama and its partners would store and read data on your device to show non-personalised ads, measure them, prevent fraud and improve their services. If you accept, a consent window comes next. Refuse there and you get no ads either.',
      'If you refuse, you get no ads and the same game. Your answer is kept for 6 months. Change it any time in Options.',
    ],
    more: 'Who gets what: privacy and ads',
    nowGranted: 'Current choice: accepted.',
    nowDenied: 'Current choice: refused.',
    refuse: 'Refuse',
    accept: 'Accept',
    notice: 'An ad may follow',
  },
};

export type Strings = typeof en;
