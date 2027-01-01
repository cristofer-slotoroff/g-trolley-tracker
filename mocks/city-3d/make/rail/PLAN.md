# Every line in street 3D (Cris: "can we do the whole thing 3d? like the regional rail / m etc. ?" then "okay go for it")
Backups of the live state: $S/keep7/city and $S/keep7/all.
Order: M and D, Regional Rail, L, B, PATCO. Buses stay on the map camera.
- One "world" per line: city-3d/w/<LINE>.js holds PATHS, SQUARES, WATER, SKYLINE, UNDER, RUN for that line. Trolleys keep city.js, under.js, cars.js. The 3D page loads the world named by ?net=. The page above reloads the frame when the line's world changes.
- Shared squares for all new lines: city-3d/r/ (400 m squares, 5x5 to a file), same TILE format as t/.
- Tracks: $S/lev/ways.json (open street map, region-wide). Direction path = rightmost main track. All tracks within 45 m drawn.
- Height: track bridge over road = +5.4, grade crossing = 0, road bridge = road goes over; slope limit 2%. Raised earth = embankment, L = steel structure, tunnels use the existing tunnel code.
- Buildings: Philadelphia city data (make/get.py q()), suburbs: arcgis.dvrpc.org structures/impervious_2015_{delaware,montgomery,bucks,chester} FeatureServer/0, field height_estimate (meters); marked "Unrestricted" for use; credit it. NJ and Delaware: open street map buildings.
- Vehicles: positions from the all-lines page (pk copy), sampled every 10 s, laid on the direction path.
- Same rules as before: name match first for stops, screens at 390, 360, 1400, artifacts updated with publish_files, one picture, 50 words.
## Progress
- track.py makes tracks_{D1x,AIRx,WILx}.json, need.py merges to tracks.json and need.json (2690 squares). All 21 lines OK, run past end stops by 120 to 170 m.
- raw/B_* = county and city buildings (done). osm2.py (log osm2.log) = roads road_*, woods wood_*, OSM buildings ob_* for 399 bare squares, one ask at a time.
- ride.js will be cut into core / street / page parts; rail.js replaces the street part for new lines; trains.js has train models. World file w/<LINE>.js replaces city.js, under.js, cars.js.
- Track height rule: crossings 0, road over track = open cut -5.6, track bridge over road +5.4, tunnels -8, slope 3.5 percent; sloped earth sides, walls where buildings are close.
- Trains: camera sits behind the last car; s = middle of train.
- Overpass servers refused me (too many asks): do NOT use them again. Roads and water now from the Census Bureau (TIGERweb: raw/R2_, R6_, R8_, W_), New Jersey and Delaware buildings with heights from FEMA / Oak Ridge USA Structures (raw/U_). gov.py, log gov.log. OSM still used for tracks, crossings, platforms (raw/plat.json, ent.json, side.json, all present).
- Credit line must read: OpenStreetMap contributors, City of Philadelphia, Delaware Valley Regional Planning Commission, U.S. Census Bureau, FEMA.
- cars.json = every train every 5 s (from the page, sample.cjs). Real car numbers per train come from $S/rec*/rail-*.json field consist (by trainno). CYN and FOX and B2 have no vehicle out in the 20 minutes.
- gov.py done (roads, water, NJ+DE buildings all in raw/).
- DESIGN: pack5.py writes city-3d/r/<n>.js tiles (shared, about 200 KB a file, key to file number map) and city-3d/w/<LINE>.js. rail.js builds the line in 1.2 km chunks on demand (bed, slopes, bridges, platforms, wires, signs, holes). street.js and rail.js both define infraSolid, infraTube, infraPieces, infraHoles, infraWires, infraSigns, standAt; page.js calls them. New shader materials 14 ballast with ties, 15 grass slope. Trees outside the T/G squares are scattered in open ground (not surveyed).
- d=1 is "up" (toward rows[0]) for new lines; .0 path = rows order. Real consist = real car count.
- DONE: prep5.py (b.pkl r.pkl w.pkl), lines5.py (out/<LINE>.json + .pkl, 15 s for all), tiles5.py (r/<n>.js + files.json, 6 s). Next: world.mjs writes city-3d/w/<LINE>.js from out/*.json; split.py cuts ride.js into core.js street.js page.js; write trains.js and rail.js; wire mock.js.
- Out json: paths{K:{head,x,z second differences x100, y rle x100, rw lw rle x10, tun st runs, cross, stops, (0: tr tl br up) (1: own)}}, oth, plats[i0,i1,lo,hi,stop,high], cross[s,dx,dz,w,gate], deck[s,x,z,dx,dz,w,top,sn], ben, cars[{l,d,no,k,n,cs,sch}], sq, water, sky.
- Shader: uniform day=1 in open air for rail pages (so open cuts are lit by the sun), 0 for tunnels. Tunnel test is w.tunAt, not height.
- WRITTEN: split.py (core.js street.js page.js), trains.js, rail.js, world.mjs -> w/ (21) and r/ (145 files). Not yet wired in city-3d/index.html, no picture taken yet.
- NEW ASK FROM CRIS (same build): the "See Trolleys In 3D" button must make clear by design, not text, WHAT can be seen in 3D, WHEN, and WHY; the Buses switch looks crowded (label touches the slider); both should be cleverer, smaller, and as or more indicative.
- FIRST PICTURES GOOD (M, D1, PAO, L, B1, PATCO). Suburban heights were feet, fixed. Next: LONG camera offset, scheduled names, credit on one line, then buttons and mock.js wiring.
- BUTTON DESIGN DECIDED. Map: Buses = one 40px button with a bus drawn on it, no slider; off is white, on is solid with a check. 3D = small real picture tile of the nearest vehicle's line with its badge and "3D"; the vehicle it opens gets a ring on the map. Line page: slim strip, real still of THAT line, "See Train 142" + "Near County Line Now" (timetable lines: clock mark, "By Timetable"). Stills: all-lines/s/<LINE>.jpg made from the 3D page.
