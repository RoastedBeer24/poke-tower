// 포켓몬 카드 배틀's Pokemon cards (client/src/data/tcgcards.json): who is in, with which ability and moves, is written by hand below; HP, PP, damage and what a move does come from the game's own data by one set of rules. A card may only have an ability the Pokemon really has and moves it really learns (checked here).
// Run: cd client && npx vite-node ../tools/tcgcards.ts [-v]. The rules that read them: client/src/game/games/tcg/. `ex:` = an ex card (strong as a CARD, not because the Pokemon is strong in the main games), `*` = 미니 (half the HP, one point, a nuisance; `>` = the 포모나 form it becomes). `2:` = one more card of a Pokemon that has one already. `#pomona`, `#form` = from there on the cards of that set (collect.ts). A fourth column = what turns the card (`[폼체인지]`, `[합체]`), a line with `+` = one more side of the card above it (its look, ability, moves, what turns it on); `sp=look` = a front that is not the species' plain look.
import { readFileSync, writeFileSync } from 'node:fs';
import { Dex, eggMoves, isLegendary, koAbility, koMove, koSpecies, levelMoves, prevoOf, species, tmMoves } from '../client/src/game/dex';

export const TABLE = `
venusaur|overgrow|razorleaf petaldance
charizard|blaze|firefang heatwave
blastoise|raindish|waterpulse hydropump rapidspin
pidgeot|keeneye|hurricane roost
arbok|intimidate|glare gunkshot
sandslash|sandrush|earthquake rapidspin
nidoking|poisonpoint|poisonjab earthquake megahorn
ninetales|drought|willowisp flamethrower
vileplume|effectspore|stunspore gigadrain petalblizzard
sunflora|solarpower|sunnyday solarbeam
arcanine|intimidate|extremespeed flareblitz
poliwrath|waterabsorb|dynamicpunch waterfall
alakazam|magicguard|psychic recover
machamp|noguard|dynamicpunch crosschop
tentacruel|liquidooze|acidspray surf
golem|sturdy|stealthrock stoneedge explosion
rapidash|flashfire|flamecharge highhorsepower flareblitz
slowbro|owntempo|yawn surf
cloyster|skilllink|iciclespear shellsmash
gengar|cursedbody|willowisp hex shadowball
exeggutor|harvest|leechseed psyshock
marowak|rockhead|bonerush doubleedge
hitmonchan|ironfist|machpunch counter
weezing|levitate|willowisp sludgebomb destinybond
rhyperior|solidrock|rockwrecker earthquake
kangaskhan|scrappy|fakeout doubleedge
starmie|naturalcure|rapidspin hydropump psyshock
scizor|technician|bulletpunch swordsdance
jynx|dryskin|sing icebeam
electivire|motordrive|wildcharge icepunch
tauros|sheerforce|zenheadbutt gigaimpact
gyarados|moxie|dragondance waterfall
lapras|waterabsorb|sing icebeam surf
vaporeon|hydration|wish surf
jolteon|voltabsorb|thunderbolt doublekick
flareon|flashfire|flamecharge flareblitz
articuno|pressure|blizzard roost
zapdos|static|discharge roost
moltres|flamebody|willowisp heatwave
dragonite|innerfocus|extremespeed hurricane
mewtwo|pressure|aurasphere psystrike
mew|synchronize|psychic softboiled
meganium|overgrow|petalblizzard reflect synthesis
typhlosion|blaze|eruption flamewheel
feraligatr|sheerforce|crunch waterfall
ledian|meteorfist|uturn machpunch
crobat|infiltrator|crosspoison uturn
xatu|magicbounce|thunderwave psychic
ampharos|static|thunderbolt cottonguard
azumarill|hugepower|aquajet playrough
politoed|drizzle|surf perishsong
quagsire|unaware|earthquake recover
espeon|magicbounce|storedpower calmmind
umbreon|synchronize|wish foulplay
honchkrow|moxie|nightslash bravebird
slowking|regenerator|chillyreception psychic
wobbuffet|shadowtag|counter mirrorcoat destinybond
gliscor|poisonheal|earthquake protect
steelix|sturdy|gyroball earthquake
heracross|guts|megahorn closecombat
weavile|pressure|iceshard knockoff nightslash
corsola|naturalcure|recover powergem
skarmory|sturdy|whirlwind steelwing spikes
houndoom|flashfire|willowisp darkpulse
porygonz|adaptability|triattack nastyplot
blissey|naturalcure|softboiled healbell seismictoss
raikou|pressure|calmmind thunderbolt
entei|innerfocus|sacredfire extremespeed
suicune|pressure|calmmind scald
tyranitar|sandstream|crunch rockslide
celebi|naturalcure|gigadrain psychic healbell
sceptile|overgrow|leafblade leafstorm
blaziken|speedboost|blazekick closecombat
swampert|torrent|earthquake waterfall
mightyena|intimidate|crunch suckerpunch
shiftry|chlorophyll|fakeout leafblade
pelipper|drizzle|hurricane roost
gardevoir|synchronize|moonblast psychic
breloom|technician|spore machpunch
slaking|truant|slackoff gigaimpact
aggron|rockhead|headsmash ironhead
medicham|purepower|zenheadbutt highjumpkick
sharpedo|roughskin|crunch aquajet
torkoal|drought|lavaplume rapidspin
flygon|levitate|earthpower uturn
altaria|naturalcure|cottonguard dragonpulse
zangoose|immunity|swordsdance crushclaw closecombat
milotic|marvelscale|mirrorcoat scald recover
banette|frisk|willowisp shadowclaw destinybond
dusknoir|frisk|firepunch shadowpunch
absol|superluck|nightslash swordsdance
walrein|icebody|blizzard superfang
salamence|intimidate|dragondance dragonclaw
metagross|clearbody|meteormash bulletpunch
torterra|overgrow|woodhammer earthquake
infernape|ironfist|machpunch closecombat
staraptor|reckless|bravebird closecombat
luxray|intimidate|wildcharge crunch
roserade|poisonpoint|toxicspikes energyball
garchomp|roughskin|dragonclaw earthquake
lucario|justified|aurasphere closecombat
hippowdon|sandstream|earthquake slackoff
drapion|battlearmor|knockoff crosspoison
toxicroak|dryskin|poisonjab suckerpunch drainpunch
abomasnow|snowwarning|woodhammer iceshard
magnezone|magnetpull|thunderbolt flashcannon
mamoswine|thickfat|iciclecrash earthquake
gallade|sharpness|psychocut sacredsword
froslass|cursedbody|icebeam destinybond spite
rotom|levitate|willowisp discharge
togekiss|serenegrace|airslash dazzlinggleam
cresselia|levitate|moonlight psyshock
darkrai|baddreams|hypnosis darkpulse
giratina|pressure|shadowforce dragonbreath
serperior|contrary|leafstorm glare
excadrill|sandrush|drillrun ironhead
conkeldurr|guts|drainpunch hammerarm
krookodile|intimidate|knockoff earthquake
zoroark|illusion|nightslash darkpulse
chandelure|flashfire|shadowball overheat
haxorus|moldbreaker|dragondance outrage
ferrothorn|ironbarbs|gyroball powerwhip
reuniclus|magicguard|psychic recover
hydreigon|levitate|dracometeor darkpulse
volcarona|flamebody|bugbuzz fierydance
whimsicott|prankster|stunspore moonblast
amoonguss|regenerator|spore sludgebomb
greninja|torrent|watershuriken nightslash
talonflame|flamebody|flareblitz bravebird
aegislash|stancechange|kingsshield ironhead
sylveon|pixilate|hypervoice wish
goodra|gooey|dragonpulse muddywater
hawlucha|limber|highjumpkick acrobatics
noivern|infiltrator|boomburst dragonpulse
decidueye|longreach|spiritshackle leafblade
incineroar|intimidate|fakeout darkestlariat partingshot
primarina|torrent|sparklingaria moonblast
lycanroc|sandrush|accelerock stoneedge
toxapex|regenerator|recover toxic banefulbunker
tsareena|queenlymajesty|powerwhip tropkick
mimikyu|disguise|shadowsneak playrough
kommoo|soundproof|clangingscales closecombat
tapukoko|electricsurge|voltswitch dazzlinggleam
tapulele|psychicsurge|psychic moonblast
rillaboom|grassysurge|drumbeating woodhammer
cinderace|libero|pyroball uturn
inteleon|sniper|snipeshot icebeam
corviknight|pressure|bodypress bravebird
toxtricity|punkrock|overdrive sludgewave
hatterene|magicbounce|psychic dazzlinggleam
grimmsnarl|prankster|thunderwave spiritbreak foulplay
dragapult|infiltrator|dragondarts willowisp
regidrago|dragonsmaw|dragonenergy dragonclaw
urshifu|unseenfist|closecombat wickedblow
ursaluna|guts|facade earthquake
annihilape|defiant|ragefist drainpunch
kingambit|supremeoverlord|kowtowcleave ironhead
garganacl|purifyingsalt|saltcure recover
gholdengo|goodasgold|makeitrain shadowball
tinkaton|moldbreaker|gigatonhammer knockoff
clodsire|waterabsorb|toxic earthquake recover
ex:venusaur|chlorophyll|sleeppowder gigadrain solarbeam
ex:charizard|solarpower|flamethrower blastburn
ex:blastoise|raindish|waterpulse hydropump
ex:gengar|cursedbody|shadowball destinybond hypnosis
ex:snorlax|thickfat|bodyslam gigaimpact
ex:slowbro|regenerator|slackoff psychic
ex:dragonite|multiscale|dragondance dragonrush
ex:mewtwo|pressure|psystrike recover
ex:tyranitar|sandstream|crunch stoneedge
ex:crobat|infiltrator|crosspoison uturn
ex:kingdra|swiftswim|dragondance hydropump
ex:flygon|levitate|earthpower uturn
ex:absol|superluck|swordsdance nightslash suckerpunch
ex:gardevoir|synchronize|psychic moonblast
ex:metagross|clearbody|bulletpunch meteormash earthquake
ex:rayquaza|airlock|extremespeed dragonascent
ex:garchomp|roughskin|dragonclaw earthquake
ex:lucario|innerfocus|swordsdance aurasphere closecombat
ex:dusknoir|pressure|spite shadowpunch
ex:whimsicott|prankster|leechseed moonblast tailwind
ex:volcarona|flamebody|quiverdance fierydance
ex:greninja|protean|watershuriken icebeam
ex:mimikyu|disguise|swordsdance playrough
ex:tapukoko|electricsurge|voltswitch thunderbolt
ex:corviknight|pressure|irondefense bodypress bravebird
ex:ursaluna|guts|headlongrush facade
*pikachu|static|nuzzle electroball
*eevee|adaptability|quickattack helpinghand
*plusle|plus|nuzzle helpinghand
*minun|minus|nuzzle faketears
*emolga|motordrive|nuzzle voltswitch
*pachirisu|voltabsorb|nuzzle superfang
*dedenne|pickup|nuzzle uturn
*togedemaru|ironbarbs|zingzap spikyshield
*spinda|owntempo|teeterdance rapidspin
*luvdisc|hydration|sweetkiss waterpulse
*delibird|vitalspirit|present icywind
*sableye|prankster|willowisp foulplay
*mawile|intimidate|faketears playrough
*klefki|prankster|thunderwave playrough
#pomona
musharnapomona|cursedbody|terrorgas hex
starmiepomona|colorchange|throwshuriken nightslash
noctowlpomona|harvest|forestrap hornleech
mightyenapomona|tangledfeet|frostfrenzy iceshard
toxicroakpomona|toxicchain|hottoxic sludgewave
dragalgepomona|flamebody|hottoxic dragonpulse
tsareenapomona|pixilate|queensheels rapidspin
swannapomona|fairyaura|magicalmelody drainingkiss
dustoxpomona|shielddust|icedance toxic
lucariopomona|mummy|shadowbone earthquake
auroruspomona|drizzle|curerain hydropump
ex:musharnapomona|levitate|terrorgas infernalparade
ex:starmiepomona|protean|throwshuriken psychocut uturn
ex:noctowlpomona|grassysurge|forestrap woodhammer playrough
ex:mightyenapomona|sheerforce|frostfrenzy psychicfangs
ex:toxicroakpomona|adaptability|hottoxic gunkshot venoshock
ex:dragalgepomona|adaptability|hottoxic dracometeor
ex:tsareenapomona|queenlyradiance|queensheels tropkick
ex:swannapomona|mistysurge|magicalmelody moonblast
ex:dustoxpomona|icescales|icedance sludgebomb
ex:lucariopomona|guarddog|finalstand shadowbone closecombat
ex:auroruspomona|refrigerate|curerain hypervoice
*munna>musharnapomona|synchronize|yawn psybeam
*staryu>starmiepomona|illuminate|rapidspin recover
*hoothoot>noctowlpomona|insomnia|hypnosis peck
*poochyena>mightyenapomona|runaway|suckerpunch bite
*croagunk>toxicroakpomona|poisontouch|poisonjab fakeout
*skrelp>dragalgepomona|poisontouch|acid waterpulse
*steenee>tsareenapomona|oblivious|rapidspin razorleaf
*ducklett>swannapomona|keeneye|wingattack roost
*cascoon>dustoxpomona|shedskin|harden poisonsting
*riolu>lucariopomona|innerfocus|quickattack forcepalm
*amaura>auroruspomona|refrigerate|icywind thunderwave
jumpluff|infiltrator|uturn leechseed sleeppowder
empoleon|torrent|hydropump flashcannon
parasect|effectspore|spore xscissor
tropius|harvest|airslash leafstorm
samurott|torrent|waveslice razorshell
whiscash|oblivious|dragonchomp earthquake
bronzong|levitate|gyroball psychic
palossand|watercompaction|shoreup earthpower
kricketune|sharpmelody|bugbuzz sing
dewgong|thickfat|acrobaticdance liquidation
probopass|steelworker|tripleunit thunderwave
vespiquen|queenscommand|attackorder defendorder
ariados|keenpincer|leechlife toxicthread
beautifly|gorgeouswings|bugbuzz quiverdance
simisear|simianmastery|flareblitz acrobatics
#form
ex:aegislash|stancechange:0|kingsshield shadowsneak ironhead|strike>1
+aegislashblade|stancechange:1|kingsshield sacredsword ironhead|prep:kingsshield>0
ex:meloetta|serenegrace|relicsong psychic|use:relicsong>1
+meloettapirouette|serenegrace|relicsong closecombat|use:relicsong>0
ex:palafin|zerotohero:0|flipturn jetpunch|leave>1
+palafinhero|zerotohero:1|jetpunch wavecrash
ex:zygarde|powerconstruct:0|landswrath extremespeed|half>1
+zygardecomplete|powerconstruct:1|thousandarrows coreenforcer
ex:hoopa|magician|shadowball psyshock|item:prisonbottle>1
+hoopaunbound|magician|hyperspacefury knockoff|till:3>0
ex:zacian|intrepidsword|playrough sacredsword|tool:rustedsword>1
+zaciancrowned|intrepidsword|behemothblade sacredsword|notool:rustedsword>0
ex:rotom|levitate|voltswitch shadowball|item:rotomcatalog>*
+rotomheat|levitate|overheat thunderbolt|item:rotomcatalog>*
+rotomwash|levitate|hydropump thunderbolt|item:rotomcatalog>*
+rotomfrost|levitate|blizzard thunderbolt|item:rotomcatalog>*
+rotomfan|levitate|airslash thunderbolt|item:rotomcatalog>*
+rotommow|levitate|leafstorm thunderbolt|item:rotomcatalog>*
ex:giratina|pressure|dragonclaw willowisp|tool:griseousorb>1
+giratinaorigin|levitate|shadowforce dracometeor|notool:griseousorb>0
ex:ogerpon|defiant|ivycudgel@Grass hornleech|item:ogremask>*
+ogerponwellspring|waterabsorb|ivycudgel@Water hornleech|item:ogremask>*
+ogerponhearthflame|moldbreaker|ivycudgel@Fire woodhammer|item:ogremask>*
+ogerponcornerstone|sturdy|ivycudgel@Rock spikyshield|item:ogremask>*
ex:kyurem|pressure|glaciate dragonpulse|fuse:reshiram>1 fuse:zekrom>2
+kyuremwhite|turboblaze|iceburn fusionflare
+kyuremblack|teravolt|freezeshock fusionbolt
ex:calyrex|unnerve|leechseed gigadrain psychic|fuse:glastrier>1 fuse:spectrier>2
+calyrexice|asoneglastrier|glaciallance highhorsepower
+calyrexshadow|asonespectrier|astralbarrage psychic
ex:necrozma|prismarmor|photongeyser moonlight|fuse:solgaleo>1 fuse:lunala>2
+necrozmaduskmane|prismarmor|sunsteelstrike photongeyser|half>3
+necrozmadawnwings|prismarmor|moongeistbeam photongeyser|half>3
+necrozmaultra|neuroforce|photongeyser dragonpulse
meloetta|serenegrace|relicsong sing psyshock|use:relicsong>1
+meloettapirouette|serenegrace|relicsong uturn brickbreak|use:relicsong>0
cramorant|gulpmissile:0|surf airslash|use:surf>1
+cramorantgulping|gulpmissile:1|drillpeck roost|struck>0
keldeo|justified|surf sacredsword|half>1
+keldeoresolute|justified|secretsword closecombat
minior=miniormeteor|shieldsdown:0|powergem stealthrock|half>1
+minior|shieldsdown:1|acrobatics powergem|over>0
darmanitan|zenmode:0|firepunch flareblitz|half>1
+darmanitanzen|zenmode:1|psychic flamethrower|over>0
darmanitangalar|zenmode:2|icepunch iciclecrash|half>1
+darmanitangalarzen|zenmode:3|flareblitz iciclecrash|over>0
terapagos|terashift|rapidspin earthpower|out>1
+terapagosterastal|terashell|terastarstorm earthpower|leave>0 tera>2
+terapagosstellar|teraformzero|terastarstorm earthpower
cherrim|flowergift:0|gigadrain leechseed|wx:sun>1
+cherrimsunshine|flowergift:1|solarbeam weatherball@Fire=80|nowx:sun>0
wishiwashi|schooling:0|waterpulse helpinghand|bench:3>1
+wishiwashischool|schooling:1|surf earthquake|few:3>0
eiscue|iceface:0|icebeam surf|block>1
+eiscuenoice|iceface:1|iciclecrash liquidation|wx:snow>0
palafin|zerotohero:0|flipturn aquajet|leave>1
+palafinhero|zerotohero:1|jetpunch icepunch closecombat
shaymin|naturalcure|energyball synthesis|item:gracidea>1
+shayminsky|serenegrace|airslash seedflare|frz>0
landorus|sandforce|earthpower rockslide|item:revealglass>1
+landorustherian|intimidate|earthquake uturn|item:revealglass>0
thundurus|prankster|thunderwave thunderbolt|item:revealglass>1
+thundurustherian|voltabsorb|wildboltstorm voltswitch|item:revealglass>0
tornadus|prankster|tailwind airslash|item:revealglass>1
+tornadustherian|regenerator|bleakwindstorm uturn|item:revealglass>0
enamorus|contrary|superpower moonblast|item:revealglass>1
+enamorustherian|overcoat|springtidestorm earthpower|item:revealglass>0
zamazenta|dauntlessshield|closecombat irondefense|tool:rustedshield>1
+zamazentacrowned|dauntlessshield|behemothbash bodypress|notool:rustedshield>0
deoxys|pressure|psychic shadowball|end>1
+deoxysattack|pressure|psychoboost superpower|end>2
+deoxysdefense|pressure|recover psyshock|end>3
+deoxysspeed|pressure|extremespeed psychic|end>1
oricorio|dancer|revelationdance@Fire roost|fd:electric>1 fd:psychic>2 fd:misty>3
+oricoriopompom|dancer|revelationdance@Electric airslash|nofd:electric>0
+oricoriopau|dancer|revelationdance@Psychic airslash|nofd:psychic>0
+oricoriosensu|dancer|revelationdance@Ghost airslash|nofd:misty>0
zygarde=zygarde10|powerconstruct:2|extremespeed bite|till:2>1
+zygarde|powerconstruct:0|landswrath dragonpulse|half>2
+zygardecomplete|powerconstruct:1|coreenforcer thousandarrows
xerneas=xerneasneutral|fairyaura|geomancy megahorn|use:geomancy>1
+xerneas|fairyaura|moonblast closecombat|leave>0
wormadam|overcoat|energyball bugbuzz|wx:sand>1 wx:snow>2
+wormadamsandy|overcoat|earthquake bugbuzz|nowx:sand>0
+wormadamtrash|overcoat|flashcannon bugbuzz|nowx:snow>0
sawsbuck|serenegrace|hornleech headbutt|wx:sun>1 wx:sand>2 wx:snow>3
+sawsbucksummer|chlorophyll|solarbeam wildcharge|nowx:sun>0
+sawsbuckautumn|sapsipper|megahorn hornleech|nowx:sand>0
+sawsbuckwinter|sapsipper|doubleedge leechseed|nowx:snow>0
hoopa|magician|hyperspacehole psychic|item:prisonbottle>1
+hoopaunbound|magician|hyperspacefury thunderpunch|till:3>0
ogerpon|defiant|ivycudgel@Grass leechseed|item:ogremask>*
+ogerponwellspring|waterabsorb|ivycudgel@Water synthesis|item:ogremask>*
+ogerponhearthflame|moldbreaker|ivycudgel@Fire lowkick|item:ogremask>*
+ogerponcornerstone|sturdy|ivycudgel@Rock counter|item:ogremask>*
reshiram|turboblaze|blueflare dragonpulse
zekrom|teravolt|boltstrike dragonclaw
glastrier|chillingneigh|iciclecrash highhorsepower
spectrier|grimneigh|shadowball hex
solgaleo|fullmetalbody|sunsteelstrike zenheadbutt
lunala|shadowshield|moongeistbeam psyshock
silvally|rkssystem|multiattack partingshot
*morpeko|hungerswitch:0|aurawheel@Electric quickattack|end>1
+morpekohangry|hungerswitch:1|aurawheel@Dark bite|end>0
*castform|forecast|weatherball@Normal icywind|wx:sun>1 wx:rain>2 wx:snow>3
+castformsunny|forecast|weatherball@Fire=70 solarbeam|nowx:sun>0
+castformrainy|forecast|weatherball@Water=70 thunderbolt|nowx:rain>0
+castformsnowy|forecast|weatherball@Ice=70 blizzard|nowx:snow>0
*ditto|imposter|transform
*tatsugiri|commander|icywind waterpulse
*maushold|cheekpouch|populationbomb helpinghand|bench:4>1
+mausholdfour|technician|populationbomb superfang|few:4>0
*gimmighoul|rattled:0|nastyplot powergem|struck>1
+gimmighoulroaming|runaway|hex shadowball|leave>0
#alola
ninetalesalola|snowwarning|blizzard moonblast
raichualola|surgesurfer|thunderbolt psychic
marowakalola|rockhead|flareblitz shadowbone
exeggutoralola|harvest|dragonhammer woodhammer
mukalola|poisontouch|gunkshot knockoff
golemalola|galvanize|doubleedge explosion
sandslashalola|slushrush|iciclecrash ironhead
persianalola|furcoat|foulplay partingshot
dugtrioalola|tanglinghair|earthquake ironhead
raticatealola|thickfat|crunch swordsdance|totem
nihilego|beastboost:1|sludgewave powergem|ub
pheromosa|beastboost:2|highjumpkick uturn|ub
xurkitree|beastboost|thunderbolt hypnosis|ub
guzzlord|beastboost|dragonrush crunch|ub
naganadel|beastboost|dracometeor sludgebomb|ub
stakataka|beastboost:1|gyroball stealthrock|ub
blacephalon|beastboost|mindblown shadowball|ub
tapubulu|grassysurge|woodhammer naturesmadness
tapufini|mistysurge|muddywater moonblast
toucannon|skilllink|rockblast beakblast
gumshoos|strongjaw|crunch superfang|totem
vikavolt|levitate|bugbuzz thunderbolt|totem
crabominable|ironfist|icehammer brickbreak
mudsdale|stamina|highhorsepower bodypress
araquanid|waterbubble|liquidation leechlife|totem
lurantis|contrary|leafstorm xscissor|totem
shiinotic|illuminate|strengthsap moonblast
salazzle|corrosion|toxic flamethrower|totem
bewear|fluffy|doubleedge hammerarm
oranguru|innerfocus|psychic instruct
turtonator|shellarmor|overheat bodypress
drampa|berserk|hypervoice dragonpulse
dhelmise|steelworker|anchorshot powerwhip
marshadow|technician|spectralthief shadowsneak
ex:decidueye|overgrow|spiritshackle leafstorm
ex:incineroar|blaze|darkestlariat flareblitz
ex:primarina|liquidvoice|sparklingaria disarmingvoice
ex:buzzwole|beastboost|superpower leechlife|ub
ex:celesteela|beastboost|heavyslam leechseed|ub
ex:kartana|beastboost|leafblade sacredsword|ub
ex:golisopod|emergencyexit|liquidation firstimpression
ex:zeraora|voltabsorb|plasmafists closecombat
ex:magearna|soulheart|fleurcannon flashcannon
ex:melmetal|ironfist|doubleironbash thunderpunch
*komala|comatose|woodhammer yawn
*pyukumuku|innardsout|toxic recover
*comfey|triage|drainingkiss floralhealing
*ribombee|shielddust|pollenpuff stunspore
*bruxish|dazzling|psychicfangs aquajet
*passimian|defiant|brickbreak uturn
#galar
rapidashgalar|runaway|psychocut playrough
slowbrogalar|quickdraw|shellsidearm psychic
slowkinggalar|regenerator|eeriespell sludgebomb
weezinggalar|neutralizinggas|strangesteam sludgebomb
stunfiskgalar|mimicry|snaptrap earthquake
obstagoon|guts|facade obstruct
perrserker|steelyspirit|ironhead closecombat
cursola|perishbody|strengthsap shadowball
sirfetchd|scrappy|meteorassault leafblade
mrrime|icebody|tripleaxel psychic
runerigus|wanderingspirit|shadowclaw earthquake
articunogalar|competitive|freezingglare hurricane
zapdosgalar|defiant|thunderouskick bravebird
moltresgalar|berserk|fierywrath hurricane
orbeetle|swarm|psychic reflect
drednaw|strongjaw|jawlock liquidation
coalossal|steamengine|stoneedge heatcrash
flapple|hustle|gravapple dragonrush
appletun|thickfat|appleacid leechseed
sandaconda|sandspit|earthquake glare
centiskorch|flamebody|firelash leechlife
alcremie|sweetveil|dazzlinggleam decorate
copperajah|sheerforce|ironhead highhorsepower
kingler|shellarmor|crabhammer swordsdance
butterfree|compoundeyes|bugbuzz sleeppowder
garbodor|aftermath|gunkshot toxicspikes
boltund|strongjaw|wildcharge psychicfangs
polteageist|cursedbody|shadowball shellsmash
barraskewda|swiftswim|liquidation flipturn
frosmoth|icescales|icebeam quiverdance
stonjourner|powerspot|rockslide stealthrock
indeedee|psychicsurge|expandingforce helpinghand
dracozolt|hustle|boltbeak dragonclaw
dracovish|strongjaw|fishiousrend dragonrush
ex:rillaboom|grassysurge|drumbeating highhorsepower
ex:cinderace|libero|pyroball highjumpkick
ex:inteleon|torrent|snipeshot airslash
ex:dragapult|cursedbody|dragondarts phantomforce
ex:duraludon|stalwart|dracometeor flashcannon
ex:urshifu=urshifurapidstrike|unseenfist|surgingstrikes closecombat
ex:spectrier|grimneigh|shadowball nastyplot
ex:regieleki|transistor|thundercage extremespeed
ex:zamazenta=zamazentacrowned|dauntlessshield|behemothbash closecombat
ex:eternatus|pressure|dynamaxcannon sludgewave
*meowth|technician|payday fakeout
*grookey|grassysurge|razorleaf fakeout
*scorbunny|libero|flamecharge doublekick
*sobble|sniper|waterpulse uturn
*wooloo|fluffy|doublekick cottonguard
*yamper|ballfetch|nuzzle playrough
#hisui
arcaninehisui|rockhead|firefang! headsmash
electrodehisui|soundproof|energyball! chloroblast
goodrahisui|gooey|heavyslam! shelter
zoroarkhisui|illusion|bittermalice! knockoff
lilliganthisui|hustle|leafblade! victorydance
al:avalugghisui|strongjaw|icefang=70! mountaingale
al:braviaryhisui|tintedlens|esperwing=100! airslash
al:wyrdeer|intimidate|psyshieldbash=60! megahorn
al:luxray|intimidate|wildcharge! crunch
al:garchomp|roughskin|dragonclaw! earthquake
al:snorlax|thickfat|bodyslam! heavyslam
overqwil|intimidate|barbbarrage! spikes
basculegion|adaptability|lastrespects=40! wavecrash=130
sneasler|poisontouch|direclaw! closecombat
uxie|levitate|mysticalpower! yawn
mesprit|levitate|mysticalpower! healingwish
azelf|levitate|mysticalpower! explosion
heatran|flashfire|magmastorm! flashcannon
regigigas|slowstart|crushgrip! gigaimpact
manaphy|hydration|surf! takeheart
drifblim|aftermath|shadowball! acrobatics
spiritomb|infiltrator|darkpulse! willowisp
lopunny|limber|highjumpkick fakeout
mismagius|levitate|mysticalfire! confuseray
gastrodon|stormdrain|earthpower! recover
ambipom|technician|fakeout uturn
carnivine|levitate|powerwhip! leechseed
skuntank|aftermath|nightslash! toxic
magmortar|flamebody|flamethrower! thunderpunch
tangrowth|regenerator|gigadrain! stunspore
yanmega|speedboost|bugbuzz! airslash
bibarel|unaware|waterfall! superfang
leafeon|chlorophyll|leafblade! synthesis
glaceon|snowcloak|icebeam! mirrorcoat
ex:decidueyehisui|scrappy|triplearrows! leafblade
ex:typhlosionhisui|frisk|infernalparade! eruption
ex:samurotthisui|sharpness|ceaselessedge=80! razorshell=80
ex:zoroarkhisui|illusion|shadowball! hypervoice
ex:arcaninehisui|intimidate|ragingfury! rockslide
ex:kleavor|sharpness|stoneaxe! xscissor
ex:enamorus|cutecharm|moonblast! springtidestorm
ex:dialga|pressure|flashcannon=80! roaroftime=130|tool:adamantcrystal>1
+dialgaorigin|pressure|ironhead=70! dracometeor=110|notool:adamantcrystal>0
ex:palkia|pressure|aquatail! spacialrend=120|tool:lustrousglobe>1
+palkiaorigin|pressure|dragonpulse! hydropump|notool:lustrousglobe>0
ex:arceus|multitype|judgment! recover
*rowlet|longreach|razorleaf roost
*cyndaquil|flashfire|flamecharge smokescreen
*oshawott|shellarmor|aquajet razorshell
*shinx|intimidate|spark babydolleyes
*bidoof|unaware|superfang yawn
*chingling|levitate|confusion healbell
#paldea
greattusk|protosynthesis:0|rapidspin brickbreak headlongrush
screamtail|protosynthesis:1|sing wish playrough
brutebonnet|protosynthesis:0|spore suckerpunch seedbomb
slitherwing|protosynthesis:0|firstimpression leechlife closecombat
sandyshocks|protosynthesis:0|spikes thunderbolt earthpower
walkingwake|protosynthesis:0|flipturn hydrosteam dragonpulse
gougingfire|protosynthesis:1|burningbulwark dragonclaw flareblitz
ragingbolt|protosynthesis:0|calmmind thunderclap dracometeor
irontreads|quarkdrive:1|rapidspin stealthrock earthquake
ironbundle|quarkdrive:2|icywind flipturn hydropump
ironhands|quarkdrive:0|fakeout drainpunch wildcharge
ironjugulis|quarkdrive:0|tailwind airslash darkpulse
ironmoth|quarkdrive:0|acidspray fierydance overheat
ironthorns|quarkdrive:0|dragondance wildcharge stoneedge
ironleaves|quarkdrive:0|swordsdance leafblade psyblade
ironboulder|quarkdrive:2|zenheadbutt mightycleave
ironcrown|quarkdrive:0|voltswitch tachyoncutter expandingforce
wochien|tabletsofruin|leechseed ruination gigadrain
chienpao|swordofruin|iceshard suckerpunch iciclecrash
tinglu|vesselofruin|spikes ruination earthquake
chiyu|beadsofruin|snarl flamethrower overheat
pawmot|ironfist|revivalblessing machpunch thunderpunch
arboliva|seedsower|strengthsap terrainpulse energyball
armarouge|weakarmor|willowisp psyshock armorcannon
ceruledge|weakarmor|swordsdance shadowsneak bitterblade
bellibolt|electromorphosis|slackoff muddywater thunderbolt
kilowattrel|competitive|roost voltswitch hurricane
mabosstiff|guarddog|comeuppance jawlock playrough
grafaiai|poisontouch|partingshot knockoff gunkshot
brambleghast|windrider|strengthsap rapidspin phantomforce
espathra|opportunist|calmmind storedpower luminacrash
bombirdier|rockypayload|suckerpunch rockslide bravebird
dondozo|unaware|yawn liquidation wavecrash|fuse:tatsugiri>1
+dondozofull|unaware:1|orderup wavecrash
dachsbun|wellbakedbody|yawn playrough bodypress
ex:koraidon|orichalcumpulse|flamecharge dragonclaw collisioncourse
ex:miraidon|hadronengine|voltswitch dragonpulse electrodrift
ex:roaringmoon|protosynthesis:0|dragondance acrobatics crunch
ex:fluttermane|protosynthesis:0|mysticalfire shadowball moonblast
ex:ironvaliant|quarkdrive:0|swordsdance spiritbreak closecombat
ex:baxcalibur|thermalexchange|iceshard dragondance glaiverush
ex:gholdengo|goodasgold|nastyplot shadowball makeitrain
ex:meowscarada|protean|uturn knockoff flowertrick
ex:skeledirge|unaware|slackoff torchsong shadowball
ex:quaquaval|moxie|rapidspin aquastep closecombat
*sprigatito|overgrow|leafage uturn
*fuecoco|unaware|yawn flamethrower
*quaxly|moxie|roost aquacutter
*pawmi|static|nuzzle machpunch
*fidough|owntempo|babydolleyes playrough
*wooperpaldea|poisonpoint|toxicspikes mudshot
#evil
golbat|infiltrator|thief poisonfang airslash
nidoqueen|sheerforce|poisonjab earthpower
raticate|hustle|covet superfang crunch
muk|stickyhold|toxic drainpunch gunkshot
swalot|liquidooze|yawn venoshock bodypress
seviper|shedskin|glare nightslash poisontail
crawdaunt|adaptability|swordsdance nightslash crabhammer
cacturne|waterabsorb|leechseed suckerpunch seedbomb
masquerain|intimidate|stunspore bugbuzz
delcatty|cutecharm|sing covet hypervoice
purugly|defiant|fakeout thief bodyslam
watchog|keeneye|confuseray superfang retaliate
scrafty|moxie|beatup drainpunch highjumpkick
cofagrigus|mummy|willowisp hex destinybond
eelektross|levitate|acidspray drainpunch thunderbolt
bisharp|defiant|metalburst nightslash ironhead
beheeyem|synchronize|trick psychic
klinklang|clearbody|shiftgear flashcannon
pyroar|unnerve|retaliate flamethrower hypervoice
clawitzer|megalauncher|waterpulse aurasphere darkpulse
dragalge|poisonpoint|toxicspikes sludgebomb dragonpulse
mienshao|reckless|fakeout retaliate highjumpkick
thievul|stakeout|thief foulplay partingshot
houndstone|fluffy|lastrespects crunch
lokix|tintedlens|firstimpression lashout
2:arbok|unnerve|thief poisonfang venoshock
2:weezing|neutralizinggas|smokescreen sludgebomb explosion
2:mightyena|savagefang|thief crunch
ex:persian|technician|payday covet playrough
ex:groudon|drought|stealthrock earthpower precipiceblades
ex:kyogre|drizzle|calmmind waterpulse originpulse
ex:yveltal|darkaura|suckerpunch oblivionwing
ex:camerupt|solidrock|lavaplume eruption
ex:sharpedo|speedboost|crunch waterfall destinybond
ex:liepard|unburden|trick thief nightslash
ex:malamar|contrary|switcheroo superpower foulplay
ex:hydreigon|levitate|beatup darkpulse dracometeor
ex:revavroom|filter|toxicspikes venoshock spinout
*zubat|innerfocus|confuseray thief
*ekans|shedskin|glare poisontail
*koffing|levitate|smokescreen venoshock
*murkrow|prankster|taunt drillpeck
*houndour|flashfire|willowisp beatup
*carvanha|roughskin|waterpulse crunch
*numel|oblivious|yawn earthpower
*glameow|limber|fakeout covet
*purrloin|unburden|faketears thief
*sandile|moxie|stealthrock crunch
*inkay|infiltrator|hypnosis foulplay
*varoom|overcoat|toxicspikes spinout
`;

