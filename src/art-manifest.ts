// Every art key the game may request, with its native size in logical px.
// Files live at public/art/<key>.svg. Code draws each sprite stretched into a
// rect of this size (or a size derived from it), so the art's viewBox MUST be
// exactly `0 0 w h`. Missing files are allowed: code falls back to primitives.

export interface ArtSpec {
  w: number;
  h: number;
}

export const ART: Record<string, ArtSpec> = {
  // ---- flight (top-down, seen from directly above; "up" in the image = north)
  'flight/saucer_top': { w: 160, h: 160 },
  'flight/entry_ring': { w: 120, h: 120 },
  'flight/ground_farm': { w: 540, h: 540 }, // seamless tile
  'flight/ground_town': { w: 540, h: 540 }, // seamless tile
  'flight/road_v': { w: 120, h: 540 }, // tiles vertically
  'flight/road_h': { w: 540, h: 120 }, // tiles horizontally
  'flight/dirt_road_v': { w: 120, h: 540 }, // farm track, tiles vertically (edges transparent)
  'flight/dirt_road_h': { w: 540, h: 120 }, // farm track, tiles horizontally
  'flight/farmhouse_top': { w: 260, h: 220 },
  'flight/barn_top': { w: 240, h: 260 },
  'flight/field_rows': { w: 300, h: 300 },
  'flight/tractor_top': { w: 90, h: 130 },
  'flight/tree_top': { w: 140, h: 140 },
  'flight/haybale_top': { w: 60, h: 60 },
  'flight/pickup_top': { w: 80, h: 150 }, // nose points up (north)
  'flight/dog_top': { w: 70, h: 70 }, // curled up asleep
  'flight/laundromat_top': { w: 300, h: 240 },
  'flight/diner_top': { w: 260, h: 220 },
  'flight/house_top': { w: 200, h: 180 },
  'flight/van_top': { w: 90, h: 170 }, // nose points up (north)
  'flight/streetlight_top': { w: 40, h: 40 },

  // ---- abduction rooms (side-on cutaway)
  'room/bg_bedroom': { w: 540, h: 960 },
  'room/bg_chimney': { w: 540, h: 960 },
  'room/bg_laundry': { w: 540, h: 960 },
  'room/exit_window': { w: 160, h: 200 },
  'room/exit_chimney_top': { w: 140, h: 120 },
  'room/exit_skylight': { w: 200, h: 80 },
  'room/exit_loading_door': { w: 180, h: 240 },
  'room/bed': { w: 300, h: 140 },
  'room/nightstand': { w: 90, h: 110 },
  'room/lamp': { w: 60, h: 90 },
  'room/hanging_plant': { w: 80, h: 140 },
  'room/portrait_cow': { w: 120, h: 100 },
  'room/fireplace': { w: 260, h: 220 },
  'room/pot_rack': { w: 220, h: 80 },
  'room/shelf': { w: 160, h: 24 },
  'room/cat_sleeping': { w: 90, h: 50 },
  'room/cat_awake': { w: 90, h: 70 },
  'room/fan_blade': { w: 220, h: 28 }, // one blade, hub end at left-middle
  'room/fan_hub': { w: 50, h: 50 },
  'room/washer': { w: 120, h: 130 },
  'room/sign_no_sleeping': { w: 200, h: 70 },
  'room/office_chair': { w: 110, h: 150 },
  'room/coffee_mug': { w: 30, h: 30 },
  'room/slipper': { w: 40, h: 20 },

  // ---- humans: ragdoll parts (side view). Limb parts are vertical, the joint
  // (shoulder / elbow / hip / knee) at top-centre, extending down. Torso: neck
  // at top-centre, hips at bottom-centre. Head: neck at bottom-centre.
  'human/doyle_head': { w: 70, h: 80 },
  'human/doyle_head_awake': { w: 70, h: 80 },
  'human/doyle_head_blink': { w: 70, h: 80 },
  'human/doyle_torso': { w: 80, h: 120 },
  'human/doyle_upper_arm': { w: 26, h: 60 },
  'human/doyle_lower_arm': { w: 24, h: 60 },
  'human/doyle_upper_leg': { w: 32, h: 70 },
  'human/doyle_lower_leg': { w: 30, h: 72 },
  'human/larry_head': { w: 70, h: 80 },
  'human/larry_head_awake': { w: 70, h: 80 },
  'human/larry_head_blink': { w: 70, h: 80 },
  'human/larry_torso': { w: 80, h: 120 },
  'human/larry_upper_arm': { w: 26, h: 60 },
  'human/larry_lower_arm': { w: 24, h: 60 },
  'human/larry_upper_leg': { w: 32, h: 70 },
  'human/larry_lower_leg': { w: 30, h: 72 },

  // ---- UI
  'ui/logo': { w: 480, h: 200 },
  'ui/vrell_portrait': { w: 200, h: 200 },
  'ui/vrell_blink': { w: 200, h: 200 },
  'ui/vrell_speaking': { w: 200, h: 200 },
  'ui/zib_portrait': { w: 200, h: 200 },
  'ui/stamp_delivered': { w: 240, h: 120 },
  'ui/stamp_failed': { w: 240, h: 120 },
  'ui/star_full': { w: 64, h: 64 },
  'ui/star_empty': { w: 64, h: 64 },
  'ui/glorb': { w: 48, h: 48 },
  'ui/dream_sheep': { w: 60, h: 50 },
  'ui/dream_sandwich': { w: 60, h: 50 },
  'ui/dream_taxform': { w: 60, h: 50 },
  'ui/zzz': { w: 40, h: 40 },
  'ui/upgrade_dampener': { w: 96, h: 96 },
  'ui/upgrade_hush': { w: 96, h: 96 },

  // =====================================================================
  // v2 "Deeper Shift" (docs/GDD-2-deeper.md). Sections below were listed up
  // front by the coordinator. Code owners may APPEND keys in their own marked
  // section at the end; never rename existing keys.
  // =====================================================================

  // ---- v2 flight: suburbia (L3) and downtown (L4)
  'flight/ground_suburb': { w: 540, h: 540 }, // seamless lawn/garden tile, low contrast
  'flight/ground_city': { w: 540, h: 540 }, // seamless pavement/plaza tile, low contrast
  'flight/house_suburb_a': { w: 200, h: 180 },
  'flight/house_suburb_b': { w: 220, h: 170 },
  'flight/house_suburb_c': { w: 180, h: 200 },
  'flight/dave_house_top': { w: 260, h: 220 }, // 2-storey; roof hatch + patio door (south) visible
  'flight/barb_house_top': { w: 260, h: 200 }, // bungalow; chimney + back door/dog flap (north) visible
  'flight/gary_house_top': { w: 300, h: 220 }, // house + big attached garage (skylight on garage roof, garage door south); CCTV signs
  'flight/pruitt_house_top': { w: 220, h: 190 }, // Mrs Pruitt's: one lit upstairs window (watcher sits here)
  'flight/pool_top': { w: 160, h: 100 },
  'flight/trampoline_top': { w: 90, h: 90 },
  'flight/sprinkler_top': { w: 40, h: 40 },
  'flight/porch_light_top': { w: 30, h: 30 }, // small wall lamp, seen from above (unlit)
  'flight/hedge_h': { w: 200, h: 40 },
  'flight/police_top': { w: 80, h: 150 }, // police cruiser, nose north, light bar on roof
  'flight/sedan_top': { w: 80, h: 150 },
  'flight/taxi_top': { w: 80, h: 150 },
  'flight/helicopter_top': { w: 200, h: 200 }, // body, nose north; rotor drawn separately
  'flight/helicopter_rotor': { w: 220, h: 220 }, // 2 blades, centred, semi-transparent blur
  'flight/museum_top': { w: 360, h: 280 }, // columns/pediment south; big glass skylight; loading bay east
  'flight/club_top': { w: 280, h: 240 }, // flat roof with vent fan; fire escape on west wall
  'flight/cityhall_top': { w: 340, h: 300 }, // dome or clock tower (round, north-east), elevator housing on roof
  'flight/highrise_a': { w: 240, h: 240 }, // flat roof: AC units, water tank
  'flight/highrise_b': { w: 200, h: 280 },
  'flight/highrise_c': { w: 280, h: 200 },
  'flight/office_window_lit': { w: 40, h: 24 }, // overlay drawn on highrise roofs' south edge when an insomniac is in
  'flight/crane_base': { w: 120, h: 120 }, // tower top seen from above
  'flight/crane_boom': { w: 520, h: 50 }, // lattice jib; pivot at x=60,y=25, extends right
  'flight/billboard_top': { w: 220, h: 50 },
  'flight/security_cam_top': { w: 40, h: 40 }, // rooftop camera, lens points north (rotated by code)
  'flight/pigeon_flock': { w: 120, h: 90 }, // 6-8 pigeons, wings out
  'flight/bat_flock': { w: 120, h: 90 },
  'flight/park_top': { w: 400, h: 300 }, // little plaza park: paths, fountain, benches

  // ---- v2 humans: same rig and conventions as doyle/larry.
  // dave: thin dentist, striped pyjamas with tooth print, teeth-whitening tray, comb-over.
  // barb: stocky sports coach, tracksuit, whistle on lanyard, short grey perm.
  // gary: neighbourhood-watch guy, hi-vis vest over dressing gown, binoculars round neck, moustache.
  // nigel: old museum night guard, navy uniform, peaked cap, big ears.
  // kev: DJ, headphones round neck, sunglasses on forehead, oversized hoodie.
  // mayor: mayor Whitlock, three-piece suit, ceremonial gold chain, impressive eyebrows.
  'human/dave_head': { w: 70, h: 80 },
  'human/dave_head_awake': { w: 70, h: 80 },
  'human/dave_head_blink': { w: 70, h: 80 },
  'human/dave_torso': { w: 80, h: 120 },
  'human/dave_upper_arm': { w: 26, h: 60 },
  'human/dave_lower_arm': { w: 24, h: 60 },
  'human/dave_upper_leg': { w: 32, h: 70 },
  'human/dave_lower_leg': { w: 30, h: 72 },
  'human/barb_head': { w: 70, h: 80 },
  'human/barb_head_awake': { w: 70, h: 80 },
  'human/barb_head_blink': { w: 70, h: 80 },
  'human/barb_torso': { w: 80, h: 120 },
  'human/barb_upper_arm': { w: 26, h: 60 },
  'human/barb_lower_arm': { w: 24, h: 60 },
  'human/barb_upper_leg': { w: 32, h: 70 },
  'human/barb_lower_leg': { w: 30, h: 72 },
  'human/gary_head': { w: 70, h: 80 },
  'human/gary_head_awake': { w: 70, h: 80 },
  'human/gary_head_blink': { w: 70, h: 80 },
  'human/gary_torso': { w: 80, h: 120 },
  'human/gary_upper_arm': { w: 26, h: 60 },
  'human/gary_lower_arm': { w: 24, h: 60 },
  'human/gary_upper_leg': { w: 32, h: 70 },
  'human/gary_lower_leg': { w: 30, h: 72 },
  'human/nigel_head': { w: 70, h: 80 },
  'human/nigel_head_awake': { w: 70, h: 80 },
  'human/nigel_head_blink': { w: 70, h: 80 },
  'human/nigel_torso': { w: 80, h: 120 },
  'human/nigel_upper_arm': { w: 26, h: 60 },
  'human/nigel_lower_arm': { w: 24, h: 60 },
  'human/nigel_upper_leg': { w: 32, h: 70 },
  'human/nigel_lower_leg': { w: 30, h: 72 },
  'human/kev_head': { w: 70, h: 80 },
  'human/kev_head_awake': { w: 70, h: 80 },
  'human/kev_head_blink': { w: 70, h: 80 },
  'human/kev_torso': { w: 80, h: 120 },
  'human/kev_upper_arm': { w: 26, h: 60 },
  'human/kev_lower_arm': { w: 24, h: 60 },
  'human/kev_upper_leg': { w: 32, h: 70 },
  'human/kev_lower_leg': { w: 30, h: 72 },
  'human/mayor_head': { w: 70, h: 80 },
  'human/mayor_head_awake': { w: 70, h: 80 },
  'human/mayor_head_blink': { w: 70, h: 80 },
  'human/mayor_torso': { w: 80, h: 120 },
  'human/mayor_upper_arm': { w: 26, h: 60 },
  'human/mayor_lower_arm': { w: 24, h: 60 },
  'human/mayor_upper_leg': { w: 32, h: 70 },
  'human/mayor_lower_leg': { w: 30, h: 72 },

  // ---- v2 second sleepers (single sprites, not ragdolls)
  'room/brenda_asleep': { w: 140, h: 70 }, // lying in bed, head on pillow, curlers, eye mask; drawn on top of bed
  'room/brenda_awake': { w: 140, h: 90 }, // bolt upright, mask pushed up, furious
  'room/biscuit_asleep': { w: 100, h: 60 }, // fat basset hound curled in a dog bed
  'room/biscuit_awake': { w: 100, h: 80 }, // head up, ears flying, barking
  'room/tiny_asleep': { w: 120, h: 190 }, // huge bouncer slumped on a stool, arms folded
  'room/tiny_awake': { w: 120, h: 200 }, // standing up, cracking knuckles

  // ---- v2 room backdrops: atmosphere only (wall, floor, light), no furniture or exits.
  // Drawn "cover"-fit and clipped into each room rect, so keep detail evenly spread.
  'room/bg_suburb_bedroom': { w: 540, h: 720 },
  'room/bg_hallway': { w: 540, h: 720 },
  'room/bg_stairwell': { w: 540, h: 720 },
  'room/bg_attic': { w: 540, h: 720 },
  'room/bg_living_room': { w: 540, h: 720 },
  'room/bg_kitchen': { w: 540, h: 720 },
  'room/bg_utility': { w: 540, h: 720 },
  'room/bg_garage': { w: 540, h: 720 },
  'room/bg_museum': { w: 540, h: 720 },
  'room/bg_vault': { w: 540, h: 720 },
  'room/bg_club': { w: 540, h: 720 },
  'room/bg_duct': { w: 540, h: 720 }, // metal duct/flue interior
  'room/bg_office': { w: 540, h: 720 },
  'room/bg_corridor': { w: 540, h: 720 },
  'room/bg_clocktower': { w: 540, h: 720 },
  'room/bg_shaft': { w: 540, h: 720 }, // elevator shaft: concrete, rails, cables

  // ---- v2 room props (generic library; code places them)
  'room/double_bed': { w: 320, h: 140 },
  'room/couch': { w: 280, h: 120 },
  'room/tv_static': { w: 120, h: 100 }, // old TV, screen shows static
  'room/fish_tank': { w: 140, h: 100 }, // fragile
  'room/vase': { w: 40, h: 70 }, // fragile
  'room/trophy': { w: 40, h: 60 }, // fragile
  'room/plate_stack': { w: 60, h: 60 }, // fragile
  'room/snow_globe': { w: 36, h: 40 }, // fragile
  'room/champagne_tower': { w: 100, h: 120 }, // fragile
  'room/shards': { w: 60, h: 20 }, // broken remains of any fragile prop
  'room/grandfather_clock': { w: 90, h: 260 }, // case only; pendulum separate
  'room/pendulum': { w: 40, h: 140 }, // pivot at top-centre
  'room/hanging_bulb': { w: 30, h: 120 }, // cord + bulb, pivot at top-centre
  'room/chandelier': { w: 160, h: 120 }, // pivot at top-centre
  'room/robot_vacuum': { w: 70, h: 24 }, // side view
  'room/stairs': { w: 300, h: 300 }, // staircase rising left→right, open underneath
  'room/ladder': { w: 60, h: 240 },
  'room/door_frame': { w: 120, h: 220 }, // open doorway trim
  'room/bookcase': { w: 120, h: 220 },
  'room/boxes': { w: 140, h: 110 }, // stacked cardboard boxes
  'room/fridge': { w: 100, h: 200 },
  'room/counter': { w: 260, h: 110 }, // kitchen counter with cupboards
  'room/hanging_pans': { w: 200, h: 90 },
  'room/dryer': { w: 120, h: 130 }, // drum drawn separately
  'room/laser_emitter': { w: 24, h: 36 }, // wall-mounted, beam drawn by code
  'room/security_camera': { w: 70, h: 40 }, // side view, wall bracket at left, lens right
  'room/monitor_bank': { w: 200, h: 140 }, // Gary's CCTV monitors on a desk
  'room/camping_chair': { w: 120, h: 130 },
  'room/workbench': { w: 260, h: 110 },
  'room/power_tools': { w: 200, h: 80 }, // pegboard with tools
  'room/work_lamp': { w: 60, h: 100 }, // swinging, pivot at top-centre
  'room/dino_skull': { w: 200, h: 140 },
  'room/dino_ribs': { w: 260, h: 200 },
  'room/dino_legs': { w: 160, h: 260 },
  'room/pterodactyl': { w: 220, h: 100 }, // hanging, pivot at top-centre
  'room/display_case': { w: 140, h: 160 }, // gem on a plinth under glass
  'room/postcard_rack': { w: 70, h: 180 }, // spins
  'room/security_desk': { w: 260, h: 120 },
  'room/disco_ball': { w: 80, h: 80 },
  'room/speaker_stack': { w: 110, h: 220 },
  'room/dj_booth': { w: 240, h: 130 },
  'room/coat_rack': { w: 70, h: 200 },
  'room/duct_fan': { w: 140, h: 140 }, // round fan face, spins
  'room/mayor_desk': { w: 280, h: 130 },
  'room/flag_stand': { w: 60, h: 220 },
  'room/mayor_portrait': { w: 120, h: 150 }, // the mayor, but heroic
  'room/water_cooler': { w: 60, h: 150 },
  'room/gear_big': { w: 240, h: 240 }, // clock-tower gear, spins about centre
  'room/gear_small': { w: 120, h: 120 },
  'room/clock_face_back': { w: 260, h: 260 }, // tower clock from inside (backwards numerals): the exit window
  'room/elevator_car': { w: 200, h: 200 },
  'room/counterweight': { w: 60, h: 140 },
  'room/exit_roof_hatch': { w: 160, h: 70 },
  'room/exit_patio_door': { w: 160, h: 240 },
  'room/exit_back_door': { w: 120, h: 220 },
  'room/exit_fire_escape': { w: 160, h: 200 },
  'room/exit_vent': { w: 160, h: 80 },

  // ---- v2 UI
  'ui/sunrise_clock': { w: 120, h: 120 }, // clock face, hands drawn by code
  'ui/target_marker': { w: 48, h: 48 }, // off-screen arrow pointing up (rotated by code)
  'ui/eye_closed': { w: 64, h: 40 }, // suspicion "eye" fuse: closed
  'ui/eye_open': { w: 64, h: 40 }, // fully open, alarmed
  'ui/upgrade_snooze': { w: 96, h: 96 },
  'ui/vrell_furious': { w: 200, h: 200 },
  'ui/vrell_pleased': { w: 200, h: 200 }, // as pleased as Vrell gets
  'ui/zib_panic': { w: 200, h: 200 },
  'ui/stamp_sunrise': { w: 240, h: 120 }, // text "SUNRISE"
  'ui/stamp_spotted': { w: 240, h: 120 }, // text "SPOTTED"
  // French lettering, generated by scripts/art-fr.mjs from the English art
  'ui/logo_fr': { w: 480, h: 200 },
  'ui/stamp_delivered_fr': { w: 240, h: 120 },
  'ui/stamp_failed_fr': { w: 240, h: 120 },
  'ui/stamp_sunrise_fr': { w: 240, h: 120 },
  'ui/stamp_spotted_fr': { w: 240, h: 120 },

  // ---- APPEND: abduction code (Sol) — extra keys you need, with a one-line art note each
  'room/watch_dog': { w: 89, h: 62 }, // Gary's/Nigel's patrolling guard dog: standing side view, mid-trot, facing right (the renderer flips it), sleepy eye, red collar
  'room/cuckoo_bird': { w: 86, h: 44 }, // Mayor's clock tower pop-out: furious cuckoo facing left, beak at the left edge, scissor arm running off the right edge

  'room/potato_butte': { w: 86, h: 64 }, // Dave's fork-carved midnight snack
  'room/roswell_pennant': { w: 186, h: 88 }, // Barb's felt basketball pennant
  'room/saucer_poster': { w: 144, h: 122 }, // Gary's taped photograph of a flying bin lid
  'room/saucer_poster_fr': { w: 144, h: 122 }, // French slogan pasted over the print
  'room/lost_umbrella': { w: 84, h: 108 }, // Nigel's lost-property umbrella
  'room/tripod_single': { w: 132, h: 102 }, // Kev's seven-inch with a roller-skating Martian
  'room/pilot_bobblehead': { w: 54, h: 74 }, // the Mayor's spring-necked desk pilot

  // ---- APPEND: shell/flight/UI code (Opus) — extra keys you need, with a one-line art note each
  'flight/garden_gnome_top': { w: 30, h: 30 }, // L3 joke: Gary's tripwire posts; a garden gnome seen from above (red hat), drawn at both ends of a red laser line
  'flight/crop_field_top': { w: 480, h: 340 }, // L3 outskirts: fenced wheat field with a crop circle (scripts/art-crop-field.mjs)

  // ---- APPEND: v0.2 helpers & bay (docs/GDD-15-helpers-and-saucer-bay.md) — Saucer Bay ornaments, seen from above on
  // the saucer's rim at 34 px (and 56 px on the bay's cards). Placeholder art by the bay code; src/flight/views/saucer-paint.ts
  // paints each one's fallback. Tell-safe: nothing glows, no large red or amber areas.
  'flight/ornament_duck': { w: 34, h: 34 }, // a yellow rubber duck facing left, small orange beak
  'flight/ornament_slipper': { w: 34, h: 34 }, // one fluffy pink slipper with a white pom
  'flight/ornament_toaster': { w: 34, h: 34 }, // chrome two-slot toaster with two slices popping up
  'flight/ornament_monolith': { w: 34, h: 34 }, // a tiny black slab standing upright, faint lavender edge light

  // =====================================================================
  // v3 "New Shifts" (docs/GDD-3-new-shifts.md), L5–L7. Listed by the coordinator.
  // Same style rules as v2 (docs/ART_BRIEF.md). Humans use the doyle/larry rig and sizes.
  // Lettered art (signs) also gets a `_fr` variant. Code owners may APPEND per level below.
  // =====================================================================

  // ---- v3 L5 "Pier Pressure" (Barnacle Bay) — flight. Sea is dark Pine, never cyan.
  'flight/ground_sea': { w: 540, h: 540 }, // seamless dark Pine sea, faint Ice wave dashes; shared by L5 and L7
  'flight/ground_sand': { w: 540, h: 540 }, // seamless desaturated Ochre sand, a few pebbles
  'flight/boardwalk_v': { w: 90, h: 540 }, // wooden boardwalk planks running north–south, tiles vertically
  'flight/boardwalk_h': { w: 540, h: 90 }, // same, east–west
  'flight/marine_park_top': { w: 360, h: 300 }, // Bubbles: round open show pool (dark water, ripple rings), striped bleachers south, flat service roof north with a roof panel
  'flight/lighthouse_top': { w: 220, h: 220 }, // Pete: round white tower top on a rock, lamp housing in the centre (lamp unlit; code draws the beam), gallery rail
  'flight/fish_market_top': { w: 300, h: 220 }, // Sal: corrugated market roof with a loft hatch, dock door on the east side, crates stacked outside
  'flight/beach_hut_top': { w: 90, h: 80 }, // filler: striped little beach hut roof
  'flight/boat_moored_top': { w: 70, h: 160 }, // moored sailing boat, bow north, mast dot + furled sail (a tall prop: casts a beam shadow)
  'flight/patrol_boat_top': { w: 80, h: 150 }, // harbour patrol boat, bow north, searchlight on the bow
  'flight/gull_flock': { w: 120, h: 90 }, // 6–8 gulls from above, wings out
  'flight/chip_kiosk_top': { w: 100, h: 80 }, // chip kiosk roof with a warm amber lamp spot
  'flight/harbour_crane_top': { w: 140, h: 140 }, // dockside crane from above (tall prop: casts a beam shadow)

  // ---- v3 L5 — the dolphin rig (custom body plan; side view, nose pointing right, belly down)
  'human/bubbles_head': { w: 90, h: 60 }, // snout + melon; asleep: one eye shut, one half-lidded, fixed smile, tiny "z" from the blowhole
  'human/bubbles_head_awake': { w: 90, h: 60 }, // both eyes wide, mouth open (squeaking)
  'human/bubbles_head_blink': { w: 90, h: 60 },
  'human/bubbles_torso': { w: 100, h: 84 }, // chest + belly, dorsal fin baked in; Slate/Denim back, Mist belly, one Ice highlight
  'human/bubbles_tail': { w: 40, h: 76 }, // tail stock, joint at top-centre
  'human/bubbles_fluke': { w: 76, h: 40 }, // tail fluke, joint at top-centre
  'human/bubbles_flipper': { w: 26, h: 50 }, // one flipper (used for near and far), joint at top-centre

  // ---- v3 L5 — humans
  // pete: harbourmaster/lighthouse keeper, cable-knit jumper, oilskin hat, white beard, rubber boots.
  // sal: fish-market accountant, cardigan, visor, pencil behind ear, half-moon glasses on a chain.
  'human/pete_head': { w: 70, h: 80 },
  'human/pete_head_awake': { w: 70, h: 80 },
  'human/pete_head_blink': { w: 70, h: 80 },
  'human/pete_torso': { w: 80, h: 120 },
  'human/pete_upper_arm': { w: 26, h: 60 },
  'human/pete_lower_arm': { w: 24, h: 60 },
  'human/pete_upper_leg': { w: 32, h: 70 },
  'human/pete_lower_leg': { w: 30, h: 72 },
  'human/sal_head': { w: 70, h: 80 },
  'human/sal_head_awake': { w: 70, h: 80 },
  'human/sal_head_blink': { w: 70, h: 80 },
  'human/sal_torso': { w: 80, h: 120 },
  'human/sal_upper_arm': { w: 26, h: 60 },
  'human/sal_lower_arm': { w: 24, h: 60 },
  'human/sal_upper_leg': { w: 32, h: 70 },
  'human/sal_lower_leg': { w: 30, h: 72 },

  // ---- v3 L5 — second sleepers, backdrops, props
  'room/barnacle_asleep': { w: 160, h: 90 }, // sea lion asleep on its side on a wet rock, whiskers drooping
  'room/barnacle_awake': { w: 160, h: 120 }, // sea lion up on its flippers, barking
  'room/kipper_asleep': { w: 90, h: 50 }, // scruffy harbour cat curled on a fish crate lid
  'room/kipper_awake': { w: 90, h: 70 }, // cat arched, hissing
  'room/bg_show_pool': { w: 540, h: 720 }, // show-pool hall: tiled wall, bleacher shadows, dim lilac light
  'room/bg_aquarium_tunnel': { w: 540, h: 720 }, // glass viewing tunnel, dark Pine water outside, kelp silhouettes
  'room/bg_jelly_hall': { w: 540, h: 720 }, // dark hall with UV-lilac glowing tanks (no jellies: those are props)
  'room/bg_lamp_room': { w: 540, h: 720 }, // lighthouse lamp room: whitewash, brass, round windows
  'room/bg_lighthouse_stairs': { w: 540, h: 720 }, // inside the tower: curved whitewashed wall, iron rail
  'room/bg_boat_shed': { w: 540, h: 720 }, // wooden boat shed, slipway, nets on the walls
  'room/bg_fish_market': { w: 540, h: 720 }, // market hall: tiled wall, price boards (no text), ice trays
  'room/bg_cold_store': { w: 540, h: 720 }, // frosty cold store: steel walls, frost, a cold blue tint
  'room/show_pool': { w: 540, h: 160 }, // pool front: tiled rim and dark Pine water (code draws the wavy surface line)
  'room/hoop': { w: 120, h: 140 }, // show hoop on a rope, pivot at top-centre
  'room/beach_ball': { w: 60, h: 60 }, // floating striped beach ball
  'room/jellyfish': { w: 70, h: 100 }, // UV-lilac jellyfish, bell up, trailing tendrils
  'room/mop_bucket': { w: 80, h: 90 }, // janitor's mop bucket with water (a refill point)
  'room/sprinkler_head': { w: 40, h: 30 }, // ceiling fire sprinkler (refill point when it sprays)
  'room/rocking_chair': { w: 140, h: 150 }, // Pete's rocking chair, side view
  'room/fresnel_lens': { w: 160, h: 200 }, // the big lighthouse lens on its stand
  'room/counterweight_lighthouse': { w: 60, h: 140 }, // clockwork weight on a chain
  'room/crab_pots': { w: 120, h: 140 }, // stacked hanging crab pots, pivot at top-centre
  'room/hanging_scales': { w: 100, h: 140 }, // market bucket scales, pivot at top-centre
  'room/fish_crates': { w: 140, h: 110 }, // tower of fish crates (fragile: topples)
  'room/freezer_hook': { w: 60, h: 120 }, // hook on a rail trolley with a frozen fish
  'room/ledger_desk': { w: 260, h: 130 }, // Sal's desk with the open ledger, adding machine, lamp
  'room/sardine_tin': { w: 50, h: 30 }, // souvenir: an empty sardine tin

  // ---- v3 L6 "Probe Compliance" (St. Mildred's General) — flight. No red cross anywhere.
  'flight/ground_campus': { w: 540, h: 540 }, // seamless hospital-campus lawn with pine needles, low contrast
  'flight/endoscopy_wing_top': { w: 320, h: 240 }, // Hank: low wing, glass entrance canopy south (crescent-moon sign), service door north
  'flight/oncall_block_top': { w: 260, h: 220 }, // Osei: block with a rooftop helipad H-circle (no cross) and a pharmacy hatch east
  'flight/recovery_ward_top': { w: 300, h: 220 }, // Pemberton: ward roof with skylight strip, laundry chute vent on the west side
  'flight/ambulance_top': { w: 80, h: 160 }, // ambulance from above, nose north, beacon on the roof (no cross: a crescent moon)
  'flight/ambulance_bay_top': { w: 200, h: 120 }, // two-bay garage roof, roll doors on the south edge
  'flight/pine_top': { w: 80, h: 80 }, // pine tree crown from above
  'flight/clinic_annex_top': { w: 220, h: 180 }, // filler hospital building roof with AC units

  // ---- v3 L6 — humans
  // hank: waiting-room patient, hospital wristband, cardigan over pyjamas, clutching ticket 347.
  // osei: gastroenterologist, scrubs, stethoscope, surgical cap, deep under-eye bags.
  // pemberton: post-procedure patient, hospital gown (closed, tied), fluffy socks, sleep mask on forehead.
  'human/hank_head': { w: 70, h: 80 },
  'human/hank_head_awake': { w: 70, h: 80 },
  'human/hank_head_blink': { w: 70, h: 80 },
  'human/hank_torso': { w: 80, h: 120 },
  'human/hank_upper_arm': { w: 26, h: 60 },
  'human/hank_lower_arm': { w: 24, h: 60 },
  'human/hank_upper_leg': { w: 32, h: 70 },
  'human/hank_lower_leg': { w: 30, h: 72 },
  'human/osei_head': { w: 70, h: 80 },
  'human/osei_head_awake': { w: 70, h: 80 },
  'human/osei_head_blink': { w: 70, h: 80 },
  'human/osei_torso': { w: 80, h: 120 },
  'human/osei_upper_arm': { w: 26, h: 60 },
  'human/osei_lower_arm': { w: 24, h: 60 },
  'human/osei_upper_leg': { w: 32, h: 70 },
  'human/osei_lower_leg': { w: 30, h: 72 },
  'human/pemberton_head': { w: 70, h: 80 },
  'human/pemberton_head_awake': { w: 70, h: 80 },
  'human/pemberton_head_blink': { w: 70, h: 80 },
  'human/pemberton_torso': { w: 80, h: 120 },
  'human/pemberton_upper_arm': { w: 26, h: 60 },
  'human/pemberton_lower_arm': { w: 24, h: 60 },
  'human/pemberton_upper_leg': { w: 32, h: 70 },
  'human/pemberton_lower_leg': { w: 30, h: 72 },

  // ---- v3 L6 — second sleepers, backdrops, props
  'room/gladys_asleep': { w: 120, h: 150 }, // night nurse slumped at the nurses' station, cardigan, reading glasses
  'room/gladys_awake': { w: 120, h: 170 }, // nurse bolt upright, finger to lips "SHH"
  'room/roland_asleep': { w: 160, h: 80 }, // auditor asleep in a hospital bed clutching a rubber stamp
  'room/roland_awake': { w: 160, h: 110 }, // sitting up, stamp raised, outraged
  'room/bg_waiting_room': { w: 540, h: 720 }, // Mist walls, Teal dado stripe, dim strip lights
  'room/bg_ward': { w: 540, h: 720 }, // hospital ward, curtain rails, night lights
  'room/bg_on_call': { w: 540, h: 720 }, // on-call room: small, a corkboard, a tired lamp
  'room/bg_pharmacy': { w: 540, h: 720 }, // pharmacy back room, pale shelving
  'room/bg_recovery_bay': { w: 540, h: 720 }, // recovery bay: monitors, Lav shadows
  'room/bg_linen_room': { w: 540, h: 720 }, // linen room: folded sheets, a chute opening
  'room/probe_drone_thermo': { w: 70, h: 70 }, // mint Bureau drone holding a brass thermometer, little propeller
  'room/probe_drone_hammer': { w: 70, h: 70 }, // same drone holding a rubber reflex hammer
  'room/probe_drone_feather': { w: 70, h: 70 }, // same drone holding a goose-down tickle feather
  'room/waiting_chairs': { w: 300, h: 110 }, // row of three joined plastic waiting chairs
  'room/ticket_sign': { w: 160, h: 80 }, // red LED-style "NOW SERVING 12" ticket display (lettered)
  'room/ticket_sign_fr': { w: 160, h: 80 }, // « NUMÉRO 12 »
  'room/internal_affairs_sign': { w: 240, h: 60 }, // hanging corridor sign "DEPT. OF INTERNAL AFFAIRS" with an arrow (lettered)
  'room/internal_affairs_sign_fr': { w: 240, h: 60 }, // « SERVICE DES AFFAIRES INTERNES »
  'room/prep_jug': { w: 40, h: 60 }, // souvenir: a big jug of prep drink labelled with a frowny face
  'room/bunk_bed': { w: 300, h: 220 }, // on-call bunk bed
  'room/hospital_bed': { w: 320, h: 150 }, // recovery bed with rails
  'room/privacy_curtain': { w: 160, h: 260 }, // curtain on a ceiling rail, pale lilac
  'room/iv_stand': { w: 50, h: 200 }, // wheeled IV stand
  'room/heart_monitor': { w: 70, h: 150 }, // wheeled heart monitor (code draws the trace)
  'room/pill_shelf': { w: 140, h: 200 }, // pharmacy shelf of pill bottles (fragile)
  'room/revolving_door': { w: 200, h: 240 }, // revolving door frame (code draws the turning leaves)
  'room/laundry_cart': { w: 140, h: 110 }, // wheeled laundry cart
  'room/vending_machine': { w: 110, h: 220 }, // snack machine with warm amber glow
  'room/xray_lightbox': { w: 120, h: 90 }, // wall lightbox (code draws the bones of whatever passes)

  // ---- v3 L7 "A Whole Cruise Ship" (SS Buffet Royale) — flight. Ship bow-north, sea is ground_sea.
  'flight/ship_bow_top': { w: 900, h: 720 }, // cream bow section, tapering to the point at the top, anchor chains, deck planking
  'flight/ship_mid_top': { w: 900, h: 540 }, // midship deck section (repeatable): planking, rails both sides, lifeboat davits
  'flight/ship_stern_top': { w: 900, h: 600 }, // rounded stern with a little flag; wake drawn by code
  'flight/ship_bridge_top': { w: 320, h: 200 }, // Captain: bridge roof with radar dish and wing doors
  'flight/ship_galley_top': { w: 280, h: 200 }, // Marco: galley roof with a ribbed skylight and hood vents
  'flight/ship_lido_top': { w: 320, h: 240 }, // Greg: lido deck with a Teal pool, loungers, striped awning
  'flight/funnel_top': { w: 140, h: 140 }, // plum funnel from above, dark mouth
  'flight/lifeboat_top': { w: 60, h: 130 }, // orange lifeboat under a cover
  'flight/photographer_top': { w: 50, h: 50 }, // ship photographer from above: hat, big camera with flash
  'flight/radar_mast_top': { w: 60, h: 60 }, // radar mast top (code draws the two cones)

  // ---- v3 L7 — humans
  // sterling: ship's captain, white uniform jacket, peaked cap, magnificent beard (no real insignia).
  // marco: chef, whites, tall toque, extravagant moustache, ladle in his belt.
  // greg: tourist, Hawaiian-print shirt, sunglasses on at night, three white towels draped over him.
  'human/sterling_head': { w: 70, h: 80 },
  'human/sterling_head_awake': { w: 70, h: 80 },
  'human/sterling_head_blink': { w: 70, h: 80 },
  'human/sterling_torso': { w: 80, h: 120 },
  'human/sterling_upper_arm': { w: 26, h: 60 },
  'human/sterling_lower_arm': { w: 24, h: 60 },
  'human/sterling_upper_leg': { w: 32, h: 70 },
  'human/sterling_lower_leg': { w: 30, h: 72 },
  'human/marco_head': { w: 70, h: 80 },
  'human/marco_head_awake': { w: 70, h: 80 },
  'human/marco_head_blink': { w: 70, h: 80 },
  'human/marco_torso': { w: 80, h: 120 },
  'human/marco_upper_arm': { w: 26, h: 60 },
  'human/marco_lower_arm': { w: 24, h: 60 },
  'human/marco_upper_leg': { w: 32, h: 70 },
  'human/marco_lower_leg': { w: 30, h: 72 },
  'human/greg_head': { w: 70, h: 80 },
  'human/greg_head_awake': { w: 70, h: 80 },
  'human/greg_head_blink': { w: 70, h: 80 },
  'human/greg_torso': { w: 80, h: 120 },
  'human/greg_upper_arm': { w: 26, h: 60 },
  'human/greg_lower_arm': { w: 24, h: 60 },
  'human/greg_upper_leg': { w: 32, h: 70 },
  'human/greg_lower_leg': { w: 30, h: 72 },

  // ---- v3 L7 — second sleeper, backdrops, props
  'room/anchovy_asleep': { w: 80, h: 45 }, // small ship's cat curled on a console, tiny sailor collar
  'room/anchovy_awake': { w: 80, h: 65 }, // cat up, ears back, yowling
  'room/bg_bridge': { w: 540, h: 720 }, // ship's bridge at night: wide dark windows, brass, instrument glow
  'room/bg_galley': { w: 540, h: 720 }, // steel galley: tiles, extractor hoods
  'room/bg_dining_room': { w: 540, h: 720 }, // ballroom/dining room: Brick and Gold, brass rails
  'room/bg_lido_bar': { w: 540, h: 720 }, // lido bar under an awning, deck boards, night sea beyond the rail
  'room/bg_cabin_corridor': { w: 540, h: 720 }, // narrow cabin corridor, numbered doors (no text), portholes
  'room/bg_engine_casing': { w: 540, h: 720 }, // engine casing: pipes, gauges, warm dim light
  'room/captains_chair': { w: 120, h: 150 }, // captain's high chair at the wheel
  'room/ships_wheel': { w: 120, h: 120 }, // brass-and-wood wheel
  'room/brass_compass': { w: 60, h: 60 }, // binnacle compass
  'room/chart_lamp': { w: 50, h: 110 }, // swinging chart lamp, pivot at top-centre
  'room/dessert_trolley': { w: 140, h: 120 }, // trolley piled with desserts and a wobbling jelly, castors (slides)
  'room/deckchair_stack': { w: 120, h: 140 }, // stacked deckchairs on a dolly (slides)
  'room/hanging_ladles': { w: 200, h: 90 }, // rack of copper ladles, pivot at top-centre
  'room/chocolate_fountain': { w: 100, h: 130 }, // tiered chocolate fountain (fragile)
  'room/busboy_bot': { w: 70, h: 90 }, // little dish-collecting robot with a tray
  'room/lounger': { w: 280, h: 100 }, // lido sun lounger
  'room/lifebuoy': { w: 70, h: 70 }, // ring lifebuoy on a rope, pivot at top-centre
  'room/porthole': { w: 80, h: 80 }, // brass porthole, night sea outside (decor)
  'room/plumb_dial': { w: 80, h: 100 }, // brass inclinometer (code draws the needle and the amber bead)
  'room/soup_pot': { w: 120, h: 110 }, // big stock pot (code draws the tilting soup surface)
  'room/complimentary_towel': { w: 60, h: 40 }, // souvenir: a folded towel swan
  'room/exit_porthole': { w: 120, h: 120 }, // large porthole exit, glass swung open

  // ---- v3 UI (report additions and HUD bits)
  'ui/id_photo_frame': { w: 220, h: 260 }, // Bureau ID card frame: empty photo window, fake barcode, no text
  'ui/stamp_approved': { w: 240, h: 120 }, // text "APPROVED" (crooked rubber stamp)
  'ui/stamp_approved_fr': { w: 240, h: 120 }, // « APPROUVÉ »
  'ui/tabloid_masthead': { w: 300, h: 60 }, // tabloid masthead "THE GRIMSBY GAZETTE" in a red banner
  'ui/tabloid_masthead_fr': { w: 300, h: 60 }, // « LA GAZETTE DE GRIMSBY »
  'ui/clipboard_7b': { w: 120, h: 150 }, // small clipboard (code writes the Form 7-B lines and ticks)

  // ---- v4 L8 Prior Contact
  'flight/ape_roaming': { w: 54, h: 54 }, // Knuckle-walking ape from above, nose north; warm muzzle and big hands.
  'flight/ground_badlands': { w: 540, h: 540 }, // Seamless weathered dry riverbed with subdued gravel and sediment bands.
  'flight/quarry_top': { w: 320, h: 220 }, // Ochre terrace, split ledge at (76,66) and square chimney at (247,149).
  'flight/bandstand_top': { w: 320, h: 220 }, // Reedy circular amphitheatre, stage awning to the west and organ loft to the east.
  'flight/archive_top': { w: 320, h: 220 }, // Slates filed upright like books, west records door and east appeals hatch.
  'flight/hum_slab_top': { w: 76, h: 100 }, // Oblique black monolith from above, one thin cool bevel, empty ground around it.
  'room/exit_stone_hatch': { w: 160, h: 70 }, // An open shaft framed in hand-cut shale, overhead exit.
  'room/bg_patent_cave': { w: 540, h: 720 }, // Blue shale, ancient thumbprints filed in rows, low contrast.
  'room/stone_plinth': { w: 260, h: 110 }, // Flat-topped weathered stone bench, fills its rectangular collider.
  'room/practice_bone': { w: 84, h: 34 }, // Horizontal ivory bone with two pronounced double-knuckle ends, broad centre.
  'room/patent_bone': { w: 50, h: 24 }, // Pocket-sized ivory bone, stamped with an ochre thumbprint.
  'room/uplift_slab': { w: 100, h: 210 }, // Black upright slab, lavender bevel, chipped corner and pale stone foot.
  'room/stone_chime': { w: 60, h: 100 }, // Two flints on a full-width bound frame, pivot at top centre.
  'human/flint_head': { w: 70, h: 80 }, // Sleeping ape with chestnut fur and knapped-stone visor.
  'human/flint_head_awake': { w: 70, h: 80 }, // Same pivot, wide panicked eyes and pursed lips.
  'human/flint_head_blink': { w: 70, h: 80 },
  'human/flint_torso': { w: 80, h: 120 }, // Barrel chest with a lighter fur bib and stooped shoulders.
  'human/reed_head': { w: 70, h: 80 }, // Sleeping ape with tawny fur and a reed behind the ear.
  'human/reed_head_awake': { w: 70, h: 80 }, // Same pivot, wide panicked eyes and pursed lips.
  'human/reed_head_blink': { w: 70, h: 80 },
  'human/reed_torso': { w: 80, h: 120 }, // Barrel chest with a lighter fur bib and stooped shoulders.
  'human/echo_head': { w: 70, h: 80 }, // Sleeping ape with slate fur and stone spectacles.
  'human/echo_head_awake': { w: 70, h: 80 }, // Same pivot, wide panicked eyes and pursed lips.
  'human/echo_head_blink': { w: 70, h: 80 },
  'human/echo_torso': { w: 80, h: 120 }, // Barrel chest with a lighter fur bib and stooped shoulders.
  'human/echo_upper_arm': { w: 26, h: 60 }, // Tufted upper arm, joint top centre.
  'human/echo_lower_arm': { w: 24, h: 60 }, // Long wrist ending in a broad knuckled hand.
  'human/echo_upper_leg': { w: 32, h: 70 }, // Compact furred thigh, overlapping the knee.
  'human/echo_lower_leg': { w: 30, h: 72 }, // Shaggy shin ending in a gripping bare foot.

  // ---- v4 items & recap humour: souvenirs (src/abduct/souvenir-items.ts). Small loose props, side
  // view, resting on their bottom edge; code draws a primitive fallback (src/abduct/souvenir-art.ts).
  'room/prize_marrow': { w: 56, h: 24 }, // L1 farm: a fat striped green marrow with a red-and-gold prize rosette
  'room/heart_boxers': { w: 40, h: 30 }, // L2 laundry: white boxer shorts with red hearts, blue waistband, laid flat
  'room/hospital_sock': { w: 40, h: 20 }, // L6 clinic: yellow non-slip hospital sock with grip dots, lying on its side (was drawn with the slipper)
  'room/odd_sock': { w: 36, h: 24 }, // L2 laundry: one lonely cream sock with coloured stripes, lying on its side
  'room/demo_dentures': { w: 40, h: 26 }, // L3 Dave: a dentist's demo denture set, pink gums, slightly open in a grin
  'room/coach_whistle': { w: 40, h: 22 }, // L3 Barb: chrome coach's whistle on a red lanyard
  'room/tinfoil_hat': { w: 40, h: 30 }, // L3 Gary: a crumpled, pointy tinfoil hat
  'room/ufo_snow_globe': { w: 30, h: 34 }, // L4 Nigel: gift-shop snow globe with a tiny flying saucer inside, wooden base
  'room/vinyl_12inch': { w: 36, h: 36 }, // L4 Kev: a 12-inch record sliding out of a loud orange sleeve marked 12"
  'room/toupee': { w: 46, h: 20 }, // L4 Mayor: a glossy auburn toupee, swept to one side
  'room/rubber_duck': { w: 32, h: 30 }, // L5 Bubbles: classic yellow rubber duck, orange beak
  'room/ship_bottle': { w: 54, h: 24 }, // L5 Pete: a ship in a bottle lying on its side, cork, tiny white sail
  'room/cash_tin': { w: 44, h: 26 }, // L5 Sal: a dented green petty-cash tin with a little brass lock
  'room/silver_plug': { w: 24, h: 38 }, // L6 Hank: a polished silver butt plug standing on its flared base (shiny, cartoon, not anatomical)
  'room/glove_balloon': { w: 38, h: 34 }, // L6 Osei: a blue latex glove blown up like a balloon, a smiley face drawn on it
  'room/bedpan': { w: 52, h: 20 }, // L6 Pemberton: a steel hospital bedpan with a handle, side view
  'room/captains_log': { w: 50, h: 22 }, // L7 Captain: a literal wooden log with a brass plaque reading LOG
  'room/pepper_mill': { w: 58, h: 20 }, // L7 Marco: a giant wooden restaurant pepper mill lying on its side
  'room/mankini': { w: 44, h: 26 }, // L7 Greg: a lime-green mankini laid flat (a V of straps), comic not revealing
  // ---- APPEND: L5 pier code — extra keys, one-line art note each
  'flight/lifeguard_tower_top': { w: 90, h: 90 }, // lifeguard tower on stilts from above: little hut roof, ladder (a tall prop: casts a beam shadow)
  'room/sea_lion_rocks': { w: 400, h: 100 }, // wet, rounded rocks for Barnacle to sleep on, a rock pool on one side
  'room/tunnel_divider': { w: 70, h: 380 }, // thick glass divider panel in the flooded viewing tunnel, steel frame, faint Ice glints
  // ---- APPEND: L6 clinic code — extra keys, one-line art note each
  'room/pager': { w: 44, h: 30 }, // Dr. Osei's pager on the nightstand, side view: chunky black pager, tiny amber screen (code draws the buzz rings)
  // ---- APPEND: L7 cruise code — extra keys, one-line art note each
  'room/eclair': { w: 50, h: 24 }, // souvenir: one chocolate éclair from Marco's 24-hour dessert trolley, side view
  'flight/steward_top': { w: 44, h: 44 }, // deck steward from above: white cap, epaulettes, a torch held out in front (code draws the beam)
  // ---- APPEND: report code — extra keys, one-line art note each
  // (no new keys) ui/id_photo_frame: keep the photo window transparent at x/y 22–198; src/ui/report-photo.ts WINDOW draws the pose there.

  // ---- v4 easter eggs (docs/research/film-references.md "Easter eggs for existing levels"). Decor
  // only: no detector, no collider. Code draws a primitive fallback (src/flight/props.ts,
  // src/abduct/souvenir-art.ts); src/flight/easter-eggs.ts places the glow and the tyre streaks.
  'flight/gullwing_car': { w: 144, h: 80 }, // L2 back lot: unbadged stainless two-seater from above at map-car scale, nose east (right), one gull-wing door raised, round rear lamps, no logo/plate/grille; car only, transparent bg (code draws the scorch streaks behind and the soft cockpit glow at 52% across)
  'flight/iceberg': { w: 120, h: 90 }, // L7 off the port bow: a small, chunky iceberg from above, pale cyan facets on dark sea, a paper napkin frozen to one edge; no wreck, no flags, soft foam ring baked in
  'room/blue_heart_pendant': { w: 40, h: 40 }, // L7 Captain (mast route) souvenir, side view resting on its bottom edge: squat blue enamel heart on a gold chain coiled behind it, tiny PREMIUM DECK PASS stamp; no diamond facets or halo
  // ---- v4 map pickups (docs/GDD-8-map-collectibles.md): the optional town pickup of each map, drawn
  // three-quarter from the south (a standing prop or person, soft ground shadow baked in), about the
  // saucer's size so it reads on a phone. One key per MapCollectibleId: `flight/pickup_<id>` is the
  // whole picture, standing still (the trophy room shows it too). No text in the art: code writes the
  // flyer header and the crate mark. Sizes are PICKUP_SIZE in src/flight/pickup-rig.ts; a missing
  // file falls back to `pickupFallback` (src/flight/views/collectible.ts).
  'flight/pickup_slipper_flyer': { w: 58, h: 86 }, // L2: Doyle's missing-slipper flyer, upright (code tilts it): cream sheet, blank red header band (code writes LOST / PERDU), coral slipper drawing, tear-off tabs with one gone, red pin
  'flight/pickup_astronomer': { w: 128, h: 112 }, // L3: volunteer astronomer on a camping chair (teal beanie, headphones, orange parka, thermos cup) beside a white dish on a tripod, thermos on the grass
  'flight/pickup_saucer_photo': { w: 100, h: 108 }, // L4: municipal noticeboard on two posts with a little roof; Mrs. Pruitt's blurry mint saucer photo pinned large, a missing-cat slip beside it
  'flight/pickup_obelisk_crate': { w: 112, h: 108 }, // L5: open timber crate, black basalt slab with a lilac edge sticking out of the straw, blank red customs label (code writes O™), crowbar
  'flight/pickup_defibrillator': { w: 116, h: 84 }, // L6: steel trolley with a yellow defibrillator (mint heartbeat trace, red bolt), one paddle on the deck and one dangling, a tag on the handle
  'flight/pickup_shrimp_tower': { w: 104, h: 116 }, // L7: three silver tiers of coral shrimp on a plum-draped buffet cart, sauce bowl and lemon on top (scripts/art-pickups.mjs)
  'flight/pickup_krix': { w: 92, h: 130 }, // L8: Krix as the films draw him: tall, slim adult of Zib's species, tapered head, pointed ears, half-shut eyes behind round gold glasses, crooked grin, charcoal turtleneck, dark trousers, wristwatch, the scorched toaster (scripts/art-pickups.mjs)
  // The people's moving layers, cut from the same drawing by scripts/art-pickups.mjs with the boxes
  // in PERSON_RIGS (src/flight/pickup-rig.ts). The face (eyes, lids, mouth) is drawn by code.
  'flight/pickup_astronomer_body': { w: 128, h: 112 }, // tripod, chair, legs, parka, far arm, thermos (no head, dish or cup arm)
  'flight/pickup_astronomer_dish': { w: 82, h: 68 }, // the dish with its feed and signal arcs; turns about the tripod mount
  'flight/pickup_astronomer_head': { w: 48, h: 48 }, // head, beanie and headphones, no face
  'flight/pickup_astronomer_arm': { w: 36, h: 36 }, // forearm, hand and steaming thermos cup
  'flight/pickup_krix_body': { w: 92, h: 70 }, // shadow, turtleneck, trousers, shoes
  'flight/pickup_krix_head': { w: 80, h: 70 }, // antennae, ears, head, brows, nose, eye whites, glasses (no pupils, lids or mouth)
  'flight/pickup_krix_toast': { w: 36, h: 30 }, // two slices; they rise behind the toaster
  'flight/pickup_krix_front': { w: 68, h: 34 }, // toaster, sleeves and both hands

  // ---- APPEND: v4 1122 · Grimsby Keep
  'flight/grail_pavilion_top': { w: 240, h: 180 },
  'flight/grail_bridge_top': { w: 300, h: 240 },
  'flight/grail_tower_top': { w: 230, h: 220 },
  'flight/grail_battlement_top': { w: 300, h: 180 },
  'flight/grail_cave_top': { w: 160, h: 130 },
  'flight/grail_cow_top': { w: 106, h: 64 },
  'flight/grail_squire_top': { w: 60, h: 60 },
  'flight/grail_ni_knights_top': { w: 82, h: 66 },
  'flight/grail_sentry_top': { w: 48, h: 56 },
  'flight/grail_rabbit_top': { w: 46, h: 35 },
  'flight/grail_wooden_rabbit_top': { w: 112, h: 82 },
  'flight/pickup_shrubbery': { w: 106, h: 116 },
  'room/bg_grail_pavilion': { w: 540, h: 720 },
  'room/bg_grail_bridge': { w: 540, h: 720 },
  'room/bg_grail_tower': { w: 540, h: 720 },
  'room/coconut_halves': { w: 62, h: 42 },
  'room/stuffed_swallow': { w: 65, h: 48 },
  'room/black_knight_arm': { w: 68, h: 40 },
  'room/black_knight_shield': { w: 57, h: 62 },
  'room/holy_hand_grenade': { w: 48, h: 64 },
  'room/enchanter_horns': { w: 60, h: 42 },
  'room/grail_hay': { w: 160, h: 96 },
  'human/rodney_head': { w: 70, h: 80 },
  'human/rodney_head_awake': { w: 70, h: 80 },
  'human/rodney_head_blink': { w: 70, h: 80 },
  'human/rodney_torso': { w: 80, h: 120 },
  'human/rodney_upper_arm': { w: 26, h: 60 },
  'human/rodney_lower_arm': { w: 24, h: 60 },
  'human/rodney_upper_leg': { w: 32, h: 70 },
  'human/rodney_lower_leg': { w: 30, h: 72 },
  'human/black_knight_head': { w: 70, h: 80 },
  'human/black_knight_head_awake': { w: 70, h: 80 },
  'human/black_knight_head_blink': { w: 70, h: 80 },
  'human/black_knight_torso': { w: 80, h: 120 },
  'human/black_knight_upper_arm': { w: 26, h: 60 },
  'human/black_knight_lower_arm': { w: 24, h: 60 },
  'human/black_knight_upper_leg': { w: 32, h: 70 },
  'human/black_knight_lower_leg': { w: 30, h: 72 },
  'human/tom_enchanter_head': { w: 70, h: 80 },
  'human/tom_enchanter_head_awake': { w: 70, h: 80 },
  'human/tom_enchanter_head_blink': { w: 70, h: 80 },
  'human/tom_enchanter_torso': { w: 80, h: 120 },
  'human/tom_enchanter_upper_arm': { w: 26, h: 60 },
  'human/tom_enchanter_lower_arm': { w: 24, h: 60 },
  'human/tom_enchanter_upper_leg': { w: 32, h: 70 },
  'human/tom_enchanter_lower_leg': { w: 30, h: 72 },

  // v4 L9 1955 (docs/l9/art-direction.md)
  'flight/ground_storm55': { w: 540, h: 540 },
  'flight/house55_top': { w: 200, h: 180 }, // residential roofs (Fable)
  'flight/courthouse_square55': { w: 400, h: 300 },
  'flight/courthouse55_top': { w: 360, h: 300 },
  'flight/contact_lamp55_top': { w: 64, h: 80 },
  'flight/streetlamp55_top': { w: 38, h: 52 },
  'flight/cafe55_top': { w: 272, h: 210 },
  'flight/picture_house55_top': { w: 236, h: 190 },
  'flight/dress_shop55_top': { w: 196, h: 168 },
  'flight/school55_top': { w: 312, h: 224 },
  'flight/dance_gym55_top': { w: 320, h: 232 },
  'flight/dance_banner55': { w: 224, h: 48 },
  'flight/sedan55_top': { w: 80, h: 150 },
  'flight/wagon55_top': { w: 80, h: 150 },
  'flight/police55_top': { w: 80, h: 150 },
  'flight/trunk_sedan55_top': { w: 92, h: 160 },
  'flight/pickup_time_car': { w: 96, h: 172 },
  'flight/pickup_time_car_coils': { w: 96, h: 172 },
  'flight/time_car_display': { w: 320, h: 200 },
  'flight/usher55_body': { w: 66, h: 78 },
  'flight/dancer55_body': { w: 66, h: 78 },
  'flight/usher55_head': { w: 42, h: 40 },
  'flight/dancer55_head': { w: 42, h: 40 },
  'flight/marshal55_torch': { w: 32, h: 24 },
  'flight/dance_spot55': { w: 52, h: 60 },
  'flight/worklamp55': { w: 52, h: 60 },
  'flight/storm_cloud55': { w: 540, h: 200 },
  'flight/rain_stitch55': { w: 144, h: 144 },
  'flight/tower_bolt55': { w: 96, h: 224 },
  'flight/tyre_fire55': { w: 24, h: 96 },
  'room/bg_tower55': { w: 540, h: 720 },
  'room/bg_cafe55': { w: 540, h: 720 },
  'room/bg_dance_lot55': { w: 540, h: 720 },
  'room/tower_ledge55': { w: 322, h: 72 },
  'room/tower_cable55': { w: 426, h: 56 },
  'room/booth55': { w: 300, h: 192 },
  'room/stool55': { w: 56, h: 80 },
  'room/jukebox55': { w: 92, h: 160 },
  'room/pie_case55': { w: 84, h: 64 },
  'room/trunk_lid55': { w: 88, h: 160 },
  'room/gym_doors55': { w: 180, h: 196 },
  'room/amp_case55': { w: 122, h: 84 },
  'room/bus_cart55': { w: 110, h: 228 },
  'room/amp_trolley55': { w: 122, h: 250 },
  'room/counterweight_guide55': { w: 84, h: 260 },
  'room/counter_plinth55': { w: 180, h: 109 },
  'room/amp_crate55': { w: 140, h: 90 },
  'room/lightning_cable55': { w: 36, h: 94 },
  'room/service_bell55': { w: 44, h: 115 },
  'room/mic_stand55': { w: 45, h: 120 },
  'room/party_balloons55': { w: 66, h: 104 },
  'room/lyle55_asleep': { w: 90, h: 122 }, // Lyle waist-up behind his counter, cheek on fist; the counter top is at y = 114
  'room/lyle55_awake': { w: 90, h: 130 }, // bolt upright, spatula raised; the counter top is at y = 122
  'room/chaperone55_asleep': { w: 90, h: 122 }, // prom chaperone nodded off on a folding chair, ruler in her lap
  'room/chaperone55_awake': { w: 90, h: 130 }, // on her feet, ruler raised
  'room/dock55': { w: 320, h: 104 }, // timber loading dock under the chaperone's chair (decor)
  'room/retro_skateboard': { w: 58, h: 26 },
  'room/cherry_guitar': { w: 62, h: 34 },
  'room/flex_capacitor': { w: 42, h: 38 },
  'room/hazmat_suit': { w: 46, h: 40 },
  'room/puffy_vest': { w: 46, h: 38 },
  'room/clock_flyer': { w: 40, h: 44 },
  'human/doc_head': { w: 70, h: 80 },
  'human/doc_head_awake': { w: 70, h: 80 },
  'human/doc_head_blink': { w: 70, h: 80 },
  'human/doc_torso': { w: 80, h: 120 },
  'human/doc_upper_arm': { w: 26, h: 60 },
  'human/doc_lower_arm': { w: 24, h: 60 },
  'human/doc_upper_leg': { w: 32, h: 70 },
  'human/doc_lower_leg': { w: 30, h: 72 },
  'human/buff_head': { w: 70, h: 80 },
  'human/buff_head_awake': { w: 70, h: 80 },
  'human/buff_head_blink': { w: 70, h: 80 },
  'human/buff_torso': { w: 80, h: 120 },
  'human/buff_upper_arm': { w: 26, h: 60 },
  'human/buff_lower_arm': { w: 24, h: 60 },
  'human/buff_upper_leg': { w: 32, h: 70 },
  'human/buff_lower_leg': { w: 30, h: 72 },
  'human/marvin_head': { w: 70, h: 80 },
  'human/marvin_head_awake': { w: 70, h: 80 },
  'human/marvin_head_blink': { w: 70, h: 80 },
  'human/marvin_torso': { w: 80, h: 120 },
  'human/marvin_upper_arm': { w: 26, h: 60 },
  'human/marvin_lower_arm': { w: 24, h: 60 },
  'human/marvin_upper_leg': { w: 32, h: 70 },
  'human/marvin_lower_leg': { w: 30, h: 72 },
  // v4 Birch Lane · APPEND
  'flight/bakery_back_windowsill_top': { w: 160, h: 108 },
  'flight/bakery_loading_gate_top': { w: 150, h: 86 },
  'flight/pruitt_binoculars': { w: 76, h: 76 }, // Mrs Pruitt leaning out to watch the lane.
  'flight/birch_bakery_top': { w: 300, h: 240 },
  'flight/henderson_garage_top': { w: 320, h: 240 },
  'flight/len_workshop_top': { w: 260, h: 200 },
  'flight/pickup_cherry_pie': { w: 112, h: 96 },
  'flight/pickup_garden_gnome': { w: 96, h: 120 },
  'human/len_head': { w: 70, h: 80 },
  'human/len_head_awake': { w: 70, h: 80 },
  'human/len_head_blink': { w: 70, h: 80 },
  'human/len_lower_arm': { w: 24, h: 60 },
  'human/len_lower_leg': { w: 30, h: 72 },
  'human/len_torso': { w: 80, h: 120 },
  'human/len_upper_arm': { w: 26, h: 60 },
  'human/len_upper_leg': { w: 32, h: 70 },
  'human/mabel_head': { w: 70, h: 80 },
  'human/mabel_head_awake': { w: 70, h: 80 },
  'human/mabel_head_blink': { w: 70, h: 80 },
  'human/mabel_lower_arm': { w: 24, h: 60 },
  'human/mabel_lower_leg': { w: 30, h: 72 },
  'human/mabel_torso': { w: 80, h: 120 },
  'human/mabel_upper_arm': { w: 26, h: 60 },
  'human/mabel_upper_leg': { w: 32, h: 70 },
  'human/nora_head': { w: 70, h: 80 },
  'human/nora_head_awake': { w: 70, h: 80 },
  'human/nora_head_blink': { w: 70, h: 80 },
  'human/nora_lower_arm': { w: 24, h: 60 },
  'human/nora_lower_leg': { w: 30, h: 72 },
  'human/nora_torso': { w: 80, h: 120 },
  'human/nora_upper_arm': { w: 26, h: 60 },
  'human/nora_upper_leg': { w: 32, h: 70 },
  'room/bakery_dough': { w: 72, h: 42 },
  'room/bakery_dough_bowl': { w: 80, h: 36 },
  'room/bakery_flour_imprint': { w: 190, h: 64 },
  'room/bakery_roll_bag': { w: 56, h: 68 },
  'room/bg_birch_bakery': { w: 540, h: 960 },
  'room/bg_birch_workshop': { w: 540, h: 960 },
  'room/bicycle_bell': { w: 48, h: 44 },
  'room/biscuit_tin': { w: 56, h: 38 },
  'room/cooling_rack': { w: 220, h: 120 },
  'room/flour_trolley': { w: 140, h: 120 },
  'room/folding_cot': { w: 240, h: 36 },
  'room/gary_flash_strip': { w: 104, h: 38 },
  'room/house_sitting_checklist': { w: 48, h: 32 },
  'room/kitchen_timer': { w: 40, h: 52 },
  'room/magnetic_parts_dish': { w: 46, h: 36 },
  'room/sourdough_starter': { w: 48, h: 55 },
  'ui/bakery_open_sign': { w: 96, h: 54 },

  // ---- APPEND: 1953 · The War of the Colds
  'flight/ground_invasion53': { w: 540, h: 540 },
  'flight/doyle_coop_block_top': { w: 72, h: 38 },
  'flight/doyle_coop_print_top': { w: 58, h: 50 },
  'flight/doyle_coop_top': { w: 130, h: 94 },
  'flight/invasion_3d_glasses': { w: 32, h: 14 },
  'flight/invasion_booth_top': { w: 222, h: 152 },
  'flight/invasion_child_clap_top': { w: 42, h: 40 },
  'flight/invasion_church_top': { w: 320, h: 226 },
  'flight/invasion_crater_top': { w: 322, h: 184 },
  'flight/invasion_crowd_top': { w: 78, h: 68 },
  'flight/invasion_farm_top': { w: 260, h: 220 },
  'flight/invasion_ice_pack': { w: 56, h: 35 },
  'flight/invasion_projector_top': { w: 84, h: 78 },
  'flight/invasion_scarf': { w: 96, h: 34 },
  'flight/invasion_screen_top': { w: 540, h: 112 },
  'flight/invasion_sick_tripod_top': { w: 276, h: 236 },
  'flight/pickup_tripod_leg': { w: 104, h: 124 },
  'human/collier_head': { w: 70, h: 80 },
  'human/collier_head_awake': { w: 70, h: 80 },
  'human/collier_head_blink': { w: 70, h: 80 },
  'human/collier_lower_arm': { w: 24, h: 60 },
  'human/collier_lower_leg': { w: 30, h: 72 },
  'human/collier_torso': { w: 80, h: 120 },
  'human/collier_upper_arm': { w: 26, h: 60 },
  'human/collier_upper_leg': { w: 32, h: 70 },
  'human/forester_head': { w: 70, h: 80 },
  'human/forester_head_awake': { w: 70, h: 80 },
  'human/forester_head_blink': { w: 70, h: 80 },
  'human/forester_lower_arm': { w: 24, h: 60 },
  'human/forester_lower_leg': { w: 30, h: 72 },
  'human/forester_torso': { w: 80, h: 120 },
  'human/forester_upper_arm': { w: 26, h: 60 },
  'human/forester_upper_leg': { w: 32, h: 70 },
  'human/van_bell_head': { w: 70, h: 80 },
  'human/van_bell_head_awake': { w: 70, h: 80 },
  'human/van_bell_head_blink': { w: 70, h: 80 },
  'human/van_bell_lower_arm': { w: 24, h: 60 },
  'human/van_bell_lower_leg': { w: 30, h: 72 },
  'human/van_bell_torso': { w: 80, h: 120 },
  'human/van_bell_upper_arm': { w: 26, h: 60 },
  'human/van_bell_upper_leg': { w: 32, h: 70 },
  'room/bg_invasion_booth': { w: 540, h: 720 },
  'room/bg_invasion_church': { w: 540, h: 720 },
  'room/bg_invasion_farm': { w: 540, h: 720 },
  'room/invasion_attic_shelf': { w: 232, h: 98 },
  'room/invasion_bell_clapper': { w: 42, h: 124 },
  'room/invasion_bench': { w: 330, h: 91 },
  'room/invasion_biscuit': { w: 22, h: 16 },
  'room/invasion_clapper_souvenir': { w: 26, h: 63 },
  'room/invasion_daybed': { w: 334, h: 81 },
  'room/invasion_geiger_counter': { w: 52, h: 32 },
  'room/invasion_martian_lens': { w: 51, h: 52 },
  'room/invasion_meteor_fragment': { w: 60, h: 48 },
  'room/invasion_pew': { w: 333, h: 142 },
  'room/invasion_pew_end': { w: 125, h: 294 },
  'room/invasion_probe_eye': { w: 76, h: 72 },
  'room/invasion_programme': { w: 49, h: 63 },
  'room/invasion_queue_rail': { w: 157, h: 307 },
  'room/invasion_reel': { w: 62, h: 56 },
  'room/invasion_truce_flag': { w: 60, h: 59 },

  // APPEND · v4 2199
  'flight/ground_grimsby2199': { w: 540, h: 540 },
  'flight/duvet_house2199_top': { w: 270, h: 220 },
  'flight/transit2199_top': { w: 300, h: 230 },
  'flight/complaints2199_top': { w: 320, h: 248 },
  'flight/demolition_barge2199_top': { w: 360, h: 186 },
  'flight/reciter2199_top': { w: 72, h: 68 },
  'flight/recital_listener2199': { w: 38, h: 36 },
  'flight/demolition_dozer2199_top': { w: 100, h: 78 },
  'flight/towel_rack2199_top': { w: 108, h: 88 },
  'flight/pickup_bypass_towel': { w: 96, h: 72 },
  'room/bg_duvet2199': { w: 540, h: 960 },
  'room/bg_transit2199': { w: 540, h: 960 },
  'room/bg_complaints2199': { w: 540, h: 960 },
  'room/charge_cradle2199': { w: 244, h: 112 },
  'room/demolition_blade2199': { w: 246, h: 115 },
  'human/artie_head': { w: 64, h: 66 },
  'human/artie_head_awake': { w: 64, h: 66 },
  'human/artie_head_blink': { w: 64, h: 66 },
  'human/artie_torso': { w: 80, h: 120 },
  'human/penny_head': { w: 64, h: 66 },
  'human/penny_head_awake': { w: 64, h: 66 },
  'human/penny_head_blink': { w: 64, h: 66 },
  'human/penny_torso': { w: 80, h: 120 },
  'human/moe_head': { w: 64, h: 66 },
  'human/moe_head_awake': { w: 64, h: 66 },
  'human/moe_head_blink': { w: 64, h: 66 },
  'human/moe_torso': { w: 80, h: 120 },
  'room/petunias2199': { w: 56, h: 62 },
  'room/spare_robe2199': { w: 64, h: 76 },
  'room/ear_fish2199': { w: 54, h: 48 },
  'room/electronic_guide2199': { w: 74, h: 84 },
  'room/complaint_stamp2199': { w: 54, h: 64 },
  'room/answer_display2199': { w: 70, h: 42 },

  // ---- APPEND: v0.2 unstretched room art. Each key is a prop at the shape its rooms place it, so no room
  // stretches another prop's art (tests/abduct-sprite-aspect.test.ts). Built by scripts/art-shapes/build.mjs.
  // The shelf family: room/shelf's plank at three more lengths (shelfFit in src/abduct/rooms/layout.ts picks).
  'room/shelf_stub': { w: 64, h: 20 },
  'room/shelf_short': { w: 90, h: 20 },
  'room/shelf_long': { w: 190, h: 20 },
  // Birch Lane
  'room/bakery_flue': { w: 35, h: 386 }, // cream enamel oven flue hanging from the ceiling, with joint bands and a damper
  'room/garage_post': { w: 40, h: 390 }, // timber roof post with a coil of rope on a hook
  'room/bike_hoist': { w: 32, h: 250 }, // steel hoist pole with a pulley, a chain and a clamp
  'room/bike_on_stand': { w: 173, h: 153 }, // a bicycle on a tall repair stand with a tool tray
  'room/tool_cabinet': { w: 67, h: 114 }, // narrow red tool chest on castors, four drawers
  'room/bakery_bench': { w: 296, h: 158 }, // the padded bench Mabel naps on (room/booth55 redrawn lower)
  'room/exit_vent_wide': { w: 245, h: 82 }, // room/exit_vent at the width of the bakery's roof vent
  'room/door_frame_tall': { w: 110, h: 268 }, // room/door_frame for a tall doorway
  'room/workbench_tall': { w: 222, h: 126 }, // room/workbench, shorter and taller
  'room/garage_workbench': { w: 232, h: 110 }, // room/workbench, a little shorter
  // 1955
  'room/amp_stack55': { w: 140, h: 159 }, // an amp head on two speaker cabinets
  'room/counter_tall55': { w: 192, h: 194 }, // the steel-top diner counter at full bar height
  'room/gingham_table55': { w: 178, h: 134 }, // decor: a kitchen table under a red gingham cloth, ketchup and napkins on top
  'room/counterweight_block55': { w: 65, h: 68 }, // squat cast-iron weight with a lifting ring
  'room/trunk_body_low55': { w: 336, h: 158 }, // room/trunk_body55 at the height the trunk bay draws it
  // 1953
  'room/invasion_icebox': { w: 127, h: 309 }, // tall round-shouldered refrigerator with a note under a magnet
  'room/invasion_hutch': { w: 150, h: 310 }, // kitchen dresser: plates and a bread bin over two cupboard doors
  'room/invasion_cupboard': { w: 126, h: 293 }, // two-door mauve cupboard (hangs from the ceiling or stands on the floor)
  'room/invasion_cupboard_tall': { w: 128, h: 415 }, // the same cupboard with three doors
  'room/invasion_confessional': { w: 150, h: 310 }, // arched confessional with a drawn curtain
  'room/invasion_rafter_crate': { w: 178, h: 91 }, // slatted crate with a rope handle and a stencilled saucer
  'room/invasion_rafter_beam': { w: 243, h: 67 }, // thick rafter with two iron straps
  'room/invasion_attic_shelf_deep': { w: 200, h: 90 }, // room/invasion_attic_shelf, narrower
  'room/invasion_attic_shelf_low': { w: 226, h: 85 }, // room/invasion_attic_shelf, lower
  'room/invasion_lab_cart': { w: 111, h: 194 }, // three-shelf trolley with flasks, a sample box and jars
  'room/invasion_wire_ledge': { w: 96, h: 18 }, // decor: thin wire wall ledge under the Geiger counter (not a plank: it holds nothing)
  'room/exit_window_narrow': { w: 117, h: 207 }, // room/exit_window for a narrow doorway-sized opening
  // 1122
  'room/grail_long_bench': { w: 270, h: 98 }, // long timber bench
  'room/grail_stone_bench': { w: 270, h: 98 }, // the same bench in stone
  'room/grail_guard_seat': { w: 176, h: 170 }, // guard's bench against a tall iron-banded post
  'room/grail_stockpile': { w: 285, h: 175 }, // stack of dressed building stones tied with a rope
  'room/grail_shield_rack': { w: 200, h: 256 }, // boarded rack holding four kite shields
  'room/grail_toll_desk': { w: 200, h: 256 }, // toll desk with a coin badge and a cash box
  'room/grail_book_stand': { w: 200, h: 256 }, // book cupboard with an open tome on its sloped top
  'room/grail_strongbox': { w: 200, h: 290 }, // tall iron-bound chest with a brass lock
  'room/grail_winch': { w: 200, h: 290 }, // portcullis winch: a cog wheel and crank in a timber frame
  'room/grail_chimney': { w: 200, h: 290 }, // stone chimney breast with a small fire
  'room/grail_flue_hood': { w: 515, h: 166 }, // wide stone flue hood; one block wears a carved scowl
  'room/grail_hanging_shield': { w: 79, h: 96 }, // dented kite shield on a ring
  // 2199
  'room/transit_bench2199': { w: 332, h: 140 }, // the waiting-room bench (room/booth55 redrawn long and low)
  'room/counter_kiosk2199': { w: 195, h: 240 }, // service kiosk (room/counter55 redrawn tall)
  'room/baggage_cart2199': { w: 110, h: 195 }, // three-shelf baggage trolley loaded with cases
  'room/stamp_weight2199': { w: 83, h: 99 }, // a giant rubber stamp used as a counterweight
  'room/shower_rail2199': { w: 56, h: 115 }, // shower head on its pipe, dripping
  'room/luggage_shutter_short2199': { w: 136, h: 30 }, // room/luggage_shutter2199 at the hatch's width
  'room/robe_sofa_wide2199': { w: 280, h: 110 }, // room/robe_sofa2199, a little wider
  'room/voice_cabinet_tall2199': { w: 115, h: 330 }, // room/voice_cabinet2199, taller
  'room/robe_wardrobe2199': { w: 115, h: 330 }, // room/wardrobe, tall and narrow
  // Grimsby
  'room/dino_legs_squat': { w: 160, h: 215 }, // room/dino_legs for the lower plinth in the museum hall
  'room/fireplace_narrow': { w: 192, h: 220 }, // room/fireplace at the width of Doyle's chimney
  'room/fish_crate_tower': { w: 190, h: 256 }, // four fish crates stacked, fish looking out of the top one
  'room/fish_crate_box': { w: 100, h: 100 }, // one fish crate on ice
  'room/bulb_crate': { w: 90, h: 90 }, // crate of spare lighthouse bulbs in straw (fragile)
  'room/storm_lantern': { w: 30, h: 150 }, // caged storm lantern on a long cord (swings)
  'room/show_pool_wide': { w: 872, h: 160 }, // room/show_pool at the width of the show hall
  'room/exit_skylight_wide': { w: 280, h: 90 }, // room/exit_skylight at the width of the marine park's roof panel
  'room/stairs_tall': { w: 584, h: 686 }, // room/stairs for a full storey
  'room/stone_plinth_low': { w: 186, h: 70 }, // room/stone_plinth, the low launcher slab
  'room/towel_cart_narrow': { w: 95, h: 130 }, // room/towel_cart at the width of its lane
  'room/tunnel_divider_short': { w: 60, h: 266 }, // room/tunnel_divider, the low glass divider
  'room/cow_pinup': { w: 120, h: 100 }, // decor: the prize cow as a taped-up paper print (the framed room/portrait_cow is solid)
  // 1953 flight map: the ploughed strips at their three sizes, same row pitch as flight/invasion_field_rows
  'flight/invasion_field_rows_wide': { w: 300, h: 360 },
  'flight/invasion_field_rows_strip': { w: 210, h: 325 },
  'flight/invasion_field_rows_patch': { w: 230, h: 200 },

  // ---- APPEND: opening landmarks (2026-12-22), one on each first screen that had only bare ground or water.
  'flight/valley_fossil': { w: 460, h: 250 }, // L8: a tyrannosaur half out of its dig, pegs, string and a forgotten brush
  'flight/spare_door': { w: 290, h: 230 }, // L7: a carved door adrift with a blanket on one half, and two deckchairs

  // ---- APPEND: seats of their own (2026-12-22). The seat and post sit where room/office_chair has them, so the
  // colliders are the same; only the back rises higher and further left.
  'room/mayor_chair': { w: 140, h: 214 }, // buttoned burgundy leather with a gilt star, on brass legs
  'room/dj_throne': { w: 140, h: 196 }, // chrome drum throne with a giant record for a back
  'room/bollard_seat': { w: 140, h: 196 }, // a plank on a roped mooring post, a lifebuoy for a back

  // ---- APPEND: v0.2 the 2199 residents' own limbs (art: Fable).
  // Built by scripts/art-2199/limbs.mjs in the residents' own ink (#211e35, 2 px) and torso palettes. A human's
  // parts are always their own: src/abduct/human-parts.ts, tests/abduct-body-art.test.ts.
  'human/artie_upper_arm': { w: 26, h: 60 }, // mauve dressing-gown sleeve
  'human/artie_lower_arm': { w: 24, h: 60 }, // wide gown sleeve with the pink turn-back cuff, bare hand
  'human/artie_upper_leg': { w: 32, h: 70 }, // the gown's skirt to the knee, pink hem, pyjama below it
  'human/artie_lower_leg': { w: 30, h: 72 }, // blue-striped pyjama leg and a pink slipper with a fleece collar
  'human/penny_upper_arm': { w: 26, h: 60 }, // khaki travel-suit sleeve with a buttoned shoulder tab
  'human/penny_lower_arm': { w: 24, h: 60 }, // rolled cuff, bare forearm, wristband, the thumb standing clear of the fist
  'human/penny_upper_leg': { w: 32, h: 70 }, // suit leg with a flapped cargo pocket
  'human/penny_lower_leg': { w: 30, h: 72 }, // suit leg bloused into a tall plum walking boot, cream sole
  'human/moe_upper_arm': { w: 26, h: 60 }, // brass shoulder ball over a brushed-steel tube
  'human/moe_lower_arm': { w: 24, h: 60 }, // dark elbow hinge, mint status band, wrist collar, two-jaw grip
  'human/moe_upper_leg': { w: 32, h: 70 }, // brass hip ball, steel thigh, dark knee cap
  'human/moe_lower_leg': { w: 30, h: 72 }, // steel shin with a mint level gauge, ankle ring, heavy foot with a brass toe

  // ---- APPEND: v0.2 souvenir variants (art: Fable). Souvenirs that used to share room/slipper or room/coffee_mug
  // and whose trophy description names something of their own. Same sizes as the art they replace, so no room
  // moves; room/slipper stays Doyle's and room/coffee_mug (now with its upright spoon) is the on-call coffee.
  // Fallbacks: src/abduct/souvenir-art.ts.
  'room/slipper_ortho': { w: 40, h: 20 }, // L3 Dave: clinic-green slipper, a grin of teeth in braces on the toe
  'room/slipper_team': { w: 40, h: 20 }, // L3 Barb: team-blue slipper, number 9, two amber stripes, white grip sole
  'room/coffee_mug_watch': { w: 30, h: 30 }, // L3 Gary: watch-blue mug with one big staring eye
  'room/coffee_mug_fossil': { w: 30, h: 30 }, // L4 Nigel: stone mug, an ammonite on its side, a chisel stuck in the coffee
  'room/coffee_mug_dj': { w: 30, h: 30 }, // L4 Kev: club-black mug, equaliser bars, neon energy drink and a bendy straw
  'room/coffee_mug_civic': { w: 30, h: 30 }, // L4 Mayor: maroon and gold, a civic crest, the expenses tag still on the handle
  'room/coffee_mug_harbour': { w: 30, h: 30 }, // L5 Pete: striped stoneware, an anchor, salt on the rim, a tea-bag tag
  'room/coffee_mug_accounts': { w: 30, h: 30 }, // L5 Sal: ledger-green mug with a ruled label, used as the pen pot
};

