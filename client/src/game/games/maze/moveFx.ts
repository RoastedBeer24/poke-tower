// 시공의 미궁: how each move looks. A look is `<shape>[:<own shape>[+extra...]].<element>`: the shape is the engine's (what it does on the ground), the own shape is the move's
// picture among the moves of its way: a recipe of pixelfx effects in ui/components/maze/pxfx.ts `RECIPES` (owner's call, 2026-12: move shapes and effects come from pixelfx ONLY, nothing of a
// move is drawn by hand). No two moves of one way and one element may share an own shape, and every name needs its recipe: tests check every hero's moves. A new move = one more word in its
// line here (a new name = one more recipe there).
export type FxWay = 'arc' | 'dash' | 'bolt' | 'beam' | 'cone' | 'burst' | 'fall' | 'self';

/** `<way> <own shape>: moves`. Extras after `+`: boom (the weight of a big blow where it lands), crack, aura, what an element leaves there (ember, frost, volt, shade, toxic), drain (motes drawn back), storm. */
const TABLE = `
arc slash: nightslash leafblade liquidation stealthflying breakingswipe slash furycutter
arc claw: dragonclaw shadowclaw metalclaw furyswipes
arc scratch: scratch
arc blade: solarblade kingsword falseswipe
arc cross: xscissor crosschop retaliate
arc chop: throatchop brickbreak
arc stab: assurance polarspear poisonjab
arc peck: peck
arc pecks: pluck
arc bite: bite dragonchomp psychicfangs
arc bite+ember: firefang
arc bite+frost: icefang
arc bite+volt: thunderfang
arc bite+crack: crunch
arc fist+ember: firepunch
arc fist+shade: shadowpunch
arc fist+frost: icepunch
arc fist+volt: thunderpunch
arc fist+boom: lashout dynamicpunch temperflare meteormash megapunch
arc fist+aura: reversal facade
arc fist+drain: drainpunch
arc smash: rocksmash
arc kick+ember: blazekick
arc kick+boom: highjumpkick highhorsepower megakick
arc lowkick: lowkick
arc kicks: doublekick
arc axel: tripleaxel
arc foot: stompingtantrum stomp
arc palm: forcepalm
arc nuzzle: nuzzle
arc swat: knockoff pound
arc swats: doublehit
arc grab: thief covet
arc tail: skittersmack dragontail irontail aquatail slam
arc whip: vinewhip wrap
arc whip+boom: powerwhip
arc wing: steelwing dualwingbeat
arc spin: brutalswing icespinner
arc petals: petaldance
arc spark: spark
arc sweep: lowsweep grassyglide
arc press: bodypress heatcrash heavyslam fly bodyslam
arc press+boom: gigaimpact
arc toss: seismictoss bounce strength foulplay
arc fling: circlethrow
arc aura: superpower
arc kiss+drain: drainingkiss
arc lick: lick
arc boo: astonish
arc swarm: infestation
arc scuffle: playrough flail
arc rage: thrash
arc snare: grassknot bind
arc wave: wavecrash

dash streak: tackle trailblaze
dash blur: quickattack aerialace upperhand shadowsneak suckerpunch
dash comet: extremespeed aquajet bravebird volttackle dragonrush flareblitz
dash heavy: takedown waterfall wildcharge flamecharge
dash heavy+boom: doubleedge
dash horn: headbutt ironhead zenheadbutt
dash spin: rapidspin gyroball rollout
dash loop: flipturn acrobatics uturn
dash punch: bulletpunch
dash flurry: outrage closecombat
dash drill: dive dig
dash wing: wingattack
dash cut: itsen phantomforce

bolt orb: focusblast
bolt dorb: venoshock electroball energyball shadowball nightdaze aurasphere
bolt flame: ember
bolt bubble: purifybubble
bolt leaf: magicalleaf leafage
bolt heart: mysticreturn
bolt rock: smackdown poltergeist
bolt junk: gunkshot
bolt shard: iceshard scaleshot
bolt needle: insightstrike pinmissile feint
bolt shuriken: watershuriken throwshuriken
bolt crescent: psychocut vacuumwave airslash
bolt pulse: waterpulse risingvoltage confusion nightshade terrainpulse
bolt wave: chillingwater shockwave expandingforce
bolt drop: watergun
bolt spray: brine acidspray mudshot
bolt steam: scald
bolt seed: bulletseed
bolt bomb: seedbomb
bolt glob: sludgebomb
bolt clod: sludge mudslap
bolt sand: scorchingsands
bolt bone: bonerush
bolt arrow: thunderarrow spiritshackle
bolt zap: thundershock
bolt glyph: fireblast
bolt fireorb: inferno
bolt orbit: voltswitch storedpower gigadrain mysticalfire
bolt lotus: crimsonlotus
bolt saturn: psychic
bolt prism: psyshock
bolt tri: extrasensory
bolt coin: payday
bolt flake: freezedry

beam pulse: darkpulse dragonpulse
beam solar: solarbeam
beam ray: icebeam
beam prism: aurorabeam
beam heavy: hyperbeam steelbeam
beam zig: psybeam
beam flash: flashcannon
beam zap: chargebeam
beam jet: hydropump
beam cannon: hydrocannon

cone stream: flamethrower frostbreath dragonbreath
cone haze: heatwave smog
cone puff: incinerate
cone over: overheat
cone gust: icywind
cone powder: powdersnow
cone wave: sludgewave
cone cloud: clearsmog
cone spit: acid waterspout

burst roar: growl snarl freezegrowl
burst dots: confide
burst anger: swagger
burst glare: scaryface babydolleyes
burst stars: swift
burst fan: tailwhip
burst zzz: yawn
burst hearts: playnice charm
burst notes: uproar alluringvoice
burst squiggle: tickle psychout
burst jag: screech psychicnoise metalsound
burst rings: hypervoice disarmingvoice
burst gleam: leer
burst ripple: supersonic eerieimpulse
burst kiss: sweetkiss
burst dazzle: dazzlinggleam
burst cheer: coaching
burst zapring: thunderwave
burst forks: discharge
burst web: electroweb stringshot
burst spiral: hypnosis confuseray
burst seeds: leechseed
burst leaves: razorleaf
burst powder: sleeppowder poisonpowder
burst drip: toxic
burst tears: faketears
burst swell: muddywater
burst tide: surf
burst blades: aircutter
burst feathers: featherdance
burst stomp: bulldoze
burst quake: earthquake
burst flames: burningjealousy
burst plume: lavaplume
burst twist: twister
burst wisps: willowisp
bolt bouncer: bouncybubble
bolt buzz: buzzybuzz
dash slide: sizzlyslide
bolt glow: glitzyglow
burst bad: baddybad
fall sappy: sappyseed
fall crystals: freezyfrost
fall swirl: sparklyswirl

fall boulders: rockslide
fall block: rocktomb
fall relic: ancientpower
fall edge: stoneedge
fall gem: powergem
fall chunk: rockblast
fall rock: rockthrow
fall storm: blizzard verdantstorm sandtempest
fall spears: iciclespear
fall icicle: iciclecrash
fall vortex: firespin leafstorm whirlpool hurricane sandtomb
fall burst: blastburn
fall pillar: firepledge
fall geyser: waterpledge
fall thicket: grasspledge
fall bolt: thunderbolt
fall bolt+storm: thunder
fall petals: petalblizzard
fall roots: frenzyplant
fall meteor: dracometeor
fall moon: moonblast
fall curse: hex
fall rain: curerain
fall erupt: earthpower

self curl: defensecurl withdraw
self brace: endure
self dome: protect
self swords: swordsdance
self steam: workup
self shatter: shellsmash
self howl: howl
self sun: morningsun synthesis
self blank: amnesia
self speed: agility
self calm: calmmind
self gleam: honeclaws
self idea: nastyplot
self flex: bulkup
self eye: detect
self sprout: growth
self dew: lifedew
self coil: dragondance
self moon: moonlight
self melt: acidarmor
self polish: rockpolish
self plate: irondefense
self charge: charge
self feathers: roost
arc cross: crosspoison
arc bite: bugbite
arc press: lunge
arc foot: pounce
arc rage: frostfrenzy
arc pecks: furyattack
arc grab: ripoff
arc stab: smartstrike
arc spin: steelroller
arc tail: poisontail
arc claw+crack: crushclaw
beam heavy: meteorbeam
bolt bomb: pollenpuff
bolt wave: fairywind
bolt pulse+drain: absorb
burst plume: ragingfury
burst jag: bugbuzz
burst squiggle: strugglebug
burst glare: glare
burst tears: tearfullook
burst forks+drain: paraboliccharge
dash punch: machpunch
dash horn+boom: headsmash
self plate: harden
self blank: slackoff
`;