interface Atk { m: string; t: string; c: number; d: number; k: string; con?: 1; f?: string; x?: Record<string, unknown> }
/** moves without damage: [PP, what they do] */
const Z: Record<string, [number, Record<string, unknown>]> = {
  sleeppowder: [1, { st: ['slp', 4] }], spore: [2, { st: ['slp', 6] }], hypnosis: [1, { st: ['slp', 4] }], lovelykiss: [1, { st: ['slp', 4] }], sing: [1, { st: ['slp', 3] }], yawn: [1, { st: ['slp', 3], draw: 1 }], stunspore: [1, { st: ['par', 4] }], thunderwave: [1, { st: ['par', 5] }], glare: [1, { st: ['par', 6] }], willowisp: [1, { st: ['brn', 5] }], poisonpowder: [1, { st: ['psn', 5] }], toxic: [1, { st: ['tox', 5] }], toxicthread: [1, { st: ['psn', 6], cut: 1 }], toxicspikes: [1, { st: ['psn', 6] }],
  confuseray: [1, { conf: 6 }], sweetkiss: [1, { conf: 5 }], teeterdance: [1, { conf: 6 }], swordsdance: [1, { grow: 40 }], nastyplot: [1, { grow: 40 }], dragondance: [1, { grow: 30, wall: 10 }], quiverdance: [1, { grow: 30, wall: 10 }], calmmind: [1, { grow: 20, wall: 20 }], shellsmash: [1, { grow: 60, open: 1 }], cottonguard: [1, { wall: 40 }], irondefense: [1, { wall: 40 }], recover: [2, { heal: 70 }], softboiled: [2, { heal: 70 }], slackoff: [2, { heal: 70 }], roost: [2, { heal: 70 }], milkdrink: [2, { heal: 70 }], synthesis: [2, { heal: 60, ease: 'sun' }], moonlight: [2, { heal: 60, ease: 'sun' }],
  wish: [2, { mend: 80 }], healbell: [1, { cure: 1, mend: 20 }], leechseed: [1, { cut: 1, heal: 20 }], reflect: [1, { screen: 'p' }], lightscreen: [1, { screen: 's' }], stealthrock: [1, { rock: 1 }], spikes: [1, { rock: 2 }], whirlwind: [1, { drag: 1 }], spite: [1, { cut: 2 }], perishsong: [2, { conf: 6, trap: 1 }], sunnyday: [1, { wx: 'sun', heal: 20 }], chillyreception: [1, { wx: 'snow', out: 1 }], partingshot: [1, { weaken: 30, out: 1 }], tailwind: [1, { pp: 2 }], helpinghand: [1, { pp: 2 }], faketears: [1, { conf: 3, grow: 20 }],
  terrorgas: [1, { flinch: 6, weaken: 20 }], magicalmelody: [1, { grow: 30, wall: 10 }], acrobaticdance: [1, { grow: 30, wall: 10 }], finalstand: [2, { grow: 50, wall: 20, me: 40 }], shoreup: [2, { heal: 60, ease: 'sand' }], defendorder: [1, { wall: 40 }], harden: [1, { wall: 20 }], transform: [1, { copy: 1 }], geomancy: [2, { grow: 20, wall: 10 }],
  floralhealing: [2, { mend: 70 }], instruct: [1, { pp: 2 }], strengthsap: [1, { weaken: 20, heal: 40 }], bulkup: [1, { grow: 20, wall: 20 }],
  shelter: [1, { wall: 40 }], victorydance: [1, { grow: 30, wall: 10 }], healingwish: [1, { mend: 90, me: 30 }], takeheart: [1, { cure: 1, grow: 20 }], smokescreen: [1, { weaken: 20 }], babydolleyes: [1, { weaken: 20 }],
  trick: [1, { rob: ['hand', 1] }], switcheroo: [1, { rob: ['hand', 1] }], taunt: [1, { gag: 1, draw: 1 }], shiftgear: [1, { grow: 30, wall: 10 }],
  revivalblessing: [2, { back: 1, heal: 30 }], burningbulwark: [2, { re: 'protect' }], comeuppance: [2, { re: 'counter' }],
  decorate: [1, { pp: 2 }], obstruct: [2, { re: 'protect' }], protect: [2, { re: 'protect' }], kingsshield: [2, { re: 'protect' }], spikyshield: [2, { re: 'protect' }], banefulbunker: [2, { re: 'protect' }], counter: [2, { re: 'counter' }], metalburst: [2, { re: 'counter' }], mirrorcoat: [2, { re: 'mirrorcoat' }], destinybond: [3, { re: 'destinybond' }],
};
/** blows the rules below don't read rightly: [PP, damage, what else] */
const H: Record<string, [number, number, Record<string, unknown>?]> = {
  suckerpunch: [2, 60, { re: 'suckerpunch' }], superfang: [2, 60, { sure: 1 }], naturesmadness: [2, 60, { sure: 1 }], seismictoss: [2, 60, { sure: 1 }], guillotine: [4, 130], leafstorm: [3, 120, { fade: 30 }], overheat: [3, 120, { fade: 30 }], dracometeor: [3, 120, { fade: 30 }], makeitrain: [4, 120, { spread: 10, draw: 1 }], explosion: [4, 190, { boom: 1, spread: 20 }], eruption: [4, 90, { fresh: 50 }], facade: [2, 60, { stself: 30 }], hex: [2, 50, { hex: 40 }], acrobatics: [2, 50, { bare: 40 }], storedpower: [2, 30, { stack: 10 }], ragefist: [2, 50, { avenge: 40 }], electroball: [2, 40, { stack: 10 }], gyroball: [3, 80, { avenge: 30 }], bodypress: [3, 80, { wallhit: 1 }],
  thief: [2, 50, { rob: ['tool', 1] }], covet: [1, 30, { rob: ['pp', 1] }], beatup: [2, 30, { gang: 10 }], lashout: [2, 50, { loot: 50 }], throatchop: [3, 70, { gag: 1 }], retaliate: [2, 50, { grief: 40 }], oblivionwing: [3, 70, { drain: 1 }], precipiceblades: [4, 120, { spread: 10 }], originpulse: [4, 110, { spread: 20 }], spinout: [3, 100, { open: 1 }],
  payday: [1, 20, { draw: 1 }], present: [1, 30, { mend: 20 }], solarbeam: [4, 120, { ease: 'sun' }], blizzard: [4, 100, { ease: 'snow', st: ['frz', 1], spread: 10 }], hurricane: [4, 110, { ease: 'rain', conf: 2 }], blastburn: [4, 150, { rest: 1 }], gigaimpact: [4, 150, { rest: 1 }], hyperbeam: [4, 150, { rest: 1 }], rockwrecker: [4, 150, { rest: 1 }], gigatonhammer: [4, 160, { rest: 1 }], shadowforce: [4, 120, { pierce: 1 }], extremespeed: [2, 50, { quick: 1 }], fakeout: [1, 20, { flinch: 6, quick: 1 }], dragonenergy: [4, 90, { fresh: 50 }], nuzzle: [1, 10, { st: ['par', 6] }], rapidspin: [1, 30, { spin: 1 }], knockoff: [2, 50, { knock: 1 }], foulplay: [3, 80, { foe: 1 }], saltcure: [2, 40, { trap: 1, cut: 1 }], spiritshackle: [3, 80, { trap: 1 }],
  psystrike: [4, 110, { pierce: 1 }], psyshock: [3, 80, { pierce: 1 }], dragonascent: [4, 130, { open: 1 }], headlongrush: [4, 130, { open: 1 }], closecombat: [4, 130, { open: 1 }], sacredsword: [3, 80, { pierce: 1 }], darkestlariat: [3, 80, { pierce: 1 }], triattack: [3, 80, { st: ['par', 2] }], outrage: [4, 140, { confme: 1 }], petaldance: [4, 140, { confme: 1 }], highjumpkick: [4, 130, { me: 20 }], stoneaxe: [2, 50, { rock: 1 }], vitalthrow: [2, 60, { sure: 1 }], glaiverush: [4, 140, { open: 1 }], watershuriken: [1, 20, { snipe: 20, quick: 1 }], dragondarts: [2, 40, { snipe: 30 }], snipeshot: [3, 80, { snipe: 20, crit: 1 }], psychic: [3, 80, { weaken: 10 }], moonblast: [3, 80, { weaken: 10 }], drumbeating: [3, 80, { cut: 1 }], mysticalfire: [2, 40, { weaken: 20 }], octazooka: [2, 40, { weaken: 20 }], muddywater: [3, 70, { weaken: 10, spread: 10 }], spiritbreak: [2, 40, { weaken: 20 }], psyshieldbash: [2, 40, { wall: 10 }], meteormash: [3, 90, { growon: 2 }], fierydance: [3, 80, { grow: 10 }], flamecharge: [1, 20, { grow: 10 }], steelwing: [2, 50, { wall: 10 }], clangingscales: [4, 130, { open: 1 }], bugbuzz: [3, 80, { flinch: 2 }],
  throwshuriken: [1, 10, { hits: 1, quick: 1 }], forestrap: [2, 40, { trap: 1, weaken: 10 }], frostfrenzy: [2, 50, { mad: 50 }], hottoxic: [2, 40, { st: ['tox', 3], venom: 20 }], venoshock: [2, 50, { venom: 50 }], queensheels: [2, 40, { ace: 1 }], icedance: [3, 70, { growon: 3 }], curerain: [3, 70, { mend: 40 }], waveslice: [3, 80, { pierce: 1 }], infernalparade: [2, 40, { hex: 40, st: ['brn', 2] }], psychicfangs: [3, 80, { pierce: 1 }],
  psychoboost: [3, 120, { fade: 30 }], superpower: [3, 90, { fade: 20 }], sunsteelstrike: [4, 110, { pierce: 1 }], moongeistbeam: [4, 110, { pierce: 1 }], photongeyser: [3, 80, { pierce: 1 }], secretsword: [3, 80, { pierce: 1 }], hyperspacehole: [2, 50, { pierce: 1 }], hyperspacefury: [4, 120, { pierce: 1, open: 1 }], thousandarrows: [3, 70, { sure: 1, trap: 1 }], ivycudgel: [3, 80, { crit: 1 }], aurawheel: [2, 50], weatherball: [2, 50], multiattack: [3, 90], iceburn: [4, 130, { st: ['brn', 3] }], freezeshock: [4, 130, { st: ['par', 3] }], populationbomb: [1, 10, { hits: 1 }],
  wildboltstorm: [4, 110, { st: ['par', 2], spread: 10 }], bleakwindstorm: [4, 110, { weaken: 10, spread: 10 }], springtidestorm: [4, 110, { weaken: 10, spread: 10 }], seedflare: [4, 110, { weaken: 20 }], lowkick: [2, 60], drillpeck: [3, 90], terastarstorm: [4, 120],
  heatcrash: [3, 90], meteorassault: [4, 150, { rest: 1 }], boltbeak: [3, 70, { ahead: 40 }], fishiousrend: [3, 70, { ahead: 40 }], dynamaxcannon: [4, 100, { giant: 50 }], behemothblade: [4, 110, { giant: 40 }], behemothbash: [4, 110, { giant: 40 }], surgingstrikes: [3, 60, { ace: 1 }], phantomforce: [3, 80, { pierce: 1 }], expandingforce: [3, 70, { onfd: 20, spread: 10 }], eeriespell: [3, 70, { cut: 2 }], snaptrap: [2, 40, { trap: 1 }], jawlock: [3, 80, { trap: 1 }], thundercage: [3, 80, { trap: 1 }],
  mindblown: [4, 160, { me: 50, spread: 10 }], spectralthief: [3, 80, { foe: 1, pierce: 1 }], anchorshot: [3, 80, { trap: 1 }], plasmafists: [3, 90], fleurcannon: [3, 120, { fade: 30 }], doubleironbash: [3, 80, { flinch: 3 }], firstimpression: [2, 60, { quick: 1 }], beakblast: [3, 80, { st: ['brn', 3] }], dragonhammer: [3, 90], heavyslam: [3, 90], pollenpuff: [2, 40, { mend: 30 }],
  barbbarrage: [2, 50, { venom: 40, st: ['psn', 3] }], ceaselessedge: [2, 50, { rock: 2 }], triplearrows: [3, 80, { weaken: 10, flinch: 2 }], wavecrash: [4, 140, { me: 30 }], lastrespects: [2, 50, { lost: 10 }], direclaw: [3, 60, { any: ['psn', 'par', 'slp'] }], mountaingale: [4, 110, { flinch: 2 }], esperwing: [3, 80, { crit: 1 }], bittermalice: [3, 80, { weaken: 10 }], chloroblast: [4, 170, { me: 50 }], ragingfury: [4, 140, { confme: 1 }], mysticalpower: [2, 50, { growon: 3 }], roaroftime: [4, 150, { rest: 1, again: 1 }], spacialrend: [4, 110, { crit: 1, snipe: 20 }], judgment: [4, 120, { mend: 20 }], crushgrip: [3, 90], magmastorm: [4, 110, { trap: 1 }],
  hydrosteam: [3, 80, { insun: 40 }], psyblade: [3, 80, { onel: 30 }], thunderclap: [2, 60, { re: 'suckerpunch' }], mightycleave: [3, 90, { pierce: 1 }], tachyoncutter: [3, 90, { sure: 1 }], ruination: [2, 60, { sure: 1 }], armorcannon: [4, 130, { open: 1 }], luminacrash: [3, 70, { gape: 1 }], orderup: [3, 80, { grow: 10 }], collisioncourse: [4, 110, { apt: 20 }], electrodrift: [4, 110, { apt: 20 }], flowertrick: [2, 40, { ace: 1, sure: 1 }], torchsong: [3, 70, { grow: 10 }], aquastep: [3, 80, { grow: 10 }], terrainpulse: [2, 40, { onfd: 40 }],
  scald: [2, 50, { st: ['brn', 2] }], sacredfire: [3, 70, { st: ['brn', 3] }], waterpulse: [2, 40, { snipe: 20 }], darkpulse: [3, 80, { snipe: 10 }], dragonpulse: [3, 80, { snipe: 10 }], aurasphere: [3, 70, { sure: 1, snipe: 20 }], airslash: [2, 50, { flinch: 3 }], playrough: [3, 80, { weaken: 10 }], icywind: [2, 40, { cut: 1 }], zingzap: [2, 50, { flinch: 2 }], voltswitch: [2, 50, { out: 1 }], uturn: [2, 50, { out: 1 }], tropkick: [2, 40, { weaken: 20 }], crushclaw: [2, 50, { weaken: 10 }], stoneedge: [4, 120, { crit: 1 }], poisonfang: [2, 40, { st: ['tox', 3] }], dynamicpunch: [4, 90, { conf: 6 }], dreameater: [2, 50, { hex: 40, drain: 1 }], earthpower: [3, 90],
};
const NO = ['twineedle'], FLAG: [string, string][] = [['punch', 'punch'], ['bite', 'bite'], ['slicing', 'slice'], ['pulse', 'pulse'], ['sound', 'sound'], ['bullet', 'bullet'], ['wind', 'wind'], ['powder', 'powder']];
const faces = (ch: number) => (ch <= 10 ? 1 : ch <= 30 ? 2 : ch <= 50 ? 3 : 6);
const bad: string[] = [];
function atk(id: string): Atk {
  const m = Dex.moves.get(id); if (!m.exists || NO.includes(id)) bad.push(`no move ${id}`); const f = FLAG.find(([k]) => (m.flags as Record<string, unknown>)[k])?.[1], base = { m: id, t: m.type, k: Z[id] ? 'z' : m.category === 'Physical' ? 'p' : m.category === 'Special' ? 's' : 'z', ...(m.flags.contact && !Z[id] ? { con: 1 as const } : {}), ...(f ? { f } : {}) };
  if (m.category === 'Status' || Z[id]) { const z = Z[id]; if (!z) { bad.push(`no rule for ${id}`); return { ...base, c: 1, d: 0 }; } return { ...base, c: z[0], d: 0, x: z[1] }; } if (H[id]) { const [c, d, x] = H[id]!; return { ...base, c, d, ...(x ? { x } : {}) }; }
  const p = m.basePower * (m.multihit ? 3 : 1), c = p <= 45 ? 1 : p <= 75 ? 2 : p <= 95 ? 3 : 4; let d = c * 30; const x: Record<string, unknown> = {}, s = m.secondary ?? m.secondaries?.[0];
  if (m.multihit) { x.hits = 1; return { ...base, c, d: c * 10, x }; } if (m.priority > 0) { x.quick = 1; } if (m.accuracy === true && m.category !== 'Status') { x.sure = 1; } if ((m.critRatio ?? 1) > 1) x.crit = 1;
  if (m.drain) { x.drain = 1; d -= 20; } if (m.recoil) { x.me = d >= 120 ? 30 : 20; d += 20; } if (m.selfSwitch) { x.out = 1; d -= 10; } if (m.target.startsWith('allAdjacent')) { x.spread = 10; d -= 10; }
  const n = s?.chance ? faces(s.chance) : 0; if (s?.status) { x.st = [s.status, n]; d -= n <= 1 ? 0 : n === 2 ? 10 : 20; } else if (s?.volatileStatus === 'confusion') { x.conf = n; d -= n <= 1 ? 0 : 10; } else if (s?.volatileStatus === 'flinch') { x.flinch = n; if (n > 1) d -= 10; } else if (s?.boosts && s.chance! >= 50) { x.weaken = 10; d -= 10; }
  return { ...base, c, d, ...(Object.keys(x).length ? { x } : {}) };
}
/** `move`, `move@Type` (a move that takes the look's type), `move@Type=damage`; `!` behind it = [숙달] */
const asked = (w: string, g: number): Atk => { const [, m, t, d, y] = /^(\w+)(?:@(\w+))?(?:=(\d+))?(!)?$/.exec(w)!, x = atk(m!); if (t) x.t = t; if (d) x.d = Number(d); if (y) (x as { mst?: 1 }).mst = 1; if (g === 1 && x.x?.rob) x.x = { ...x.x, rob: [(x.x.rob as [string])[0], 2] }; return g === 1 && x.d ? { ...x, d: x.d + (x.x?.hits ? (x.c > 1 ? 10 : 0) : 20) } : g === 2 && x.d > 30 ? { ...x, d: x.d - 10 } : x; };
const learn = (id: string) => { const l = new Set<string>(); for (let p: string | undefined = id; p; p = prevoOf(p)) for (const m of [...levelMoves(p).map(x => x[1]), ...eggMoves(p), ...tmMoves(p)]) l.add(m); return l; };
const TM = 'firepunch flamethrower icepunch icebeam thunderpunch thunderbolt surf energyball seedbomb earthquake rockslide stoneedge drainpunch brickbreak psychic shadowball uturn knockoff sludgebomb ironhead dazzlinggleam dragonclaw aerialace protect insightstrike dragonchomp kingsword ripoff psychojump purifybubble thunderreverb stealthflying terablast darkpulse aurasphere dragonpulse airslash playrough gigadrain leechlife willowisp snarl acrobatics wildcharge lowkick grassknot risingvoltage expandingforce grassyglide blizzard liquidation zenheadbutt poisonjab xscissor icywind swift solarbeam weatherball terrainpulse icespinner heatwave thunder thief trick beatup taunt lashout throatchop'.split(' ');
const WORDS = readFileSync(new URL('../client/src/game/games/tcg/cards.ts', import.meta.url), 'utf8').split('ABILITIES: Record')[1]!, knows = (a: string) => new RegExp(`[ {']${a}'?: `).test(WORDS), T10 = (n: number) => Math.round(n / 10) * 10;
/** of the 포모나팩: the ones harder to find */
const R3 = 'lucariopomona tsareenapomona mightyenapomona musharnapomona'.split(' ');
/** moves that belong to a form alone, or that no longer stand in the learnsets the game reads: really theirs in the games */
const OWN: Record<string, string> = { zygarde: 'landswrath thousandarrows coreenforcer', zacian: 'behemothblade', zamazenta: 'behemothbash', rotom: 'overheat hydropump blizzard airslash leafstorm', kyurem: 'iceburn fusionflare freezeshock fusionbolt', calyrex: 'glaciallance highhorsepower astralbarrage', necrozma: 'sunsteelstrike moongeistbeam', xerneas: 'geomancy', silvally: 'multiattack', terapagos: 'terastarstorm', blacephalon: 'mindblown', marshadow: 'spectralthief', dhelmise: 'anchorshot', zeraora: 'plasmafists', melmetal: 'doubleironbash', urshifu: 'surgingstrikes', obstagoon: 'obstruct', tapubulu: 'naturesmadness', dracozolt: 'boltbeak', dracovish: 'fishiousrend', arceus: 'judgment', dialga: 'roaroftime', palkia: 'spacialrend', regigigas: 'crushgrip', uxie: 'mysticalpower', mesprit: 'mysticalpower healingwish', azelf: 'mysticalpower', manaphy: 'takeheart', yveltal: 'oblivionwing', klinklang: 'shiftgear' };
/** the packs whose cards may also know what the original species does */
const SIDED = new Set(['form', 'alola', 'galar', 'hisui', 'paldea', 'evil']), G3 = 'articunogalar zapdosgalar moltresgalar dracovish coalossal appletun'.split(' ');
/** of the 폼체인지팩: the same, and the ones between */
const P3 = 'walkingwake ragingbolt ironcrown'.split(' ');
const E3 = 'thievul beheeyem pyroar houndstone'.split(' ');
const A3 = 'tapubulu tapufini marshadow ninetalesalola naganadel blacephalon'.split(' ');
const F3 = 'xerneas deoxys terapagos zygarde ogerpon'.split(' '), F1 = 'cramorant minior darmanitan darmanitangalar cherrim wishiwashi eiscue palafin oricorio wormadam sawsbuck keldeo silvally tornadus thundurus landorus enamorus'.split(' ');
type Flip = [string, string, number]; interface Face { l: string; ty: string[]; hp: number; ab: string; a: Atk[]; fl?: Flip[] }
interface Card { id: string; g: number; hp: number; ty: string[]; a: Atk[]; ab: string; sp: string; l?: string; fl?: Flip[]; f?: Face[]; mega?: unknown; gm?: string }
const abs = (sp: string) => { const s = species(sp), l = new Set<string>(); for (const x of [s, species(Dex.species.get(s.baseSpecies).id)]) for (const a of Object.values(x.abilities)) l.add(Dex.abilities.get(a).id); return l; };
const hpBy = (b: { hp: number; def: number; spd: number }, g: number) => { let hp = Math.max(130, Math.min(200, T10(152 + ((b.hp + (b.def + b.spd) / 2) - 170) * 0.45))); if (g === 1) hp += 30; if (g === 2) hp = Math.max(70, Math.min(100, T10(hp * 0.55))); return hp; };
/** HP by what the matches said (TCGBAL `-t cards SET=form`) */
const MORE: Record<string, number> = { 'ex:ogerpon': 10, zygarde: 10, '*gimmighoul': 10, 'ex:giratina': -10, 'ex:buzzwole': 10, 'ex:kartana': 10, 'ex:dialga': -30, 'ex:enamorus': 10, 'al:garchomp': 10, 'ex:typhlosionhisui': 10, 'al:wyrdeer': 10, 'al:snorlax': 10, greattusk: -10, brutebonnet: -10, ragingbolt: -10, chienpao: 20, grafaiai: 10, '*quaxly': 10, 'ex:camerupt': 10, thievul: 10, '*sandile': 10 };
/** `when[:what]>to`: what turns a card to its side `to` (engine.ts `turns`); `*` = any of the others, by choice */
const flips = (w: string | undefined, me: number, n: number): Flip[] => (w ?? '').split(' ').filter(Boolean).flatMap(x => { const m = /^(\w+)(?::(\w+))?>(\d|\*)$/.exec(x); if (!m) { bad.push(`? ${x}`); return []; } return (m[3] === '*' ? Array.from({ length: n + 1 }, (_, i) => i).filter(i => i !== me) : [Number(m[3])]).map(to => [m[1]!, m[2] ?? '', to] as Flip); });
let set = ''; const LINES = TABLE.trim().split('\n'), out = LINES.map((l, i0): Card | null => { if (l[0] === '#') { set = l.slice(1); return null; } if (l[0] === '+') return null;
  const [who0, ab, ms, fl0] = l.split('|') as [string, string, string, string?], [who1, evo] = who0.split('>') as [string, string?], [who, l0] = who1.split('=') as [string, string?], alp = who.startsWith('al:'), two = who.startsWith('2:'), g = who.startsWith('ex:') ? 1 : who.startsWith('*') ? 2 : 0, sp = who.replace(/^(ex:|al:|2:|\*)/, ''), s = species(sp), base = Dex.species.get(s.baseSpecies).id, kn = learn(sp), b = species(l0 ?? sp).baseStats; if (!s.exists) { bad.push(`no ${sp}`); return null; } if (g !== 2 && s.nfe && !['duraludon', 'golbat', 'bisharp'].includes(sp)) bad.push(`${sp} evolves`); if (SIDED.has(set)) for (const m of [...learn(base), ...(OWN[sp] ?? '').split(' ')]) kn.add(m);
  const mark = set === 'alola' ? fl0 : undefined, sides: string[] = []; for (let i = i0 + 1; LINES[i]?.[0] === '+'; i++) sides.push(LINES[i]!.slice(1)); const mayBe = (look0: string, a: string) => { const look = look0 === 'dondozofull' ? 'dondozo' : look0; if (!abs(look).has(a.split(':')[0]!)) bad.push(`${look} has no ${a}: ${[...abs(look)].join(' ')}`); if (!knows(a)) bad.push(`no words for ${a} (${look})`); }, moves = (w: string, more = new Set<string>()) => w.split(' ').map(m => { if (!kn.has(m.split(/[@!=]/)[0]!) && !more.has(m.replace('!', ''))) bad.push(`${sp} can't learn ${m}`); return asked(m, g); });
  mayBe(l0 ?? sp, ab); const a = moves(ms), hp = hpBy(b, g) + (alp ? 60 : 0) + (SIDED.has(set) ? MORE[who] ?? 0 : 0) - (!g && /^(protosynthesis|quarkdrive)/.test(ab) ? 10 : 0), fl = flips(mark ? '' : fl0, 0, sides.length);
  const f = sides.map((w, i): Face => { const [look, fa, fm, ff] = w.split('|') as [string, string, string, string?], real = look === 'dondozofull' ? 'dondozo' : look, x = species(real); if (!x.exists) bad.push(`no ${look}`); mayBe(look, fa); const fr = flips(ff, i + 1, sides.length), both = [...fl, ...fr].some(r => r[0] === 'over'), fused = fl.some(r => r[0] === 'fuse' && r[2] === i + 1) || sides.length > 2 && look === 'necrozmaultra'; return { l: look, ty: x.types, hp: both ? hp : fused ? hp + 40 : Math.max(hp - 20, Math.min(hp + 30, hpBy(x.baseStats, g))), ab: fa, a: moves(fm, learn(real)), ...(fr.length ? { fl: fr } : {}) }; });
  const megas = f.length ? [] : Dex.species.all().filter(x => x.isMega && x.baseSpecies === s.name && x.id !== sp), prim = Dex.species.get(`${sp}primal`), me = megas.find(x => knows(Dex.abilities.get(x.abilities['0']).id)); if (megas.length && !me && g !== 1 && set !== 'form' && !alp) bad.push(`? ${sp} mega: ${megas.map(x => Dex.abilities.get(x.abilities['0']).id).join(' ')}`); const gm = Dex.species.get(`${l0 ?? sp}gmax`);
  const top = isLegendary(sp) || s.bst >= 600, r = g === 1 ? 4 : set === 'evil' ? (E3.includes(sp) ? 3 : g === 2 || s.bst < 480 ? 1 : 2) : set === 'paldea' ? (/ofruin$/.test(ab) || P3.includes(sp) ? 3 : g === 2 || s.bst < 500 ? 1 : 2) : set === 'hisui' ? (alp ? 3 : g === 2 || s.bst < 490 ? 1 : 2) : set === 'galar' ? (G3.includes(sp) ? 3 : g === 2 || (s.bst < 495 && !Dex.species.get(`${sp}gmax`).exists) ? 1 : 2) : set === 'alola' ? (A3.includes(sp) ? 3 : g === 2 || (s.bst < 490 && !mark && !sp.endsWith('alola')) ? 1 : 2) : set === 'form' ? (F3.includes(sp) ? 3 : g === 2 || F1.includes(sp) ? 1 : 2) : set ? (R3.includes(sp) ? 3 : g === 2 ? 1 : sp.endsWith('pomona') || s.bst >= 510 ? 2 : 1) : top ? 3 : g === 2 || s.bst >= 510 ? 2 : 1;
  return { id: g === 1 ? `ex:${sp}` : alp ? `al:${sp}` : two ? `2:${sp}` : sp, sp, g, hp, ty: species(l0 ?? sp).types, ab, a, r, tm: TM.filter(t => kn.has(t) && ![a, ...f.map(x => x.a)].every(x => x.some(y => y.m === t))), ...(prim.exists ? { mega: [prim.id, prim.types, Dex.abilities.get(prim.abilities['0']).id], prim: 1 } : {}), ...(me && !alp ? { mega: [me.id, me.types, Dex.abilities.get(me.abilities['0']).id] } : {}), ...(gm.exists && !alp ? { gm: gm.id } : {}), ...(evo ? { evo } : {}), ...(l0 ? { l: l0 } : {}), ...(fl.length ? { fl } : {}), ...(f.length ? { f } : {}), ...(mark === 'ub' ? { ub: 1 } : mark === 'totem' ? { tot: 1 } : {}), ...(alp ? { alp: 1 } : {}), ...(set ? { s: set } : {}) } as Card;
}).filter(Boolean) as Card[];
const n = [0, 1, 2].map(g => out.filter(c => c.g === g).length), ids = new Set(out.map(c => c.id)); if (ids.size !== out.length) bad.push('twice: ' + out.map(c => c.id).filter((x, i, l) => l.indexOf(x) !== i).join(' '));
console.log(`${out.length} cards: ${n.join(' / ')}`); for (const b of bad) console.log(b); const ty: Record<string, number> = {}; for (const c of out) for (const t of c.ty) ty[t] = (ty[t] ?? 0) + 1; console.log(Object.entries(ty).sort((a, b) => b[1] - a[1]).map(x => x.join('')).join(' '), 'mega', out.filter(c => c.mega).length, 'gmax', out.filter(c => c.gm).length);
if (process.argv.includes('-v')) for (const c of out) { console.log(koSpecies(c.sp), c.g, c.hp, koAbility(c.ab.split(':')[0]!), c.a.map(a => `${koMove(a.m)} ${a.c}/${a.d} ${JSON.stringify(a.x ?? '')}`).join(' | ')); for (const f of c.f ?? []) console.log('  +', koSpecies(f.l), f.ty.join('/'), f.hp, koAbility(f.ab.split(':')[0]!), f.a.map(a => `${koMove(a.m)} ${a.t} ${a.c}/${a.d} ${JSON.stringify(a.x ?? '')}`).join(' | ')); }
writeFileSync(new URL('../client/src/data/tcgcards.json', import.meta.url), '[\n' + out.map(c => JSON.stringify(c)).join(',\n') + '\n]\n');