/**
 * Art used only by the retired L8 routes (flint_split, flint_summit, reed_stage, reed_loft and the
 * echo_records side door; the layouts stay unregistered in src/abduct/rooms/deep-monolith.ts for
 * reuse). Flint and Reed are outdoor pickups now, so only their head keys stay in ART (HUD, Work
 * Orders). The SVGs stay in public/art, but these keys are not preloaded: move one back into ART to
 * use it again.
 */
export const RETIRED_ART: Record<string, ArtSpec> = {
  'human/flint_upper_arm': { w: 26, h: 60 }, // Tufted upper arm, joint top centre.
  'human/flint_lower_arm': { w: 24, h: 60 }, // Long wrist ending in a broad knuckled hand.
  'human/flint_upper_leg': { w: 32, h: 70 }, // Compact furred thigh, overlapping the knee.
  'human/flint_lower_leg': { w: 30, h: 72 }, // Shaggy shin ending in a gripping bare foot.
  'human/reed_upper_arm': { w: 26, h: 60 }, // Tufted upper arm, joint top centre.
  'human/reed_lower_arm': { w: 24, h: 60 }, // Long wrist ending in a broad knuckled hand.
  'human/reed_upper_leg': { w: 32, h: 70 }, // Compact furred thigh, overlapping the knee.
  'human/reed_lower_leg': { w: 30, h: 72 }, // Shaggy shin ending in a gripping bare foot.
  'room/exit_stone_door': { w: 160, h: 240 }, // An open cave mouth with two rough jambs and a stone lintel.
  'room/bg_quarry_cave': { w: 540, h: 720 }, // Ochre strata with a charcoal drawing of a hand and one experimental thumb.
  'room/bg_reed_cave': { w: 540, h: 720 }, // Plum cavern with fine reed impressions in the clay, a few score-like tally marks.
  'room/understudy_asleep': { w: 110, h: 84 }, // Young ape asleep on her drum.
  'room/understudy_awake': { w: 110, h: 112 }, // Same drummer awake, sticks raised.
};