/** Moves show their own pictures (false = every move keeps its kind's plain look). */
export const OWN_FX = true;
export const FX: Record<string, { way: FxWay; fx: string }> = {};
for (const line of TABLE.split('\n')) { const i = line.indexOf(':'); if (i < 0) continue; const [way, fx] = line.slice(0, i).trim().split(' ') as [FxWay, string]; for (const id of line.slice(i + 1).trim().split(/\s+/)) FX[id] = { way, fx }; }

/** Moves that come down where you point here, whatever the rule of thumb in moves.ts says: a pledge is a pillar, a storm a storm. */
export const WAY: Record<string, FxWay> = { waterpledge: 'fall', firepledge: 'fall', grasspledge: 'fall', curerain: 'fall', sandtempest: 'fall', verdantstorm: 'fall', ragingfury: 'burst', crushclaw: 'arc', bouncybubble: 'bolt', sizzlyslide: 'dash', baddybad: 'burst', sappyseed: 'fall', freezyfrost: 'fall', sparklyswirl: 'fall' };
/** A colour of its own, where the move's type would paint it wrong. */
export const TINT: Record<string, string> = { magicalleaf: 'rainbow', aurorabeam: 'rainbow', muddywater: 'ground', moonblast: 'moon', moonlight: 'moon', morningsun: 'gold', willowisp: 'bluefire', powergem: 'light', dazzlinggleam: 'light', lavaplume: 'lava', earthpower: 'lava', payday: 'gold', scald: 'water', hex: 'ghost', glare: 'gold' };

/** What a move without a line gets: something fitting from its flags and its name. */
export function fxDefault(way: FxWay, id: string, f: Record<string, number>): string {
  switch (way) {
    case 'arc': return f.punch ? 'fist' : f.bite ? 'bite' : f.slicing ? 'slash' : /kick/.test(id) ? 'kick' : /tail/.test(id) ? 'tail' : /wing/.test(id) ? 'wing' : /claw|scratch/.test(id) ? 'claw' : /whip|lash/.test(id) ? 'whip' : /horn|drill|peck|jab|needle|sting/.test(id) ? 'stab' : /slam|press|crash|stomp/.test(id) ? 'press' : 'swat';
    case 'dash': return /spin|roll|wheel/.test(id) ? 'spin' : /punch/.test(id) ? 'flurry' : /head|horn/.test(id) ? 'horn' : 'streak';
    default: return '';
  }
}
/** The own shape of a look ('' = none) and its extras. */
const parts = new Map<string, [string, string[]]>();
export function fxOf(look: string): [string, string[]] { let q = parts.get(look); if (!q) { const i = look.indexOf(':'), j = look.indexOf('.', Math.max(0, i)); const l = i < 0 ? [] : look.slice(i + 1, j < 0 ? undefined : j).split('+'); q = [l[0] ?? '', l.slice(1)]; parts.set(look, q); } return q; }