/**
 * Build sources only: nothing in the game draws these keys any more, but scripts/art-shapes/build.mjs reads their
 * SVGs to redraw each prop at the shape a room places it (v0.2 unstretched art). They are not preloaded. Move one
 * back into ART to draw it again (tests/shell-art-orphans.test.ts).
 */
export const SOURCE_ART: Record<string, ArtSpec> = {
  'room/counter55': { w: 178, h: 120 },
  'room/trunk_body55': { w: 336, h: 194 },
  'room/towel_cart': { w: 140, h: 130 },
  'room/wardrobe': { w: 140, h: 240 },
  'room/robe_sofa2199': { w: 256, h: 113 },
  'room/voice_cabinet2199': { w: 114, h: 268 },
  'room/luggage_shutter2199': { w: 240, h: 30 },
};

/**
 * Keys drawn only by a procedural painter (`paintRoom55` in src/abduct/crest-valley-art.ts): they
 * have no SVG yet. They stay in ART for their size, but the loader does not request them, so boot
 * makes no failing request. When a file lands in public/art, take its key off this list
 * (tests/shell-art-preload.test.ts fails until you do).
 */
export const PROCEDURAL_ART: ReadonlySet<string> = new Set([
  'room/bus_cart55',
  'room/amp_trolley55',
  'room/counterweight_guide55',
  'room/counter_plinth55',
  'room/amp_crate55',
  'room/lightning_cable55',
  'room/service_bell55',
  'room/mic_stand55',
  'room/party_balloons55',
]);

/** Every key the asset loader requests at boot: ART without the procedural-only keys. */
export const PRELOAD_ART: readonly string[] = Object.keys(ART).filter((key) => !PROCEDURAL_ART.has(key));

export type ArtKey = keyof typeof ART;
