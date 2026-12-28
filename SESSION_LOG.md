# Session log

Newest entry first. The plan and its short progress log live in `docs/APP-STORE-PLAN.md`; store copy in `docs/APP-STORE-LISTING.md`.

## 2026-12-28 (10:55 AM, laptop): live T cars for real, on the website and in the iPhone app already out. Published. Start here next time.

Cris: "I am still not seeing actual data from T line trolleys in either the iphone app or the web app" and "The old version before the redesign definitely had this working, so this does work."

- He was right. My December 25 audit asked only whether tracked cars showed. It did not ask what a rider sees. At 11 T stops this morning, 1 showed a live car.
- Why the old version felt live: it listed the next trains at the stop, soonest first, and put a tracked car's number on each. Directions now picks one later train, to meet the trolley, and SEPTA's list of running trips (`v2/trips`) does not name a car for a trip that has not started.
- The source that does: SEPTA's GTFS realtime files (`Trip/rtTripUpdates.pb`, `Vehicle/rtVehiclePosition.pb`). They hold every car the old list has, a car for each trip in the next 30 minutes or so, and a predicted time at every stop. Read by `netlify/lib/gtfs-rt.js` and `netlify/lib/metro.js`, no package needed. The B and the L are in neither.
- Website: `metro-live.js` feeds Directions. The line says where the car is: "Live: #9016, 23 stops away, 1 min early", "Live: #9066, waiting at 61st-Baltimore", "Live: #9062, finishing a trip". Times are SEPTA's own prediction for that stop. 10 of the same 11 stops now show a live car.
- The first look of that line was a sentence of facts. Cris: "The design of this looks like shit. No text field dumps ever. Please figure out how to depict car numbers more elegantly." Now the car is drawn on the ride's own colored line, with its number on its front, as on Running Now. It rattles while it moves. One short phrase stays: "23 stops away", "At 61st-Baltimore", "Finishing a trip". The delay is gone from the words, because the time beside it already counts it. A ride with no live car has no car on its line and says "Scheduled". Seen on T, D, M and Regional Rail at 402 and 320 px. Published before his reaction, in place of the text he disliked.
- SEPTA's predictions, checked for six minutes against the cars themselves: 110 stops on 21 T, D and M cars, typical miss 0.6 minutes, 95% within 2. Seen live in Safari on the simulated iPhone, T2 at Baltimore Av & 44th St.
- iPhone app, no update needed: `septa-proxy.js?type=running` adds the same cars to the list the app reads. Build 8's own page was run against it: 10 of 11 live, as "Live: #9066, on time". Version 1.1.1 is on sale since Apple approved it.
- Version 1.1.2, build 9, carries the drawn car. Cris: "Yes, build it". Uploaded to TestFlight at 11:00 AM. NOT sent for review. Checked before the upload: alert list, production alerts, signature, no test address; on the simulated iPhone, T5 car 9016 "23 stops away" at Woodland Av & 45th St, and an alert turned on and off.
- Sent for review on 2026-12-28. Cris: "Yes, send to Apple", after trying build 9 on his phone. Read back first: words, seven pictures, build 9, a reviewer's note about 1.1.2. `1.1.2 WAITING_FOR_REVIEW | release: MANUAL`. Once approved it goes on sale on his word, or by itself if he says so.

## 2026-12-25 (12:41 PM, laptop): Directions, live cars on every line but the L and the B. Published.

Cris, with a picture of a T2 trip that said "Scheduled": "These T lines also should be showing real time vehicle locations." Then: "Please review to make sure real time vehicles are enabled for all lines except the L and the B" and "the T gps data is formatted like buses maybe?"

- Audit, car by car: Directions already showed every car SEPTA was tracking, 13 of 13 on D1, D2, M1, T1, T2, T3 and T5. T4 had no tracked car at all.
- He is right that the T cars come through SEPTA's bus feed. They are listed as T1 to T5. The old numbers (10, 11, 13, 34, 36) are empty.
- His 12:39 PM T2 (trip 970197) read "NO GPS" at SEPTA. Nothing on our side can show that car.
- Fixed: a tracked car is now followed into its next trip, by SEPTA's own block number. The line reads "Live: #9045, finishing a trip". Its delay counts only if it gets back after its next start.
- Fixed: Regional Rail said "Live" for every train of the day. It now says so only for trains SEPTA is tracking (TrainView), or that report a delay. The others read "Scheduled: Train #5337".
- New words when SEPTA has a trip but no location: "Scheduled, no GPS from SEPTA". The L and the B still read "Scheduled".
- The iPhone app gets this with its next version. 1.1.1 is already with Apple.
- Version 1.1.1 now releases by itself once approved ("Yes but I did notice another issue").

## 2026-12-25 (12:24 PM, laptop): version 1.1.1, build 8, is with Apple.

Cris: "Yes, send to Apple", after trying build 8 on his phone.

- Read back before sending: the words, seven pictures COMPLETE, build 8, manual release, reviewer contact set. The reviewer's note now says what 1.1.1 fixes.
- After sending: `1.1.1 WAITING_FOR_REVIEW | release: MANUAL | build: 8`.

Next

1. Apple's answer: `node native/store-page.mjs show 1.1.1`. It goes on sale by itself once approved (his word, 12:34 PM). Until then riders on 1.1 cannot turn alerts on.
2. A weekday rush hour: `node scripts/check-live-site.cjs <folder> 8`. The holiday noon check was good.
3. A weekday morning: `node scripts/sync-septa-lines.mjs`, for the T3 line's missing far eastbound stops (Yeadon to Darby).
4. After a few days: look at Netlify credits, now that alerts look every 20 seconds.
5. Later: the Trolley Operator pixel game.

## 2026-12-25 (12:15 PM, laptop): the 20-second timer is on, build 8 is in TestFlight, the Trolley Riders page is live

Cris: "fix whatever needs to be fixed. get it all right before shipping. then yes turn it on"

Alerts, live since 12:01 PM

- A trolley sitting at the end of the line now says so: "Waiting at Girard Av & 63rd St".
- A stop alert is dropped after three minutes. Before, a phone that was underground could get "3 Stops Away" up to an hour late.
- A phone with a new push address (restored from a backup) sends its saved stops again. In the app from build 8 on. Tested with a stand-in server, also with the server down.
- The timer is on in Supabase since 12:01:56 PM (`supabase/stop-alerts-timer.sql`): `pg_cron` and `pg_net` switched on, two timers added, no table of ours changed. First 13 runs: 0 failures, every answer 200. To stop it: `select cron.unschedule('stop-alerts-now');`.

Arrival times, graded on real trolleys at last (`scripts/check-live-site.cjs`, 8 minutes, cars 2326 and 2332): 78 grades, typical miss 0.7 minutes, all within 2, none early by 2 or more. A holiday at noon, not rush hour.

Cris: "can you also move the edit pencil so that it's dark against the white background and outside of the red button?"

- Done. The red tag stays centered and the pencil stands to its right in dark ink. A long name shrinks until both fit, and "Frankford-Delaware" takes two lines. All 58 names checked at seven widths.

Cris: "can we also fix the fellow trackers page? that top graphic is really confusing... phrased more human"

- Draft on `new-first-screen`, website only: the tab and the title say Trolley Riders. The trolley carries the numbers: "All Time" on its sign, Page Visits and Unique Visitors in its two front windows, counting up as the page opens. "363 Came Back for More" stays below. Last 30 Days: Unique Visitors, Visits, Average Visitors Per Day.
- The average is new: different visitors in each day, over 30 days, Philadelphia time. It is 11 today.
- Second look, 12:20 PM. Cris: "general concept though is great", "Repeat Visitors", "Trolley Tracker Stats" on the sign, better formatted numbers, and the front page's rails, wire and motion.
- Now: big maroon numbers with a dark card along the bottom of each window, a dark sign with gold letters, 363 Repeat Visitors below in the same style as the other counts. The wire, the cross wires, the spark, the rattle and the light on the rails are the front page's own drawing, copied by code, so a change there shows here too. A phone set to Reduce Motion keeps only the light on the rails.
- Published at 12:21 PM on his word, "Yes, publish it", with the pencil. Checked live in Chrome and in Safari on the simulated iPhone.

Build 8 of 1.1.1 has everything above except the website page. Not sent for review.

Next, for the App Store (he asked at 12:22 PM)

1. Cris tries build 8 on his phone and gets a real alert.
2. On his word: `node native/store-page.mjs fill 1.1.1 8`, then `show 1.1.1`, then `submit 1.1.1`. The What's New words are in `docs/APP-STORE-LISTING.md`, a draft he has not approved yet.
3. Apple reviews it. Version 1.1 took less than a day.
4. Release is manual, on his word.

## 2026-12-25 (11:55 AM, laptop): one-minute alerts are live, build 7 is in TestFlight, the 20-second step waits on one database change

Cris: "How do we make them closer to real time?" and "Yes, both steps"

- Step 1 is live since 11:34 AM. Netlify runs `stop-alerts` every minute, about half a second a run. Build 7 of 1.1.1 is ready in TestFlight for "Cris (internal)". Not sent for review.
- Seen on the simulated iPhone with the live server and car 2326: asked for 3 stops at Palmer St, the one-minute look sent it at 2 stops. This morning the old five-minute look sent the same phone "Arriving Now" for a 5-stop alert.
- Step 2, web half, is live since 11:47 AM: `stop-alerts-now` does the same look when asked, at most once in 10 seconds per running copy. With this laptop asking every 20 seconds, the Front St alert arrived reading "3 Stops Away", and the 7th St alert arrived at 11:54:25, the moment the car was 3 stops away. The three test alerts are removed.
- Step 2, database half, is NOT done: `supabase/stop-alerts-timer.sql`. It turns on `pg_cron` and `pg_net` (both offered in his project, both off today) and adds two timers. No table of ours changes. It asks the website for a look every 20 seconds, only while the tracker has seen a trolley in the last 11 minutes. To stop it: `select cron.unschedule('stop-alerts-now');`. It waits on Cris's word. He is signed in to Supabase in the app's browser on the laptop.
- On the recording, both looks together: the trolley alone, right stop 72%, one off 25%, later 3%. The one-minute look alone: 64%, 25%, 10%.
- Cost, from measured run times: about 150 of 3,000 Netlify credits a month for both.
- Also fixed, for the next app build: the bell on the My Stop bar was cut off next to a time like "(~16m)". It now sits beside the stops count. Measured at 360 to 440 px. Build 7 still has the cut bell.

## 2026-12-25 (11:10 AM, laptop): alerts come late or never, and only two show. One-minute alerts published, build 7 to TestFlight. NOT sent for review.

Cris, on build 6: "alerts now happen, but they are messed up. for one thing, it seems like i can only see two alerts at a time, and i set up several to alert me at 3 stops away, but i only got one that alerted me when it was one stop away"

- Late or missing: the server looked for trolleys every five minutes, and a trolley covers three stops in about that time. By SEPTA's own times, a "3 stops" alert came on time 20% of the time, late 40%, and never 40%. This has been so since August.
- Fix: `stop-alerts.js` looks every minute, in SEPTA's small G Line feed, and leaves the database alone unless a trolley is out. The five-minute tracker no longer sends these alerts.
- Timing on a real recording (car 2327 and the buses, 15 minutes, a look every 20 seconds). SEPTA's schedule promised too much: a trolley can pass three stops in one minute on Richmond St. So an alert now also goes out when the car is half a minute from the asked stop. All vehicles: right stop 64%, one early 9%, one late 24%, later 3%. The trolley alone, 36 alerts: 56%, 6%, 25%, 14%. The old way on the same recording: right stop 24%, and fewer than half as many alerts.
- Cris: "The 1.0 first version of this dispatched alerts seamlessly. why can't it do so now?" The 1.0 code (`3f2c200`) was run on the same 20 minutes of car 2327. It also looked every five minutes. Asked for 3 stops, it sent about half of the alerts, and 33% of those came at one stop or less. The live code sends about the same number, and 46% come at one stop or less, because of the December 23 change from SEPTA's next stop to GPS. The new code alerted at every stop the trolley passed, 60% exactly at 3 stops and 10% at one stop.
- Two things hid this in 1.0: its menu started at 5 stops, and every saved stop was listed in the open.
- Not fixed, small: if a phone gets a new push address (a new phone from a backup), the saved stops still show in the app but the server does not know them.
- Only two show: the other alerts sat under the tab bar. In the app the pencil now brings the bar to the top, so eight alerts fit on a 402 px screen. The title counts them: "My Alerts (8)".
- Cost: 1,440 short runs a day. My estimate is 25 to 80 of the 3,000 Netlify credits a month on the Pro plan.
- Checked with a stand-in database and a stand-in Apple: five saved stops, no repeats, wrong direction, past the stop, no trolley, only buses, a phone with alerts off, SEPTA down. The website opens with no errors at 402 and 1200 px.
- Build 7 of 1.1.1 is archived and exported on the laptop (`build/export7`), with the same checks as build 6.
- Cris: "Yes, both steps". Step 1 is this: publish the one-minute alerts and send build 7 to TestFlight. Step 2 is a look every 20 seconds, timed by the trolley database.
- Netlify's pages do not say that a function may run every minute. Check that it does right after the publish.

## 2026-12-25 (10:45 AM, laptop): version 1.1.1, build 6, is in TestFlight. NOT sent for review.

Cris: "Yes, upload it"

- Apple took it with no errors. TestFlight shows build 6 as ready for the group "Cris (internal)". Version 1.1 is still the one on sale.
- Checked in the finished file before the upload: app and widget both 1.1.1 build 6, the alert list is there, alerts are set to production, the signature is good.
- How the list went missing from build 5: this laptop ran `npx cap copy ios 2>&1 | head -1`. `head -1` closes after one line, which kills the copy right after it writes the settings file and before it adds the list. Tried three times in a throwaway copy: gone all three times. The same command run to the end keeps the list.
- Rule: never cut `cap copy` or `cap sync` short with `head`. Send the output to a file, or use `tail`.
- NOT checked: an alert on a real iPhone with 1.1.1.
- Next: Cris updates in TestFlight, turns an alert on, and gets one. Then review, on his word.

## 2026-12-25 (10:30 AM, mini): alerts are broken in version 1.1 on the App Store. Version 1.1.1 fixes them. NOT with Apple yet.

Cris: "I just downloaded the released and updated and approved Philly trolleys app and the alerts don't work. You need to fix asap"

- What riders see: every alert button says "Alerts work in the iPhone app." Nobody can turn alerts on in 1.1.
- Cause, reproduced: the app finds its alert part by a list (`packageClassList`) in `capacitor.config.json`, a file the build makes and git does not keep. With the list missing, the simulator shows Cris's exact screen. With it, alerts work.
- Not yet known: how the list went missing from the laptop's build 5. `npx cap copy` and `npx cap sync` both write it.
- Fix: `SceneDelegate.swift` adds the alert part and the Share part by itself when the list is missing. `upload.sh` stops a build that has no list. Version 1.1.1, build 6.
- Checked on the iPhone 18 Pro simulator, Release build, list removed on purpose: permission prompt, sign-up and stop alert saved to a stand-in server, a test alert arrives. The normal build also asks for permission.
- NOT checked: a real iPhone. Try 1.1.1 through TestFlight and turn an alert on before it goes to review.
- Next: archive, sign and upload on the laptop (the mini has no certificate), then review. Sending to Apple needs Cris's word.

## 2026-12-24 (10:15 AM, laptop): CLOSE OUT. Start here next time.

Cris: "fantastic work on this."

Done, December 23 and 24 (the entries below have the detail)

- The website is new: Running Now, Directions, Analytics, Fellow Trackers.
- Arrival times come from the tracker's own GPS history and were tested blind.
- The trip count is honest, and the database was fixed to match.
- The widgets were redrawn. They show the minutes at My Stop.
- The logo has the wire and the rails the right way, in the app and on the website.
- Version 1.1, build 5, went to Apple. Cris tried it on his own phone first.

Where this falls in the plan

- The plan was: approve the look, publish the website, then one iPhone update. All three are done except Apple's answer.

Roadblocks

- Half of all trips do not take the Frankford-Delaware detour. Only buses do. Cris caught that.
- Directions version 1 stacked three choices under one set of steps and confused him. One choice, one box, each step starts with a verb.
- The laptop slept through the 6:15 AM check, so no arrival time has been graded on live trolleys yet.
- A picture that stands still reads as broken. The top trolley now always moves.

New understandings

- Opening the app never refreshed the widgets. In an app with scenes, iOS tells `SceneDelegate`, not `AppDelegate`.
- A widget gets news every 15 minutes or so. It has to count down by itself from clock times.
- The app and its widget can share the stop through the app's own keychain group, with nothing to switch on at Apple.
- The whole App Store path now runs from this laptop: `native/make-profiles.mjs`, `native/ExportOptions.plist`, `native/upload.sh`, `native/store-page.mjs`.

Pick up here

1. See Apple's answer: `node native/store-page.mjs show 1.1`. Approved reads PENDING_DEVELOPER_RELEASE. It goes on sale only on Cris's word. If Apple asks something, the reviewers' notes are in `docs/app-review-notes.txt`.
2. On a weekday morning with trolleys out: run `node scripts/check-live-site.cjs <folder> 8` with the laptop plugged in, to grade arrival times on live trolleys.
3. The same morning: run `node scripts/sync-septa-lines.mjs`, since the T3 line's far eastbound stops from Yeadon to Darby are missing.
4. Later, not urgent: the pixel "Trolley Operator" game for hours when only buses run.

## 2026-12-24 (morning, laptop): version 1.1 is WAITING FOR REVIEW at Apple, and the website has the new logo

Cris, after trying build 5 on his phone: "Looks great. Send it. Once you have done so, I'd like to change the main site logo / web app logo on the G Trolley Tracker to the Philly Trolleys new logo."

- `node native/store-page.mjs fill 1.1 5`, then `show`, then `submit`: What's New, one changed line in the description (widgets), seven new pictures, up to date reviewers' notes. Read back before it was sent.
- Release is manual, as with 1.0. After Apple approves, it goes on sale only when Cris says so.
- Website: the new logo in the browser tab, on the home screen when someone saves the site, on the iPhone app's card, and on About, Support and Privacy. The picture shown when someone shares the link is new too (`Graphics/share-picture.png`); it was the old yellow pixel trolley, which stays in the folder. All drawn by `scripts/make-logo.py`.
- A site already saved to a home screen keeps its old icon until it is removed and added again.

## 2026-12-24 (morning, laptop): version 1.1, build 5, is uploaded to TestFlight. NOT sent for review.

Cris: "once thats done, lets get it to the app store".

- In it: the four new screens, the new arrival times, the new widgets, the new logo, the fixed blurb line. The website runs the same code, except the logo files, which are still only on `new-first-screen`.
- Two App Store signing profiles were made in his Apple account with `node native/make-profiles.mjs` (good until 2027-08-28). To pack: archive in Release, then `xcodebuild -exportArchive` with `native/ExportOptions.plist`, then `./native/upload.sh <export folder>`.
- Apple's note on upload: from April 2027 on, updates must be built with Xcode 27.
- Waits on Cris: his OK on the seven store pictures (`docs/store-screenshots/`) and the "What's New" text (`docs/APP-STORE-LISTING.md`). Then: make version 1.1 on the store page, fill it in, send it for review, and publish the logo on the website. Release after approval stays his press.
- Not checked: the widgets and the stop picker on a real iPhone. TestFlight is for that.

## 2026-12-24 (morning, laptop): DRAFT logo with the wire and the rails the right way (not on the website yet, not at Apple)

Cris: "when i designed the logo, I made the catenary wire facing the wrong way... your current version = correct. can we make the actual app logo that?" Then: "also, can you fix the rails on it?"

- The wire comes from behind the trolley, rests on the pole and passes overhead, and the rails spread toward the viewer, on the same far point as the top of the app. The pole is dark, as in the app. His trolley is untouched, pixel for pixel.
- `scripts/make-logo.py` draws all ten files from his originals, kept in `docs/logo/`: app icon, opening screen, website icons, About and Support pages.
- The store picture of the home screen is retaken with the new logo. Before and after: `docs/new-look-draft/logo-draft-1.png`.

## 2026-12-24 (morning, laptop): the widgets are approved, and their feed is on the website

Cris on the widgets: "yes, these look great."

- Published: the new `widget-status` (the 1.0 app reads the same fields as before) and the cleaned trolley pictures.
- His app blurb now says 'Tap "Analytics"', the tab's real name. It said 'Tap "See Trolley Analytics"', a button that is gone. He was shown the change first.
- He asked about the two flaws from the morning check (a number touching the station's name, the pole over "Westmoreland"). Both were already fixed; checked again on the live page.
- Next: new store pictures and version 1.1 to Apple.

## 2026-12-24 (morning, laptop): the new widgets, version 1

Cris: "I'd like to fix the look and function of the widgets too before we publish."

- Look: the app's new top, made small. Sky, gold street, his trolley on the wire, the count, a red refresh button with the time of the news.
- Wide widget: "Next at My Stop", minutes each way, and the trolley's number. The stop is the one picked in the app; the widget follows by itself. No stop picked: where each trolley is. No trolley out: the Best Time from Analytics.
- Lock screen: his trolley in one color, the count, and the minutes at My Stop.
- What did not work before: it never said when a trolley comes; minutes could not have been trusted anyway, since iOS reloads a widget only every 15 minutes or so. Now it counts down by itself each minute, and after 40 minutes without news it says what time the count is from instead of guessing. With no connection it keeps the last answer. Opening the app was meant to refresh the widgets and never did (wrong delegate for an app with scenes); it does now, on opening and on leaving.
- Same minutes as the app: `widget-status` runs the page's own arrival code, copied to `netlify/lib/arrivals.js` by `scripts/sync-g-stops.py`. Compared at all 58 stops, both ways, on 6 real G vehicles: 55 answers the same within a minute, 61 none on both sides, 0 different.
- The app hands the stop over through its own keychain group, so no new permission is needed at Apple. The app is version 1.1, build 5.
- Checked on the iPhone 17 Pro simulator, with a replay: wide, small, both lock screen shapes, refresh, countdown, a stop change, no trolleys, the tinted home screen. A Release archive builds and signs. A real first-trolley alert reached the simulator this morning.
- NOT checked: a real phone, a day of iOS's own refresh timing, StandBy.
- Picture: `docs/new-look-draft/widgets-draft-1.png`. All states: `native/widget-pictures/run.sh <folder>`.
- Before Apple: publish this branch first (the new widget needs the new `widget-status`), then new App Store profiles, new store pictures (the old look is on the store page), and his app blurb's 'Tap "See Trolley Analytics"'.

## 2026-12-24 (morning, laptop): the top trolley always moves, and its pole is easy to see

Cris, on his phone: "the trolley animation doesn't work... the trolley pole is kind of hard to see. can you make it a little more visible? once thats done, lets get it to the app store". Then: "I'd like to fix the look and function of the widgets too before we publish."

- Why it stood still: it only moved while trolleys were out, and by 9 AM on Christmas Eve none were. It always moves now. With Reduce Motion on, the light still runs along the rails and the rest stays still.
- His trolley has a dark, thicker pole on every light or gold ground (`scripts/make-dark-pole.py` draws it). The green lane keeps the silver pole.
- Two flaws the 7:49 AM check found with real trolleys: a number touched the station's name at big stations, and a car waiting at 63rd covered "Westmoreland" with its pole. Both have room now. Where two numbers and a name do not fit on one line, the numbers go under the name.
- Checked: every stop with one and two cars at eight widths from 320 to 600 px (closest gap 2.9 px), four screens without errors, motion in iPhone Safari with and without trolleys.
- The morning check otherwise passed with 3 real trolleys: right count, right stops, right sides, Directions from six stations. No arrival time was graded, because the laptop slept during both watches.

## 2026-12-23 (night, laptop): THE NEW WEBSITE IS PUBLISHED

Cris, asked "Want me to publish the new website now?": "Yes, publish it".

- All four screens, the new arrival times, Directions on real stations and live cars, the honest trip count, and the alert and widget fixes go live together. `new-first-screen` is now `main`.
- The way back: publish `cc62c42` again, the site as it was before tonight. The database changes have their own way back, `supabase/undo-trip-count-2026-12-23.sql`.
- The iPhone app is unchanged until its own update. Its alerts come from this server, so they use the new stop rules from now on.
- Checked live: every page file matches what was published; all four screens at 402 and 1200 px, no errors; Dec 22's day page now agrees with the database (41 trips); five Analytics loads at once take 0.15 seconds; the tracker recorded its 10:05 PM run on the new code.
- Then Cris: "when buses are riding, it still has a trolley pole on it at the top of the page... keep it a trolley". The top picture is always the trolley now. It stands still while none are out. Buses keep their own picture on the line.
- Still to do: watch the first trolleys of the morning on the live site (the new screens have only seen a replay). Regenerate `septa_lines.js` on a weekday morning for the Chester Av line's far stops. Then the iPhone update: new App Store profiles are needed, and his app blurb still says 'Tap "See Trolley Analytics"' though that is now the Analytics tab (his words; ask him).

## 2026-12-23 (night, laptop): DRAFT Fellow Trackers, version 1: all four screens drawn (branch `new-first-screen`, not live, not on main)

Cris on Analytics version 2: "Yes, last screen". Analytics is approved.

- The seven number boxes are one picture: the trolley with its crowd. Each little person is the same round number of trackers (40 today), and the ones in red came back for more. The crowd grows with the real count. All seven numbers are still there: 1,640 trackers, 4,325 visits, 360 or 22% came back, 209 and 468 in the last 30 days, about 16 visits a day.
- Cris's own words stay. Both share buttons sit in one tile: the free tracker and the iPhone app. The footer's share button hides on this screen only.
- If the numbers do not load, the share tile still shows. Before, the whole screen was empty.
- The old page header is gone; every screen has the yellow band.
- `styles.css` went from 3,088 lines to about 1,050: styling that nothing uses is out. 9,026 elements compared on all four screens, phone and desktop: nothing changed but the clock.
- Checked: sharing with and without a share sheet, crowds from 1 to 250,000 trackers, numbers down, 320, 402 and 1200 px, About, Privacy, Support and 404, and every earlier check on the other three screens.
- Picture: `docs/new-look-draft/fellow-trackers-draft-1.png`.

Next, only on Cris's word: one iPhone update.

## 2026-12-23 (evening, laptop): DRAFT Analytics, version 2, and an honest trip count (branch `new-first-screen`, not live, not on main)

Cris on version 1: "yes it works, but some of the plain black text can be formatted better. i want to avoid any instance of a field dump. Can you clean that stuff up? Also, while this is far better organization, it is a bunch of successive tiles... id like a way for people to be able to easily find stuff on the page in a way that also doesnt slow down or clutter it for nav purposes"

- A slim bar under the yellow band: Hours, Today, Records, Roster, History. It stays put, one tap jumps, and it marks the part being read. Same place as the My Stop bar on the first screen.
- The lists of labels and values are gone. Best time is a gold strip, and the hour chart shades best and typical hours. Workhorse and Newest are two trolleys on their street. Seven little trolleys show the record day. True Trolley Days is a bar, 166 of 326 days since Feb 2026.
- "Days Tracked: 212" was wrong: tracking has run 341 days, with trolleys on 212. It reads "212 of 341, Days With Trolleys".
- TRIP COUNT. Cause, found by the Mac mini session: SEPTA lists one car under both directions at the same moment (423 times, on 112 of 212 days). The views broke those ties at random, so the total changed on every request, and false trips were counted. New rule: seen twice in a row, moved half a mile. 4,376 trips, not about 5,340. It misses GPS crossings of Broad St by 0.9 trips a day on average; the old rule missed by 6.6. Aug 17 and Nov 19 tie for Biggest Day at 46; the first to set a record keeps it.
- Cris, told the total falls to about 4,376: "you have my yes on the trip count".
- DONE, LIVE IN THE DATABASE, about 9:22 PM: he signed in to Supabase in the app's browser and said "yes go ahead". Views 1 and 2 of `supabase/analytics-views.sql` replaced in one step that would have undone itself on unexpected numbers. Way back: `supabase/undo-trip-count-2026-12-23.sql`.
- After: 4,376 trips on every request. Biggest Day is Aug 17 with 46. Days, cars, dates, Best Time, view settings and access are as before.
- SPEED, LIVE IN THE DATABASE, 9:30 PM, on his "yeah add it": the new count made the statistics request slower, and five requests at once overloaded the small database (12 to 17 seconds, at least one answer without All-Time Stats). Index `idx_pcc_obs_trolleys` holds the trolley rows alone. Finding them went from 1.5 to 0.06 seconds. After: 1.2 to 2.6 seconds for one visitor; five at once take 8 to 11 seconds, and all ten answers in two tests were complete. To undo: `DROP INDEX public.idx_pcc_obs_trolleys;`
- With the website: `pcc-stats` asks Netlify to keep one answer for all visitors for five minutes, so a crowd makes one request. Not tested, since it only works once published. Check it on publish day.
- `netlify/lib/trips.js` is the same rule for today and for any single day, used by `pcc-stats` and `pcc-day-detail`. It goes live with the website. Until then the live day details and today's count use the old rule. 10 of 10 made-up cases pass, and the rule matches the database on Aug 17, Aug 28 and Dec 22, each way.
- Checked: 12 months, 212 days and every bar against the records; every jump at 320, 402 and 1200 px; no connection; Try Again; iPhone 17 Pro simulator.
- Picture: `docs/new-look-draft/analytics-draft-2.png`.

## 2026-12-23 (evening, laptop): DRAFT Analytics, version 1 (branch `new-first-screen`, not live, not on main)

Cris on Directions version 3: "yes. this looks great". Directions is approved.

- Analytics keeps its five parts, their names and his words, in the new look: When Are Trolleys Usually Running, Today's Trolleys, All-Time Stats, PCC Trolley Roster, Service History. All open.
- Service History is a calendar, one month at a time, shaded by how many trolleys ran. It replaces three levels of tapping (month, week, day). Biggest Day and Most Trolleys in One Day open their day there.
- One day is one line per trolley across the hours, for today and for any past day. It replaces a bar chart, a list of numbers and a list of times.
- The roster shows days in service as bars, with his front-facing trolley. A tap opens the rest. The old side-view trolley is gone from every screen.
- Fixed: the old page grouped weeks into months, so March 2026 read "33 service days". It is 29.
- FOUND, NOT FIXED: trip counts change on every request, on the live site too. Seven answers in a few minutes: 5,310 to 5,347 trips in all, 58 to 68 for the Biggest Day. The likely cause is `daily_trip_stats` and `vehicle_alltime_stats` in `supabase/analytics-views.sql`: they order readings by time only, and ties fall in any order. The Mac mini session is checking it, read only. The fix changes the live database, so it waits for Cris's word.
- `analytics.js` is new; `app.js` is down to about 1,980 lines.
- Checked: 12 months, 341 days and 19 hours against the records behind them, no difference; a saved copy with no connection; nothing saved, then Try Again; 320, 402 and 1200 px; Directions again; iPhone 17 Pro simulator.
- Picture: `docs/new-look-draft/analytics-draft-1.png`.

## 2026-12-23 (evening, laptop): DRAFT Directions, version 3 (branch `new-first-screen`, not live, not on main)

Cris on version 2: "yep, much better. one big issue though: the B and the L are the only two lines that do not have real time vehicle tracking and it looks like this has dropped from the other lines. the general format works, just make sure that the text size and formatting works so shit isnt awkward looking. i do like the general visual aesthetic though. Also, add "from..." to the "Direct Me" box so it's clear that's the origin. You can also abbreviate "Transit Center" to TC in the directions section across the board."

- Live tracking is back for the T, D and M lines (versions 1 and 2 had put them on the timetable; Regional Rail was live all along). Each ride says "Live: #9053, 4 min early" in green, or "Scheduled" for the B, the L and trips that have not started. "Estimated" is past the end of SEPTA's list.
- A late car still counts after its scheduled time has gone by. Canceled trips are left out: that evening 14 of the 17 T1 trips SEPTA listed were canceled, and they stay on SEPTA's schedule.
- `septa-proxy` has a new answer, `type=running&route=T1`: the trips on a line now, with car, lateness and cancellations.
- Checked against SEPTA's own predictions: 14 tracked cars at 44 stops, none missing, middle difference 0.0 min, worst 0.9.
- Text: one size for every order, one for the line under it, one for the status. A station's name stays on one line. The boarding station is named only when it differs from where the rider stands.
- The box reads "Direct Me to a PCC Trolley from...". Transit Center is TC everywhere in Directions (`scripts/sync-septa-lines.mjs` does it too).
- Checked again: every subway, El, trolley and G stop, 320, 375 and 402 px, no connection, iPhone 17 Pro simulator. Not checked: a weekday rush hour.
- Picture: `docs/new-look-draft/directions-draft-3.png`.

## 2026-12-23 (evening, laptop): DRAFT Directions, version 2 (branch `new-first-screen`, not live, not on main)

Cris on version 1: "I am unclear as to what this is telling the user to do. Like is it telling someone starting at 15th that they can catch a trolley at 40th street? are those the same directions for all of those stops? why "after it turns around?" again, the design of the current edition may be rudimentary, but it is crystal clear. this is outrageously confusing"

- The fault: three separate choices were stacked under one set of steps, so they read as one trip through three stops. LESSON: one choice, one box, and every step starts with a verb.
- Now each choice is its own tile, Option 1 to 3, all open, with nothing to tap. Numbered steps: "Take the B toward Fern Rock Transit Center", "Get off at Broad-Girard", then "Catch Trolley at Broad & Girard" on the gold or green row.
- "After it turns around" is gone. Those times still carry "~" and "about".
- Option 1 is the simplest good choice (soon, short ride, few changes), not only the earliest trolley.
- Already on the G Line or a short walk away: one list, "Next Trolleys at Broad & Girard", since the way is the same for all.
- Fixed: a trolley was offered at its last stop, where nobody can board.
- Checked again: every subway, El, trolley and G stop, half of the Regional Rail stations, 320 and 402 px, no connection, iPhone 17 Pro simulator.
- Picture: `docs/new-look-draft/directions-draft-2.png`.

## 2026-12-23 (evening, laptop): DRAFT Directions, version 1 (branch `new-first-screen`, not live, not on main)

Cris: "okay great. now, directions."

- What was wrong, and still is on the live site and in the iPhone app: riders on some Regional Rail lines are told to get off at Wayne Junction and walk 12 minutes to Broad and Girard (it is miles away). The El stations are out of order and some are missing, stations of other lines sit on the Norristown line, T2 and T4 are swapped, and trains are assumed to leave this minute and then every 8 minutes.
- New: `directions.js` (planner and screen) and `septa_lines.js` (every station on every line, with SEPTA's stop numbers and ride times, made by `scripts/sync-septa-lines.mjs`). Subway, El and trolley departures come from SEPTA's schedule at the stop. Regional Rail comes from its live train search, lateness included.
- The screen: two dropdowns (line, station), then one gold or green row for each trolley that can be caught, soonest first, with the way there above it as a timeline. The first one is open. A tap opens another. It picks the latest train that leaves 4 minutes to spare, and says "Only N min to spare" when it is close.
- Trolleys that have passed and will turn around are offered with a "~" and "After it turns around". From GPS, 60 days: headed to Westmoreland, 92% are back within 2 hours at any time of day. Headed to 63rd, 81% before 2 PM, then most go out of service, so those are left out after 2 PM. About 80% come within 10 minutes of the time shown, so 10 minutes to spare are required.
- Too far out for any trolley out now: it shows the way to the G Line without naming a trolley. No trolleys out: buses. No signal or feed down: it says so.
- The old planner is gone: `app.js` went from 7,216 to about 2,640 lines, and `t_line_gtfs_data.js` is deleted (in git at `6bbb039`).
- Checked: a trip planned from every subway, El, trolley and G stop and about half of the Regional Rail stations (replayed trolleys and live buses). None leaves before the rider can reach it, skips the time to change, or misses its trolley. Every station had a way except Cynwyd's three and Newark, which had no trains at that hour. Also 320, 402 and 1200 px, tapping, station kept after a reload, no connection, first screen and alerts again, iPhone 17 Pro simulator.
- Not checked: a weekday rush hour, and a real rider's walk times between platforms (they are estimates). The Chester Av line (T3) starts at Yeadon: no train ran in from Darby that evening, so its far stops are missing. Run `sync-septa-lines.mjs` on a weekday morning.
- `docs/new-look-draft/check.js` now plans a trip from every station.
- Picture, from the simulator, with trolleys replayed from the morning of 2026-12-22: `docs/new-look-draft/directions-draft-1.png`.

## 2026-12-23 (evening, laptop): DRAFT version 13, arrival times rebuilt and white buses (branch `new-first-screen`, not live, not on main)

Cris: "the purpose of this app is to be clear and accurate so all of this means nothing if this isn't bulletproof." On the buses: white with blue and orange-red trim, no logos. On the loop: "Don't the detours only apply to buses?" He was right.

- The December 22 fixes are all still in. They are also on the live website already (went live December 22, about 6 PM). The iPhone app does not have them.
- Loop: SEPTA's timetable sends about half of all G1 trips down Frankford Av to Frankford-Delaware and back. Trolleys do not do it: 0 of 925 trolley passes in 60 days of GPS. Buses do, on at least 24 to 30%. Trolley trips now drop the loop and its minutes. Bus trips keep both.
- Trolley speeds: `TROLLEY_PACE`, by direction, stretch and time of day. Learned from Jul 15 to Oct 24, then tested blind on Oct 24 to Dec 23 (15,219 predictions, 2,799 real arrivals). Against the live site: typical miss 1.29 min (was 1.57); came 2+ min before promised 9% (was 11%); for trolleys running early 7% (was 30%). Weakest: over 20 min away, 37% within 2 min. The scores come from a copy of the method run on the tracker's records, not from the app itself.
- The time shown is halfway between SEPTA's schedule plus lateness and the ride from the car's GPS spot.
- A car waiting at the end of the line shows "waiting", not minutes. No method could predict when it leaves (best: a third within 2 min).
- Bus speeds: `BUS_PACE`, learned from the tracker's records (63,809 reads, Jun 26 to Oct 24), then tested blind on Oct 24 to Dec 23 (46,722 predictions, 10,741 real arrivals). Typical miss 1.11 min (1.38 at one average pace); came 2+ min before promised 14% (was 27%); better on all 61 days. Eastbound against the live site: 1.18 min against 1.69, and 15% against 31%.
- The loop adds 4.6 min eastbound and 2.8 min westbound to a bus that makes it (`LOOP_MINUTES`, by GPS).
- The app's own code on a 12-minute live bus recording the same evening (8 buses, 883 predictions): 98% within 2 min against 91% for the live site, and none came 2+ min early against 6%. Through the loop, 65% within 2 min against 28%: still the weakest spot, and those run later than promised.
- Stop alerts use the car's GPS and its own trip, and ignore cars in the yard. So do the widget and the first-trolley alert.
- `netlify/lib/position.js` is made from `app.js` by `scripts/sync-g-stops.py`. Run it after any change to the shared block.
- Bus: `bus-front.svg` redrawn, same size as the trolley. RULE CHANGE on his word: SEPTA-like bus colors are fine. Logos never.
- Checked: 116 of 116 stop counts match SEPTA's own trip lists; 161,700 rides with none missing or going backwards; page and server place 7 of 7 live cars the same; 7 of 7 alert cases and 4 of 4 first-trolley cases; Directions, 112 stations, no missing route, the same 4 known false alarms; iPhone 17 Pro simulator. No real alert has been sent from this version.
- Picture, from the simulator, with trolleys replayed from the morning of 2026-12-22: `docs/new-look-draft/first-screen-draft-13.png`.

## 2026-12-23 (evening, laptop): DRAFT version 12, the middle of the bar (branch `new-first-screen`, not live, not on main)

Cris on version 11: "can you fix the formatting in the central my stop box? it looks iffy in what is otherwise really good looking and well organized".

- "Next at My Stop" sits centered over the stop's name, and both sit centered over the stop names in the line. The stop wears the maroon tag it has in the picker and on the line, with the pencil inside. A new visitor sees one tag, "Choose My Stop".
- Picture, from the simulator: `docs/new-look-draft/first-screen-draft-12.png`. Checked at 320, 402 and 600 px with short, long and one-direction stops, live buses, and on the iPhone 17 Pro simulator.

## 2026-12-23 (evening, laptop): DRAFT version 11, the stop lights up and the bar matches the lanes (branch `new-first-screen`, not live, not on main)

Cris on version 10: "looks a lot better, but id like a better way to visually distinguish it... like maybe make it a bit bigger than the line and have the pole not be white on yellow? also, no need to repeat the stop name at its current stop... can we highlight the stop thats already depicted there? right now its just a huge gap. also, in the header bar thing on scroll, the EB is already over the actual eastbound side... can we put the WB over the westbound side? and then have the my stop in the middle?"

- A car no longer takes a row of its own. It rides its lane beside the stop it is at or nearest, a little above or below when it is between two, and that stop's row lights up gold (westbound) or green (eastbound). The number sits by the car. The stop name shows once.
- The trolley is 74 px, over twice the lane's width, with a dark edge on gold and a white edge on green. `trolley-front-dark-pole.png` is his trolley with a dark pole, for yellow (also in the docked band).
- Small words only for what the picture cannot say: Waiting (first stop of its trip), Seen 7:37 PM (position over three minutes old), Last Stop or To ... (short trip).
- The bar reads WB, My Stop, EB, over the lanes. "Next" is said once: "Next at My Stop", or "Next Bus at My Stop".
- Picture, from the simulator: `docs/new-look-draft/first-screen-draft-11.png`.
- Checked: two cars at one stop, both directions at one stop, waiting, short trip and old position (made-up feed) at 320 and 402 px; live buses; alerts and Directions checks again; iPhone 17 Pro simulator.

## 2026-12-23 (evening, laptop): DRAFT version 10, the front-facing trolley on the line (branch `new-first-screen`, not live, not on main)

Cris on version 9: "this is far, far better. awesome. Now, the actual trolleys in the big line depiction. can we actually use the front facing trolley logo in the top left that happens on scroll?"

- Every trolley on the line is now his front-facing one, riding its own lane, with a cream edge so it stands clear of the green lane. Buses use the front-facing plain bus. The arrow, number and place sit beside it.
- The side-view pictures are deleted (`trolley-east.png`, `trolley-west.png`, `bus-east.svg`; in git at `2866671`). The Analytics roster still uses the old side view.
- Picture, from the simulator: `docs/new-look-draft/first-screen-draft-10.png`. Checked: trolleys and live buses, 320 and 402 px, iPhone 17 Pro simulator.

## 2026-12-23 (evening, laptop): DRAFT version 9, one bar and a header that docks (branch `new-first-screen`, not live, not on main)

Cris on version 8: "can we move the philly trolleys box to the top above my alerts? Also, once you have chosen an alert, it should flatten or hide away more cleanly... i think this is just a poor use of screen real estate. Is there some way that we can have one small horizontal bar just below the big header", then "you only need to say Next: once", "can the perpendicular left-to-right wire fade into the distance and every now and then it hits another one, like an actual trolley", and "as i scroll down, the Philly Trolleys goes into that yellow space smoothly and sticks above the horizontal bar".

- The My Alerts and Choose a Stop tiles are gone. One 50 px bar holds a pencil, My Stop, "Next:", and each way "WB (~13m), 12 stops". With only buses out it says "Next Bus:". A new visitor sees "Choose My Stop".
- The pencil opens the picker, and in the app the alerts, right below the bar. An alert closes it by itself. A bell marks a direction with an alert at that stop. Alerts at other stops show behind the pencil only.
- Order: header, name tile, bar, the line. Each scroll down: the sky and big trolley slide off, the yellow band sticks, the name glides from its tile into the band, the live line becomes a small trolley with the count and a Refresh button, and the bar sticks below (`dockHeader` in `app.js`). The Westbound and Eastbound heads over the line no longer stick, since the bar carries both colors.
- Cross wires come from overhead, meet the pole with a spark, shrink away behind the trolley and fade, one every six seconds.
- Pictures, from the simulator: `docs/new-look-draft/first-screen-draft-9-top.png` and `-scrolled.png`.
- Checked: alerts add, close by itself, restart, other-stop list, switches and all off against a stand-in server; docking at 320 and 402 px, trolleys and live buses; website with no alerts; dropdown at 1200 px; Directions check unchanged; iPhone 17 Pro simulator. Not checked: a real alert arriving, first permission prompt.

## 2026-12-23 (evening, laptop): DRAFT version 8, My Alerts on top and a stop tile that folds (branch `new-first-screen`, not live, not on main)

Cris on version 7: "the choose a stop tile is still super cluttered and ugly. it looks like a text/field dump. One presumably uses this once or twice, and then it would be great if it was minimizable, and clearly editable once minimized to get it out of the way... I hate that the scrolling street names go to the edge of the tile... once someone chooses their alert preferences, then they should have an alerts place at the top for whatever their alerts are... that is different than choose a stop. Can we also center the tile titles? Also, the girard trolleys dont have perpendicular wooden slats".

- My Alerts is the first tile in the iPhone app and lists only what is set, one line each with a trolley picture. Edit shows the two switches (Day's First, Each New), Remove, and Add a Stop. With nothing set it is one strip with Add.
- Choose a Stop is the stop and the answer. Done folds it to "My Stop: Broad St" with one line each way and Edit. It opens folded on later visits.
- Alerts for a stop: "Alert Me" on a direction asks one question, how many stops away (3, 5, 8, 10), and the answer saves it. The master switch, the direction buttons, the stop menu and the Save button are gone. Notifications turn on with the first alert and off when none is left.
- Phones that already have alerts keep them (checked with the simulator's older data). Turning on Each New turns off Day's First, since it covers it.
- Stop names scroll inside a white window that holds three whole names, and always land on one.
- Titles are centered. The rails have no slats; a small light runs back along them.
- Pictures, from the simulator: `docs/new-look-draft/first-screen-draft-8.png`.
- Checked against a stand-in server: add, change, remove, both switches, restart, nothing left turns alerts off. Wheel at 320 and 402 px, no name cut or too wide. Website shows no alerts tile. Directions check unchanged. Not checked: a real alert arriving, and the first permission prompt on a new phone.

## 2026-12-23 (evening, laptop): DRAFT version 7, one stop tile and one trolley visual (branch `new-first-screen`, not live, not on main)

Cris: "Let's settle on a design first... the appeal of the web app (and the iphone app one presumes) is that this does something clear, simple, and effective. thats why people dont use the septa app and thousands of them use this. unfortunately, this is becoming cluttered and redundant." RULE for this app: one job per tile, each fact in one place, ONE trolley visual.

- "Where the Trolleys Are Now" is gone. The big one is the only visual, titled "Trolleys Running Now" or "Buses Running Now". His original side-view trolleys now stand on it, with the arrows, in place of the colored blocks.
- "Choose a Stop" has the scrolling stops, the answer each way (stops away, about how long) and, in the iPhone app, the alert controls from the app on the App Store, same wording, new colors. "My stop" is the stop picked at the top of the tile. The Alerts tab is gone.
- Once alerts are on, the setup folds: the alerts stay listed with Remove, and "Change My Alerts" opens it. My addition, to keep the trolleys near the top.
- The website shows his "Get the iPhone App" words in the place where the app has alerts.
- Four stops serve one direction only. The alert is saved for the corner that direction uses (Lancaster westbound saves 49th St).
- Hero: seen straight on. The wire comes from behind, rests on the pole and passes overhead, a cross wire holds it, and rails spread toward the viewer. While trolleys are out, the ties step in four frames, the trolley rattles one pixel and the pole sparks every six seconds. Still when no trolley is out or for reduced motion. His trolley art is unchanged.
- Picture, from the simulator: `docs/new-look-draft/first-screen-draft-7.png`.
- Checked: alerts on, save, remove and fold against a stand-in server (nothing sent to the live one), buses on, feed down with and without saved positions, tap to choose, 320, 402 and 1200 px, Directions check unchanged, iPhone 17 Pro simulator. Not checked: a real alert arriving.
- OPEN: 'Tap "See Trolley Analytics"' in the blurb (his words). Other screens wait until he settles this one.

## 2026-12-23 (evening, laptop): DRAFT version 6, his notes from the phone (branch `new-first-screen`, not live, not on main)

His notes, all built: the original little trolley icons back on "Where the Trolleys Are Now" with the arrows kept; a light blue header with black text on every tile; a wire on the trolley pole; the app title out of the spot right above "4 Trolleys Out Now"; "Your Stop" renamed "Choose a Stop" in the tile header; stops that scroll and adjust where they land on a phone; the blurb at the top, minimizable in the iPhone app and not on the website.

- The app title is now the header of the blurb tile ("Philly Trolleys" in the app, "G Trolley Tracker" on the website).
- Icons: `trolley-east.png` and `trolley-west.png` are cut from his two original drawings (the westbound "G" was backwards and is fixed). `bus-east.svg` is a new plain bus to match, turned around for westbound.
- Phones scroll the stops sideways, west on the left like the map. The answer and the map follow the finger, the full list catches up on landing. Computers get the dropdown. Everyone starts on Broad St until they pick.
- The folded blurb is remembered (`pcc_intro_folded`).
- Picture, from the simulator: `docs/new-look-draft/first-screen-draft-6.png`.
- Checked: iPhone 17 Pro simulator (fold, scroll and land), 320, 402 and 1200 px, live buses, feed down, tap to choose, Directions check unchanged.
- OPEN, his words: the second paragraph of the blurb says 'Tap "See Trolley Analytics"', and that button is now the Analytics tab. Asked him.
- Stay on this screen until he says to move on.

## 2026-12-23 (evening, laptop): DRAFT version 5, a plain stop list (branch `new-first-screen`, not live, not on main)

Cris on version 4: "the screen at left makes sense. holy hell the one on the right is confusing." The left is the top of the screen: keep it as it is. The right was the stop list with a count beside every stop, each way.

- The stop list is now names only, with the trolleys between them. No number columns.
- Only the rider's own stop says how far away the next trolley is, in words, on its red card ("3 Stops Away", "None Coming").
- The heads over the list always read "To 63rd St" and "To Westmoreland".
- Picture: `docs/new-look-draft/first-screen-draft-5.png`. Checked at 320, 375, 402 and 1200 px, live buses, feed down, tap to choose, Directions check unchanged. Not checked: live trolleys, iPhone simulator.
- Cris: "this looks great. now, can you put it on a phone simulator so i can see how itll look and feel and leave feedback? stop trying to jump right to directions". Stay on this screen until he says to move on. Do not ask about Directions.
- On the iPhone 17 Pro simulator (iOS 26.5) with the 9:00 AM trolleys of 2026-12-22 replayed: tapping a trolley, tapping a stop, the picker, scrolling and a restart all work.
- Two fixes from that: the "Where the Trolleys Are Now" card had lost its side margins (a leftover from the version 5 edit), and a tapped stop now stays under the finger while the answer above the list grows.
- The simulator copy in `native/ios/App/App/public/app.js` (ignored by git) reads `http://localhost:8898`. Run `native/build-www.sh` and sync before any real build.

## 2026-12-23 (evening, laptop): DRAFT version 4, position first (branch `new-first-screen`, not live, not on main)

Cris on version 3: "this is a much better design. i like this a lot more. it is still not the finished article though... the actual stops are not there.... like this tells you time, but trolleys are delayed by stuff all the time... and it is not easy to tell from this visualization the literal most key piece of info: where the trolley actually is now, where it's going, and how many stops until wherever you want to know". Waiting on his reaction to version 4.

### What changed on the screen

- Your Stop answers with stops away first, then which car, where it is, where it is going, and minutes last.
- "Where the Trolleys Are Now": the whole line in one look, west on the left, each car at its real spot, the rider's stop in red. Tap a car to jump to it below.
- The line below names all 58 stops, with the stops until the next trolley beside each one, each way. Tap any stop to choose it.
- Picture: `docs/new-look-draft/first-screen-draft-4.png`.

### What changed underneath (`placeVehicle`, `routeOf`, `stopsUntil` in `app.js`)

- Position comes from the car's GPS, not SEPTA's "next stop". The Mac mini session measured it over 10,864 trolley readings in 60 days: next stop is 2 or more stops behind GPS in 8 to 10% of readings, almost only when the car runs 2+ minutes early (59% at 2 early, 99% at 5 early). GPS is right by the car's movement; there is no outside check.
- Directions uses the same position, since `nextStopId` is replaced at the source.
- Stops are counted on the car's own trip: `septa-proxy?type=trips&ids=...` reads SEPTA's `api/v2/trip-update`. The two directions do not make the same stops (49th, 33rd and 4th are westbound only, Lancaster is eastbound only) and some trips go down to Frankford-Delaware and back. A stop with no service one way says "Board at ..." the closest one.
- Without the trip list the usual order stands in. That includes the iPhone app until the website is published, because the app calls the live relay.
- Cars parked at the yard near 59th St (3% of all readings) are left off the line, the count and Directions, and named under the line.
- A car at the first stop of its trip reads "Waiting at", and its minutes follow the schedule, never early. A position older than three minutes shows its time.
- Stop 20991 (Girard and Frankford) was missing from the stop list. Added to `app.js` and `netlify/lib/g-stops.js`.

### Checked on version 4

- Live buses, all 58 stops both ways, against a separate count from SEPTA's raw trips and GPS: 116 of 116 the same at 6:01 PM. At 6:07 PM: 99 the same, 16 one stop apart (one bus at the edge of a stop), 1 two apart (Frankford Av itself, for a bus that may or may not have done the branch).
- Directions: 112 stations, 969 options, no missing route, the same four known false alarms.
- 320, 360, 402 and 1200 px, trolleys, buses only (live), feed down with and without saved positions, tap to choose, refresh.
- Not checked: live trolleys (none were out), iPhone simulator, arrival accuracy re-scored on GPS.

### Known, for later

- The live website and iPhone app still count from SEPTA's next stop, so their times for early trolleys read too late. Publishing this branch fixes the website. Cris decides if that fix goes live ahead of the new look.
- `push-stop-alert.js` and `pcc-tracker.js` still use SEPTA's next stop and count shared stops. Fix with the Alerts screen.
- The widget and Analytics count yard cars as out.

## 2026-12-23 (evening, laptop): DRAFT version 3 of the first screen (branch `new-first-screen`, not live, not on main)

Cris on version 2: "I like the better visualization of all of the vehicles on the line, but... utility > style, and looking at this, I don't think WB vs. EB is clear enough at a glance", "choose a stop should be at the top for the iphone app", and "with njrides, we changed the web app first, and then we did the iphone app... i think that process makes way more sense". Waiting on his reaction to version 3.

### What changed

- Direction: gold is always westbound and runs up the left, green is always eastbound and runs down the right. Heads stay in view while the line scrolls. Each vehicle carries its direction's color and arrow.
- Your Stop picker is the first thing under the header, on the website and in the app. It lists all 58 stops, shows the next one each way right there, and marks the stop on the line. Saved on the phone as `pcc_chosen_stop`.
- Art: Cris's own flat trolley (`Graphics/trolley-front.png`, cut from his logo; the app icon on the line). The two buses with the SEPTA logo are deleted and replaced by a plain bus (`bus-front.svg`, `bus-tile.svg`), and `native/build-www.sh` copies the new files.
- HARD RULE, same as NJ Rides since 2026-08-26: no transit agency logo ships, website or app. (Bus colors allowed on Cris's word, 2026-12-23.) SEPTA bars its marks from commercial use. Names in plain text and line letters and colors stay. This replaces item 9 in `docs/APP-STORE-PLAN.md` ("judged low risk"). Apple's one rejection of this app (guideline 2.1) asked for information; it was not about SEPTA.
- Picture: `docs/new-look-draft/first-screen-draft-3.png` (trolleys replayed from 9:00 AM on 2026-12-22; none were out that evening).

### Checked on version 3

- All 58 stops: the times under the picker match the line. Choice survives a reload and clears.
- 320, 402 and 1200 px, trolleys, buses on, buses only (live), SEPTA down with and without saved positions, `?native=1` layout, no page errors.
- Not checked: iPhone simulator, offline on the iPhone.

### Order of work (Cris, 2026-12-23)

1. Finish the whole website first: first screen, Directions, Analytics, Fellow Trackers. The Analytics roster still shows the old pixel trolley (`EB_PCC_App_Logo.svg`).
2. Publish the website on his word.
3. Then the iPhone app, Alerts screen included, as one update with the 2026-12-22 fixes.

### Signing on the laptop (checked 2026-12-23)

- Xcode 26.6, both certificates and the upload key work, and a signed archive builds. The App Store export FAILS: the two saved App Store profiles for this app belong to a certificate Apple no longer has (replaced 2026-08-28). New profiles are needed for the app and the widget, through the Xcode login or the API key. That is a change at Apple, so it waits for the iPhone step. The laptop has about 5 GB free.

### Banked: the Trolley Operator game (Cris, 2026-12-23, "not urgent... we can tackle this lter")

- His words: "it would be hilarious to have a "trolley operator" pixelated flash style game that is based on the notoriously treacherous girard avenue... like you have to vary your speed and make your scheduled stops so as to avoid people trying to make lefts from the trolley lane, pedestrians walking into traffic, people running red lights etc. it would also be funny if this game was only live when it's buses only and it said the usual message but "at least you can play 'trolley operator!'" or something to that effect".
- It belongs in the "Bummer" message card. The old pixel trolley art fits the game.

## 2026-12-23: DRAFT, new first screen (branch `new-first-screen`, not live, not on main)

Cris saw version 2 and said "not bad, and i think we are at a good understanding point here". He asked to keep it as a workable draft and to go on from the laptop. He has not said to publish it.

### What the draft is

- The first screen shows the whole G Line for anyone, not one person's stop. Version 1 had a My Stop card. Cris: "the issue is that this only allows a person to see the line in relation to where they are".
- Sky and trolley at the top with a yellow band (status and Refresh). Below it, one line map: ten main stops (`MAIN_STOPS` in `app.js`), minutes to the next trolley westbound on the left and eastbound on the right, and each trolley drawn where it is. A blank means no trolley is headed there. Any other stop can be added from "Add Another Stop".
- A tab bar at the bottom: Running Now, Directions, Alerts (iPhone only), Analytics, Fellow Trackers (web only).
- Picture: `docs/new-look-draft/first-screen-draft-2.png`.
- Files: `app.js`, `index.html`, `styles.css`, `native/capacitor.config.ts`, `native/ios/App/App/Info.plist`.

### Checked on version 2

- Times on the line match Directions at Broad, Front and Lancaster, both directions. 93 checks that minutes never go backwards, 0 failures. All 58 stops can be added.
- 320 px, 1200 px, buses on, buses only, slow schedule, SEPTA down with and without saved positions.
- All-stations Directions check: 112 stations, 1,008 options, no missing route, the same four known false alarms.
- iPhone simulator (iPhone 18 Pro) with live trolleys.

### Not checked yet

- Offline on the iPhone, and the Directions, Alerts, Analytics and Fellow Trackers tabs, were checked on version 1 only.
- The yellow line was centered after the last iPhone build. Run `build-www.sh` and `npx cap sync ios` before the next one.

### Pick up next session

1. Get Cris's word on the first screen, then the next screens, one at a time, each with one picture and a stop: Directions, Alerts, Analytics, Fellow Trackers.
2. The iPhone intro card says 'Tap "See Trolley Analytics"', which is the Analytics tab in the draft. Those are Cris's words: he gives the new wording or an OK.
3. When Cris says publish, merge this branch into main and push. A push to main is the deploy. The draft commits carry `[skip netlify]`, so the commit that lands on main needs a message without it. Do not push on a five-minute mark (the tracker loses that sample). Then check the live page and these functions for 200: `pcc-stats push-status log-visit widget-status septa-proxy`.
4. One iPhone update carries both the 2026-12-22 fixes and the new look. Check `security find-identity -v -p codesigning` first: the mini has 0 signing identities, so it is built on the laptop. Nothing goes to Apple without Cris's word.

### To see the draft in a browser

- Run `node docs/new-look-draft/server.mjs "<repo folder>" 8899` through a preview entry in `.claude/launch.json`, and take that entry out afterwards.
- `/__veh?on=am` replays the 9:00 AM trolleys of 2026-12-22, `/__veh?on=buses` shows buses only, `/__fail?on=500` acts as if SEPTA is down. Use the same address with an empty `on=` to go back to live.
- `?native=1` shows the iPhone layout, but it reads the live site, so the replays do not work there.

## 2026-12-22: arrival times, directions, outage message and Best Time fixed

### Work completed

- Every finding from the health check was first proved against the tracker's own database, read-only. The old arrival estimate ran a middle 9.5 minutes too late over 1,371 real eastbound trolley arrivals at Broad St.
- Arrival times: SEPTA's schedule field is named `DateCalender`, and the code read a field that does not exist, so the schedule was never used. A trolley is now matched to its own trip. The estimate is halfway between that trip plus lateness and the measured pace of 1.07 minutes per stop (was a 1.5 guess with lateness added twice). Middle miss over 1,413 records: 1.8 minutes, against 2.5 for either method alone. Loop-around estimates use a measured 10-minute turnaround.
- The two platforms at Front-Girard were swapped. Fixed.
- Directions: riders already at or beside a G stop get a short walk and then each trolley they can catch. Waits are no longer counted twice, no option shows a trolley that passes before the rider arrives, no ride goes to the station the rider is at, and T1 and B line times come from the SEPTA timetable in the repo.
- Outage: when SEPTA's feed fails, the page says so and keeps positions saved in the last 15 minutes. It used to say that no trolleys were running.
- Best Time and hourly pattern (`pcc-stats.js`): they were built from the newest 1,000 rows, which covered 3 service days. They now use every trolley sample from the last 90 days, plus trips per calendar day over all history. Typical Hours is the middle first and last sighting. Days Tracked counts the two days the nightly summary missed (2026-06-02 and 2026-09-02).

### Tests

- 112 stations, 971 options, no missing route and no broken clock. The four flags the check prints (East Falls, Media, Jefferson, Trenton) are false alarms: those steps carry no from and to names.
- Live arrivals recorded on 2026-12-22, 152 predictions for 13 real arrivals: middle miss 1.4 minutes with 80% within 3 minutes. The old way: 6.0 minutes and 27%.
- Statistics load: about 1 second, 3 before. The queries start together, and the newest records are read by id (9 ms) instead of by time, which has no index (1,066 ms over 544,000 rows).
- The 6:00 PM sample on 2026-12-22 is missing: a deploy was going live at that minute. The 6:05 PM sample arrived. Avoid a push on a five-minute mark.
- The iPhone app builds and runs in the simulator on the Mac mini (Xcode 27.3).

### Pick up next session

1. The iPhone app needs a new build for the arrival times, directions and outage message. The statistics fixes reach it at once. The Mac mini has no signing certificate yet, and nothing goes to Apple without Cris's word.
2. Look changes come next, when Cris asks for them.
3. `npx cap sync ios` needs TypeScript, which is not in `native/package.json`: run `npm install --no-save typescript@5` first.

## 2026-08-25: health check, and the day-detail timezone fix

### Work completed

- Full health check after Cris saw only one trolley on a clear weekday. Verdict: no tracker bug. SEPTA itself had zero PCC cars out; the feed showed 19 G1 blocks with 9 real vehicles, all buses, and the tracker matched it exactly.
- The one trolley was verified real: car 2324 appeared at 9:35 AM ET for a single 5-minute sample, and the daily push alert fired at 9:35:13 AM to 4 phones. The collector was current within one minute at check time.
- Context pulled from the tracker's own history: Monday 8/24 had zero PCC observations all day, while the previous three Tuesdays had 4 to 6 cars and 30 to 43 trips. SEPTA has posted no alert, detour, or suspension for Route 15. Bus substitution is the inference; transponders could also simply be off.
- Found and fixed a real bug the check surfaced: `pcc-day-detail.js` showed per-vehicle times 4 hours early (2324 read 5:35 AM instead of 9:35 AM). Root cause: the code re-parsed `toLocaleString` output into a second Date, so the Eastern zone was applied twice. Also fixed the day-boundary query, which had winter time (-05:00) hardcoded year-round.
- Fix tested under a UTC clock like Netlify's, deployed by git push per the standing rule, and verified live with a cache-busting request. Commit `20f2d3d`.

### Where this falls in the plan

- Post-launch watch duty: this was the "watch the first real alerts" item working as intended. The alert pipeline, collector, and endpoints all proved healthy under a real anomaly.
- The trolley drought itself is SEPTA's operational choice and outside the project's control.

### Roadblocks and challenges

- One failed push recipient in the morning alert (4 delivered, 1 failed). The sender disables tokens dead in both environments, so this self-heals by design.
- The Netlify CLI still links this folder to the wrong project (`sjta-shuttle`); the site ID must be passed explicitly, as noted in memory on 2026-08-16.

### Successes and new understandings

- The two endpoints disagreed on the same timestamp (9:35 AM in pcc-stats, 5:35 AM in pcc-day-detail), and that disagreement was the thread that unraveled the bug. Cross-checking endpoints against each other is a cheap audit.
- Server-function fixes reach the iPhone app instantly: the app bundles the UI files but calls the live Netlify functions for all data, so no App Store build was needed. UI-file changes still require a new build through review.
- The pattern to avoid, now documented in the code: never build a Date from `toLocaleString` output and then format it with a timezone again. Use Intl to derive Eastern hours from the real UTC instant.

### Pick up next session

1. Watch whether PCC cars return to the G1; if the drought stretches on, the tracker's history is the evidence, and nothing needs fixing.
2. Re-run the device search backend queries ("pcc trolley", "septa trolley") if not yet done 48 hours after release; the keyword field is the lever if still empty.
3. Confirm the fiancee's phone can reach the listing, still the last unclosed launch thread.
4. Keep watching push-status and Netlify credits.
5. Banked ideas remain: whole-line vertical live view, new-trolley-in-service alert, Google Play.

## 2026-08-19 to 2026-08-20: released, and the launch-day outage

### Work completed

- Version 1.0 released manually in App Store Connect at 12:34 PM ET on 2026-08-19. Approved on build 4, priced $4.99, United States only.
- Website promo gate fixed. The "Get the app" button queried Apple with `country=us` (lowercase), which returned 0 results for hours while `country=US` returned the record. A control app (WhatsApp) answered on both, so the casing was specific to a freshly released record, not a general API rule. Dated note added in `app.js` so it is not changed back.
- Launch-day outage found and fixed. Every Supabase-backed function returned HTTP 502, `Cannot find module '@supabase/supabase-js'`: push-subscription, push-stop-alert, push-status, pcc-stats, log-visit. Cause: a `netlify deploy --prod --dir .` from a working tree with no `node_modules`, which landed on top of a good git build. `netlify.toml` marks Supabase external, so the CLI shipped the functions without it. Fixed with `npm install` and a redeploy.
- Deploy rule written into `README.md` with a four-line health check, and saved to auto-memory. Deploys go through a push to `main` from now on, because the connected Netlify build runs `npm install`.
- Cris bought the app himself and confirmed the purchase path, the download, and alert saving after the fix.

### Where this falls in the plan

- The App Store phase is finished: scoping, shell, native features, listing, submission, approval, release. The app is on sale.
- What remains is post-launch: search visibility, first real users, and the banked ideas (whole-line vertical live view, new-trolley-in-service alert, Google Play).

### Roadblocks and challenges

- Roughly five hours of "not available in your region" on Cris's iPhone while every server-side check said the app was live. App Store Connect read READY_FOR_DISTRIBUTION, the US territory read `available: true` and `AVAILABLE`, the web page returned 200, all six screenshots returned 200, and the buy offer was intact. Apple propagates per device and per account, and no setting was ever wrong.
- Two wrong calls made along the way, both corrected with evidence in the same session. First, "cannot connect" was blamed on the home network; Cris pointed out every other listing loaded instantly, which killed it. Second, the app was reported at position 4 for "philly trolleys" and Cris was told to scroll; the public iTunes Search API had it at 4, but the device search backend did not have it at all. Two different indexes.
- The outage was self-inflicted and hit on the day the app went on sale. The CLI deploy that broke it was made to ship the promo-gate fix.
- The only symptom that pointed anywhere useful was Cris noticing that a misspelling ("philly trollehs") surfaced the app while the correct spelling did not.

### Successes and new understandings

- The storefront endpoint iPhones actually query can be reached from the terminal: `itunes.apple.com/WebObjects/MZStore.woa/wa/viewSoftware?id=<id>` and `search.itunes.apple.com/WebObjects/MZStore.woa/wa/search?...`, both with `X-Apple-Store-Front: 143441-1,29` and an `AppStore/3.0 iOS/17.0` user agent. That is the difference between guessing about a device and reading what the device reads.
- The public `itunes.apple.com/lookup` and `/search` APIs are a different index from device search. A record can sit in one and not the other for hours. Never report device behavior from the public API alone.
- A misspelled query bypasses the ranked search index and falls back to a catalog lookup, so it can surface an app that search cannot find. That is a usable diagnostic for whether an app is indexed or merely present.
- The EU trader disclosure only governs EU storefronts. It explains `TRADER_STATUS_NOT_PROVIDED` and `CANNOT_SELL` on the European territories and has no bearing on the United States.
- Search indexing landed about 7 hours after release. Verified 2026-08-20: "philly trolleys" and "philly trolley" both return the app at position 8 of 8; "pcc trolley" and "septa trolley" do not return it.

### Pick up next session

1. Re-run the four searches ("philly trolleys", "philly trolley", "pcc trolley", "septa trolley") against the device search backend. If the SEPTA and PCC terms are still empty 48 hours after release, the keyword field is the lever and the change should be drafted with the search evidence attached.
2. Confirm the fiancee's phone can reach the listing, which is the last unclosed thread from launch day.
3. Watch the first real alerts go out to paying users, and check push-status and Netlify credits.
4. Then pick up the banked ideas: whole-line vertical live view, new-trolley-in-service alert, Google Play.

## 2026-08-17: Apple asked for more information

### Work completed

- Apple's reply (11:54 PM on 2026-08-16) was Guideline 2.1, Information Needed: a physical-device screen recording plus seven written answers. Not a rule violation.
- Drafted the full reply in `docs/APP-REVIEW-REPLY.md`: a recording shot list for Cris's iPhone 15 Pro (iOS 26.6, checked with devicectl) and the answer text (devices, description, setup, external services, regions, third-party material). Listing doc's review notes now point there, with a short version for the Notes field.
- Checked live status at 6:38 AM: PCC cars 2332 and 2337 out, so the recording can be made any time today during service.

- Bug found by Cris before recording: Route Options showed "#block_9013_schedBasedVehicle to arrive at 7:33 AM". Root cause (verified against SEPTA's TransitView and TransitViewAll): SEPTA publishes a placeholder "vehicle" named block_NNNN_schedBasedVehicle for a scheduled trip with no live vehicle; 1 of 10 G1 entries at 6:38 AM, 7 system-wide at 6:52 AM. The other lines already filtered these; the G1 loop did not. This is also the "over-long vehicle id" the tracker had been rejecting since 2026-08-16. Fixed in the app, tracker, and widget feed; website live and verified; build 3 archived and exported (IPA at native/ios/App/build/export3), upload waiting on Cris.

- Build 3 uploaded by Cris (API key; the Xcode-account upload path fails on this Mac with "team IDs for account (null)"). Issuer ID now saved in ~/.appstoreconnect/issuer_id, so `scripts/asc.py` (dependency-free API client) works from any session.
- Widget refresh button (banked post-launch item, pulled forward): the "Updated h:mm" line on the small and medium widgets is now an interactive AppIntent button that reloads the timeline; the count shimmers while it reloads. Verified on the Pro Max Simulator: one tap took the widget from 4 cars at 7:08 to 5 cars at 7:10 without opening the app. Build 4 archived and exported.
- Decided: resubmit with build 4 rather than reply on build 2. Staging scripts written (`scripts/asc_stage.py`, `scripts/asc_submit.py`) because the assistant is blocked from Apple-side writes; Cris runs them with `!`. Version 1.0 is REJECTED / submission UNRESOLVED_ISSUES, so the build and notes are editable.

- Resubmitted 2026-08-17, 7:59 AM ET: submission 796656fe, WAITING_FOR_REVIEW, version 1.0 with build 4, notes written, 4:37 screen recording attached (phone recording re-encoded from 399 MB to 40 MB at full resolution with `scripts/reencode-video.py`; verified frame readable). Cris ran every Apple-side write with `!` (upload, stage, attach, submit); the assistant is blocked from those. The first submit attempt hit a transient "not in valid state" right after cancelling the old submission; the second attempt, reusing the fresh submission, went through.

### Where this falls in the plan

- Done except Apple's decision. Second time in the queue.

- Banked two ideas from Cris for after approval (plan file, backlog items 5 and 6): a collapsed whole-line live view (vertical strip, west at top, pulsing green dots with direction arrows) and a "new trolley in service" alert.

### Roadblocks and challenges

- The App Store Connect API has no endpoint for replying to App Review messages, so the round became a resubmission with the answers in the notes and the recording as an attachment.
- The API key's Issuer ID was not on disk (only the .p8); Cris pasted it from App Store Connect and it now lives in ~/.appstoreconnect/issuer_id.
- Every write to Apple (upload, PATCH, POST) is blocked for the assistant by the permission classifier; reads work. Cris ran each write as a one-line `!` command. Multi-line pastes split in his shell twice (a bare `xcodebuild` ran once, a video path with spaces broke once), so commands must be one line with no spaces in paths.
- The Xcode-account upload path fails on this Mac ("team IDs for account (null)"); the API key path works.
- avconvert's presets barely shrank the 399 MB recording (416 MB at 1080, 271 MB at 720); a 2.5 Mbps AVFoundation re-encode at full resolution gave 40 MB (`scripts/reencode-video.py`, needs pyobjc-framework-AVFoundation).
- Cris's airplane-mode test did not go offline because Wi-Fi stayed on; offline mode was skipped in the video, which Apple did not ask for anyway.

### Successes and new understandings

- SEPTA's schedule-based placeholder vehicles (block_NNNN_schedBasedVehicle) explain both the ugly Route Options entry and the tracker's over-long-ID rejects; one filter fixes all readers.
- Interactive widget buttons (AppIntent, iOS 17) work in a Capacitor project with no app-side code; the "Updated" line as the tap target keeps the layout intact, and Cris confirmed the refresh on his real phone.
- The whole resubmission (notes, build swap, attachment upload in 8 chunks, new review submission) can be driven by the API from a dependency-free Python client (openssl for the ES256 signature, curl for HTTP, `-g` to keep square brackets literal).
- Swapping the build moved the version from REJECTED to PREPARE_FOR_SUBMISSION; a submission in UNRESOLVED_ISSUES cannot take new items, so cancel it and open a fresh one, then add the version and submit.

### Where to pick up next session

1. Apple's decision. Approved: "release" (API or the Release button). Anything else: paste it here.
2. After launch: watch push-status and Netlify credits; the post-launch backlog in the plan file; Google Play stays banked.

## 2026-08-16 (evening): research session, no code

### Work completed

- Researched the Alstom Citadis timeline, PCC fleet status, SEPTA vehicle numbering and API fields, and Manayunk transit history for the app's next phase. Findings and the ordered backlog are in `docs/APP-STORE-PLAN.md` under "Post-launch backlog".
- Verified the 23xx PCC rule against the tracker's own data (all 8 logged PCC IDs are inside 2320 to 2337, no bus prefix starts with 2) and against a live scan of every SEPTA vehicle (one ID starting with 2 system-wide, PCC 2333).
- Traced the 41 "9xxx" IDs logged as buses on G1: Route 10 K-cars from Callowhill tagged G1 on pull-outs along 59th St and Girard to the Lancaster junction, plus one real end-to-end G run by 9039 and 9082 on Feb 23, 2026. Confirmed with GTFS block IDs (G1 blocks 9001 to 9026, T1 9051 to 9069) that these are car numbers, not blocks. Special trips not logged into blocks (K-car 9000 retirement trip on Girard, March 15, 2026, photo found by Cris) do not appear in the feed.
- Memory and plan file updated. Apple review still pending; no app or site changes this session.

### Where this falls in the plan

- The launch plan is complete except for Apple's decision. This session shaped what comes after launch: the app's runway on the G is longer than feared (Citadis reach the G last, in the 2030s), and the mixed-fleet period arrives first on the T and D lines, so the expansion path is the per-line "what's running" view built on the tracker's existing feed pull.

### Roadblocks and challenges

- The Supabase service key is a masked Netlify secret, so the CLI cannot read tables; Cris ran the queries in the SQL editor and pasted results.
- The session's web search budget ran out partway through (four research agents), so later checks used direct fetches and SEPTA's GTFS and live feed instead.
- Two false leads on the 9xxx IDs (placeholder rows, then block numbers) before GTFS block ranges and coordinates settled it.

### Successes and new understandings

- SEPTA's own vehicles page now dates Citadis delivery and deployment to 2030 to 2034 (was 2027 to 2032 until at least February 2026); order of lines is T, D, then G.
- No SEPTA feed field states vehicle type; ID ranges are disjoint and reliable, and the 23xx PCC rule is verified against seven months of data and a live system-wide scan.
- The 9xxx IDs on G1 are Route 10 K-cars crossing G track on Callowhill pull-outs, plus one real G run on Feb 23, 2026. Special trips outside a block do not appear in the feed.
- The Venice Island track is the Reading's Venice Branch, standard gauge, so the heritage line idea is parked as advocacy, not app work.

### Where to pick up next session

- Apple review result first. Then the backlog in the plan file, in order (classification table with a kcar bucket, tracker widened to all trolley routes, "what's running on my line" screen, K-car-on-Girard alert).
- Supabase queries were run by Cris in the SQL editor; the service key is a masked Netlify secret, so the CLI cannot read the tables. If a future session needs raw table access, ask Cris to run the query.

## 2026-08-16: submitted to Apple

### Work completed

- Apple developer account activated; APNs key, App ID with push, Netlify settings, App Store Connect API key (App Manager) all in place. Team ID 7QZM9CC55X, App Store Apple ID 6802036569.
- Alerts, end to end: first of the day, each new car, and stop alerts (several saved stops per phone, direction, distance); wording per Cris; verified with real pushes to the Simulator and to Cris's iPhone, on sandbox and production paths.
- App: redesigned alerts card, About page, support contact form (Netlify Forms), new logo, lock screen widgets, share button, widgets that refresh when an alert lands, offline mode, safe-area fixes, Title Case headings, "PCC Trolleys" capitalization, no-orphans pass.
- Website: promo strip for the iPhone app ($4.99 one time, no subscription) that reveals itself when the store listing goes live; Smart App Banner; safe-area padding for the home screen version.
- Store: seven 6.9-inch screenshots with three live trolleys; listing text, categories, subtitle, privacy URL, age rating 4+, price, US-only availability, copyright, manual release, review contact and notes, all set through the API. Build 1 then build 2 uploaded (Xcode-account signing plus altool with the API key). Cris tested build 1 through TestFlight on his phone.
- Submitted: version 1.0, build 2, Waiting for Review since 2:34 PM ET. Release is manual.

### Where this falls in the plan

- Every phase of the plan is done except Apple's decision and the release. Google Play stays banked.

### Roadblocks and challenges

- Netlify keeps an unchanged function bundle across deploys, so the tracker ignored the new APNs settings until its file changed; the morning's first-of-day alert was missed for that reason. Same again for APNS_SANDBOX: force a bundle change after any env change.
- Netlify CLI links the home folder to the personal site; always pass NETLIFY_SITE_ID. A value beginning with dashes cannot be passed to env:set; the .p8 went in base64.
- The App Manager API key cannot create distribution certificates; sign with the Xcode login, upload with the key.
- Internal TestFlight testers cannot be added by API; Cris added himself in the UI.
- Simulator taps land only when the Simulator is frontmost, and its window moves; re-read the AXGroup position before tapping. Momentum scrolls need a slow drag with a hold.
- pcc_observations.vehicle_id is varchar(10); some run rejects a batch. The tracker now retries row by row and logs the culprit; the culprit had not appeared in the log by end of day.

### Successes and new understandings

- The whole App Store Connect setup can be driven by API in one sitting: localizations, app info, age rating (new 2026 fields), price schedules with ${local} ids, availability needs all 175 territories, screenshot upload flow, review submission.
- The Simulator issues real device tokens; with the production-first-then-sandbox fallback, one server setting serves Xcode, TestFlight, and App Store installs.
- content-available on visible pushes plus a background mode lets the app refresh widgets the moment an alert arrives.

### Where to pick up next session

1. Apple's review email. Approved: "release" (API or the Release button). Rejected: paste the reason, fix, resubmit.
2. First update after approval: tap-to-refresh icon on the home screen widget; check the tracker log for the over-long vehicle id.
3. After launch: watch push-status and Netlify credits; consider Google Play.

## 2026-08-15 to 2026-08-16: from web app to App Store candidate

### Work completed

- Scoped the App Store move: research on SEPTA data terms and trademarks, Apple review rules, fees, tooling. Written up in `docs/APP-STORE-PLAN.md`.
- Banked decisions: website stays free, iPhone app is $4.99 pay once, name "Philly Trolleys" (matches the logo Cris drew), bundle ID `com.cristoferslotoroff.phillytrolleys`, iPhone-only, US only at launch.
- Built the Capacitor shell in `native/`. Same web files serve the site and the app; `IS_NATIVE` in `app.js` swaps the header, hides the coffee link, skips visit logging, and points function calls at the live site.
- New logo installed as app icon (text-free crop), splash, and in-app header. Icon and splash generated from `Graphics/philly-trolleys-logo.png`.
- Push alerts: Trolley Alerts card with an opt-in toggle, Capacitor push plugin, AppDelegate hooks, entitlement. Server side sends straight to Apple over HTTP/2 (`netlify/lib/apns.js`), one alert per Philadelphia day when the first PCC appears, claimed in `push_alerts_sent` to prevent duplicates. Supabase tables created by Cris. Verified on the Simulator: permission prompt, token issued, token saved.
- Home screen widget "PCC Trolleys Now" (small and medium), fed by `/.netlify/functions/widget-status`, refreshes every 15 minutes and on app open. Extension target added by script (xcodeproj gem). Verified live on the Simulator home screen.
- Offline mode: last trolley list and analytics saved locally and shown with their time when there is no connection. `?offline=1` simulates no network on the web preview.
- Website improvements shipped live: "Not affiliated with SEPTA" footer, privacy and support pages, 404 page, 404 rules for internal folders, analytics auto-retry with a Try again button, all stray dashes removed, no-orphans pass (pretty and balanced wrapping, tiles and buttons that fill rows, phone step text wraps instead of clipping, line buttons two per row on phones, roster 8 per desktop row and 4 per phone row).
- Store listing copy drafted in `docs/APP-STORE-LISTING.md`: name, subtitle, description, keywords, URLs, privacy label answers, review notes, screenshot plan.

### Where this falls in the plan

- Phases done: scoping, shell, native features (alerts, widget, offline), listing copy.
- Phases left: Apple account activation (pending), APNs key and Netlify env vars, Xcode signing team, store screenshots during service hours, TestFlight on Cris's phone, submission. Google Play is banked for later.

### Roadblocks and challenges

- Credentials are off limits to the assistant (Netlify env, Supabase), so Cris ran the SQL by pasting; the first attempt pasted the file name instead of its contents.
- Xcode was not installed at the start; `xcode-select` still points at CommandLineTools, so every build uses `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`.
- Simulator builds with signing disabled strip the push entitlement; ad-hoc signing (`CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=NO`) keeps it.
- Scripted taps needed Accessibility access; long presses needed a Quartz CGEvent helper (`pyobjc-framework-Quartz`).
- A pre-existing phone-width bug clipped route step text mid-word; fixed as part of the orphans pass.

### Successes and new understandings

- The whole app can be built, installed, launched, tapped, scrolled, and screenshotted from the terminal: `xcodebuild` plus `simctl`, System Events clicks at `{1073 + x_pt, 119 + y_pt}` for the iPhone 17 Pro window, PageDown (key code 121) to scroll the web view, and the Quartz helper for long press and drag.
- The Simulator issues real APNs device tokens on Apple silicon, so the alert flow could be verified end to end short of delivery.
- Apple's sandbox answered the HTTP/2 push probe in 133 ms with the expected 403 for a fake key, so the sender is known good before the real key arrives.
- `text-wrap` is inherited, so one rule on `body` covers runtime-built text; `balance` on short blocks is what actually removes two-word last lines.

### Late addition, 2026-08-16

- Apple enrollment cleared. APNs key made, Netlify variables set (base64 key, trolley site by ID), App ID registered with push. A real test alert reached the Simulator through Apple's servers. Team ID recorded in the Xcode project.
- Lesson: `~/.netlify/state.json` links the home folder to the personal site; always pass `NETLIFY_SITE_ID`. And a value that starts with dashes must be base64-encoded for `netlify env:set`.

### 2026-08-16, afternoon (autonomous stretch while Cris was out)

- Store screenshots captured with three live trolleys on the iPhone 17 Pro Max Simulator (docs/store-screenshots).
- Build 1 archived, exported with Xcode-account signing, uploaded with altool and an App Store Connect API key (App Manager keys cannot create distribution certificates, so signing and upload are separate steps).
- App Store Connect filled through the API: text, categories, subtitle, privacy URL, age rating, $4.99 US price, US-only availability, copyright, manual release, content rights, screenshots, review notes drafted (phone number still needed), build attached to 1.0, internal TestFlight group created.
- APNs sender now tries production first and falls back to sandbox per token; tokens dead in both are disabled. Verified with a 3-phone test send.
- Redesigned alerts card (master switch, three checkboxes, several saved stops), alert wording per Cris, share button with the App Store link, About page, support form via Netlify Forms, new logo everywhere, lock screen widgets, safe-area fix on the site.

### Submitted

- 2026-08-16, 2:34 PM ET: version 1.0 (build 2, widgets refresh on alerts) submitted for App Review through the API. TestFlight verified on Cris's iPhone, including a real alert through the production path. Manual release after approval.

### Pick up next session

1. Watch for Apple's review result (email). Approved: say "release". Rejected: paste the reason.
2. Sign in to Xcode with the Apple ID once (Xcode, Settings, Accounts) so signing and TestFlight work.
2. Capture 6.9-inch store screenshots on the iPhone 17 Pro Max Simulator on a weekday between 10am and 4pm Eastern, when PCC cars are out (list in `docs/APP-STORE-LISTING.md`).
3. TestFlight build to Cris's phone, confirm a real alert arrives, then submit.

## 2026-09-16: Fellow Philly Trolley Trackers card (website only)
- New card between G Line Status and the renamed "Direct Me to a PCC Trolley" section: seven visitor counts from the site's own visit log, plus "Share the Free Tracker" (shares the site URL). Hidden in the iPhone app (web-only class + IS_NATIVE guard); no TestFlight build wanted or needed.
- Backend: `netlify/functions/visitor-stats.js` reads the new `visitor_public_stats` view (supabase/analytics-views.sql, View 4). Cached an hour. The card stays hidden until the view exists and returns visits > 0.
- Next, approved in principle, screenshots first: web-only tabs (Running Now / Ride a Trolley / Trolley Analytics / Fellow Trackers) to shorten the scroll.
- Website tabs shipped (approved from phone-size screenshots): Running Now / Ride a Trolley / Trolley Analytics / Fellow Trackers. Sections carry data-tab; app.js showTab() runs only when IS_NATIVE is false, so the iPhone app keeps its single scroll. Analytics subsections start collapsed on the web; the roster is now its own collapsed subsection. Last tab remembered in localStorage (site_tab).

## 2026-11-18 to 2026-11-21: SEPTA RFI analysis and draft response
- SEPTA RFI 26-00295-AXJC (real-time passenger information, L and B lines), due 2026-12-11 4:00 PM EST. Cris answers Layer 3 only.
- Two new counts-only endpoints: `pcc-lateness` and `pcc-headway` (commits 4f31bfc, a9fd8ea, 2928af0). Both live.
- Draft response: https://claude.ai/artifact/7sJ8UhNpF7fBkjTsLTg9Qu. Nine open items wait for Cris.
- The data has three eras; Feb 16 to Aug 15 lost 9.8% of batches. Use Aug 17 onward for wait figures.
- Full record: `docs/HANDOFF-2026-11-21-SEPTA-RFI.md`.

## 2026-12-10: SEPTA RFI response finished, PDF ready for Cris to send
- All nine open items closed in the draft (https://claude.ai/artifact/7sJ8UhNpF7fBkjTsLTg9Qu, rev 24). Firm: Hipnopaideia T&L LLC, admin@hipnopaideia.com. Warranty 12 months. Cost table filled and marked proprietary (figures are in the draft only; this repo is public).
- Finding 3 now rests on 27 weekdays (Nov 2 to Dec 9, Thanksgiving left out): 93 eastbound passes a day at Broad against 115 planned (81%). The 115 was re-counted in GTFS v202611220. The one-afternoon blame sentence is cut.
- Cris's Google screenshot (Dec 10) is in Attachment A.
- PDF: `docs/SEPTA-RFI-26-00295-AXJC-Response-Hipnopaideia.pdf`, 6 pages, body 12 point, tables 11.3 point. Not in git: this repo is public and the PDF holds his address and prices.
- Full recheck 2026-12-10 from raw data: wait table (65 weekdays = Aug 17 to Nov 17 less Labor Day and Oct 21, gaps counted by start time), the eastbound chart, the vehicle figures, 25 short trips all ending by 1:46 PM, and ridership (12,063 a day, Jan to Jun) all reproduce. The shortfall against plan shows in every part of the day (72% to 90%).
- The draft now names the two products apart: G Trolley Tracker (free web app, Jan 2026, the one Google cites) and Philly Trolleys (paid iPhone app, Aug 2026, push alerts).
- SEPTA's own request PDF read 2026-12-10 (septa.org/procurement/bids, three files). Two fixes from it: SEPTA already publishes L and B alerts as GTFS-Realtime ServiceAlerts, so Phase 1 now adds structure to those alerts; and 3.2 item 2 now matches SEPTA's stated current state and terms (ETA, confidence score). Added: an evidence table (NJ Rides five live providers, 118 shuttle routes, 23 agencies, live PATH arrivals; feed monitor; Philly Trolleys offline mode and stop alerts; the Newsreel internal platform, named at Cris's word, not open for demonstration), a demo offer, CAD/AVL and NTCIP lines. PDF is 7 pages.
- NJ Rides scale measured live 2026-12-10 7:40 AM and written into 3.1: 11 live systems (NJ Transit bus and light rail, NJ Transit rail, Amtrak, PATH, and seven community systems), about 1,400 vehicles tracked at once (1,193 NJ Transit buses, 75 NJ Transit trains, 68 community vehicles, about 50 Amtrak trains on the 10 routes that serve New Jersey), 285 NJ Transit bus routes, 15 rail lines, alerts merged from NJ Transit and SEPTA.
- Full recheck 2026-12-10: added an uptime row (521,000 readings since Jan 18; 99.3% of 5-minute samples since Aug 16), a links table for the three products, a measured line on SEPTA's L and B alerts (8 alerts, route only in the data, no station or direction), and corrected the feed-health row (Amtrak job runs twice a week).
- The PDF is now built from `docs/SEPTA-RFI-26-00295-AXJC-Response-Hipnopaideia.html` with headless Chrome (print to PDF), not from the Claude Doc's own export, because that export splits tables across pages and drops blank spacer lines. The HTML and `docs/septa-rfi-assets/` are gitignored. The words match the Claude Doc exactly; change both together. No table splits, smallest type 11.5 point, 7 pages.
- Phase 1 wording corrected after decoding the feed again: SEPTA's alerts already carry cause, effect, and start time, so the response now promises only station, direction, and a rider-facing type. Feed read 7:53 AM Dec 10: 7 L and B alerts, 6 name a station in words, 0 carry a station or direction, the 8th-Market elevator outage has effect UNKNOWN.
- Mock of a Phase 1 demo page: `mocks/lb-alerts-demo.html` (static, built from that 7:53 AM read, not deployed, not committed). Cris's first reaction (Dec 10): clear in design, but the plum and cream look read as a rough first draft; use SEPTA's own look. Restyled the same day from septa.org/alerts as read in a browser: Roboto, black title band, white ground, L square #0097D6, B square #F26100, SEPTA's words (Alerts & Advisories, Advisory, ACTIVE, UPCOMING, Routes), no SEPTA logo, and the line "Not a SEPTA page" kept. On a phone the strips become a station list and each table row stacks as labeled lines, so nothing scrolls sideways. His reaction to the restyle (Dec 10): data and layout good, but the table read as clinical, the marks on the lines looked like normal stops, and he could not tell how fresh the alerts were. Rebuilt the same day as "Line Alert Overview" on the 8:19:23 AM read of the feed (9 L and B alerts; a canceled trip and "trains every 8 minutes" were new since 7:53; a third read at 8:28 showed no change, so the Cleared list is honestly empty). What it has now: one symbol key (station closed, entrance or exit closed, elevator out, boarding change, longer waits, schedule change, plus marks for one direction, certain hours, upcoming, cleared) used on the line maps, the phone line lists, and the alert cards; a Live block with Checked, SEPTA Last Updated, and a Check For New Alerts button (the mock is a snapshot, the button does nothing yet); statuses Active, Later Today, Upcoming, New, Cleared; a card per alert with a time bar, Use Instead, and "Still In SEPTA's Feed At"; per line, Scheduled Wait (real, from the Dec 10 timetable: L every 6 min, B Local every 7 min at City Hall, 8 to 9 AM) and Wait Today (SEPTA's own 8:08 AM alert). On Time values are invented and tagged SAMPLE because the L and B have no train tracking; the RFI does not ask for on-time figures (it asks for locations, arrival predictions, and disruption information). The word "Demonstration" left the title at his request; one footer line still says who built it and "Not a SEPTA page". His reaction to that version (Dec 10): the whole-line rectangles were subpar, a whole-line problem did not read as global, the per-stop on-time row was bad design, "SEPTA's Words And Data" and "Still In SEPTA's Feed At" were engineer words, and the long white scroll was dizzying with no order. Rebuilt the same day in rider order: (1) two tiles in the black band, one per line, yellow "Whole Line: Longer Waits" or green "No Whole-Line Problems", each with its station count; (2) one panel per line with a colored title band, a yellow whole-line banner whose rows say what, Planned or Unplanned, since, and until, a clean line strip with a yellow halo when the whole line is affected and a mark and label only at stations with an alert, and the station alerts in a section that opens and closes (closed at first); (3) Later Today And Coming Up; (4) Cleared Today; (5) Key. Words changed to "Details", "From SEPTA", "Active As Of 8:19 AM", "Not Active Yet". Planned or Unplanned follows SEPTA's cause code (construction, maintenance, holiday are Planned; technical problem is Unplanned; the two L wait alerts carry "other" and read Unplanned, which is my reading). The per-stop on-time row is gone; one line-level On Time figure stays in each title band, tagged SAMPLE. Desktop page is 1656 px tall with sections closed (was 3383); phone about 3080 (was 7101). His reaction to that version (Dec 10): "No Whole-Line Problems" was wrong (he wants "Regular Service" in green), text wrapped and orphaned all over, values were long sentences, Planned and Unplanned should be "Scheduled?" Yes or No, "No End Time Yet" should be "Ongoing (Update Anticipated By ...)", riders want a cause icon, and the white ground had to go: "SYSTEMIZE". Rebuilt the same day as one system: a dark ground, filled headers, and ONE alert tile used for whole-line alerts, station alerts, and upcoming alerts, in two alternating shades. Every tile has the same labeled rows in the same order: Scheduled?, Why (icon plus word), Since or Starts, Until, Use, then a status line (Active As Of 8:19 AM, or Starts ...) and a Details arrow that opens SEPTA's own words. Values are short and never wrap: "~8m Departures; +2m vs. Usual", "Nov 3 (37 Days)", "Station Alerts: 3 of 28", "Ongoing". The Key has three groups: What Changed (6 marks), Marks (5), Why (12 cause icons: Track Work, Maintenance, Construction, Equipment, Staffing, Fire, Police, Medical, Weather, Water/Power, Holiday, Not Given). Scheduled and Why follow SEPTA's cause for each alert; the two L wait alerts carry "other", so Why reads Not Given. Invented and tagged SAMPLE: On Time per line, and "Update By 9 AM" on the one open-ended L alert (SEPTA sends no update time). "+2m vs. Usual" is the gap between trains against the timetable, not lateness; his own example said "~2m Late (Avg.)", which the data cannot support. The page carries its own fit check (open it with #audit): 0 labels or values wrap or overflow at 390, 1024, 1100, 1280, and 1440. His reaction (Dec 10): "Like it." The look is approved; do not restyle it. Still a static mock, not deployed, not named in the response PDF.
- Picture added to the response at his word ("Yes. Add."), 2026-12-10: new Attachment B, "Phase 1 On SEPTA's Own Alerts", one page with the Line Alert Overview mock (title band and the two line panels; `mocks/lb-alerts-demo.html#fig` draws just that part, 1040 wide). Before the picture was taken the invented On Time figure was swapped for "Next Train: Needs Tracking", so the one invented value left is "Update By 9 AM", tagged SAMPLE and named in the caption. The PDF is now 8 pages, same build (headless Chrome print to PDF from the HTML), no split table. The Claude Doc got the same words and the picture (rev 69).
- Wording changed in the same pass, in the HTML and the Claude Doc both: Phase 1 now cites the 8:19 AM read (9 alerts, 6 name a station in words, none carry a station or direction as data, the canceled trip and the headway change are both coded MODIFIED_SERVICE, the elevator outage UNKNOWN_EFFECT); 3.2 item 2 names opposite-side boarding and headway changes and answers SEPTA's optional item (the service drafts the rider alert message, in wording SEPTA approves); 3.2 item 4 lists SEPTA's GTFS-Realtime service alerts as an input and names ADA beside WCAG 2.2 AA; the cover note points to Attachment B.
- Requirements sweep 2026-12-10 against SEPTA's three files: every numbered item in 3.1 to 3.4 has an answer under a matching heading, one PDF, smallest body type 11.5 point, cost table marked proprietary, all five links load, both web apps live. Left for Cris to decide: whether to say there is no separate license or data fee (3.3 item 3 asks about licensing), whether to offer pushed data as well as polling (3.2 item 3), and whether to state the ownership structure in more words than "Owner".
- The B's station count on the mock stays 22, the stations drawn (Fern Rock to NRG). SEPTA's own count is 24 with the Broad-Ridge Spur, which the mock does not draw.
- Page-by-page formatting pass at his word, 2026-12-10 ("Double check pages for formatting. For awkward graphic design / obvious ai cues as well. Every page"). Root finding: the cost table ran past the right page edge, so Chrome had been shrinking the whole PDF about 2.4% and clipping that table's right border. Fixed the overflow and set the sizes the PDF really printed at on purpose: body 11.7 point, tables and page numbers 11.2 point (the earlier "12 and 11.5" in this log was the CSS, not the print). Still 8 pages, no split table.
- Other fixes in that pass: dates, clock times, and numbered nouns (Layer 1, Attachment A) no longer split across lines, and no line ends on "A" or "I" (a binding step added ahead of the glue script); label cells balance instead of stranding "1. Firm name,"; the 3.1 years answer is four short paragraphs, not one block; both attachment headings sit at the same height as other page tops; the Google screenshot is trimmed to end after the AI Overview sentence (`google-overview-trim.png`, the original kept); table headers are Title Case; the Phase 1 item says what it adds first and gives the feed evidence second; the cooperative purchasing sentence is its own line; the riders paragraph is finding 4 with the ridership figure stated in the sentence.
- Wording tells removed: "I name my gap plainly:" (the sentence now starts "I have no tunnel or heavy rail reference") and the cover note's "Due Friday, Dec. 11..." (reads as a note to self; now "RFI 26-00295-AXJC, as amended by Addendum No. 1"). The Claude Doc has the same words (rev 84); it keeps the untrimmed screenshot and the years answer as one paragraph.
- Do not put `break-inside: avoid` on every list item: Chrome then pushed 3.4 to a page of its own (9 pages).
- Cris answered the three open calls 2026-12-10 ("1 yes 2 yes 3 yes 4 keep"). Added, in the HTML and the Claude Doc both (rev 87): no separate license or data fee (3.3 assumptions); the service can also receive updates pushed from the Layer 1 and Layer 2 systems (3.2 item 3); "Sole member and primary contact" in place of "Owner and primary contact" (3.1 row 1, now four short lines: firm, address, role, contact). He kept the alert-message drafting sentence. The Phase 2 list item carries `class="whole"` so it no longer leaves one line alone at the top of page 5. PDF rebuilt, still 8 pages, every page viewed after the build.
- Cris reported the response sent, 2026-12-10 ("sent"), a day ahead of the 2026-12-11 4:00 PM EST deadline. He sent it himself to jcalhoun@septa.org; no session sent it and no session has seen the sent mail. Next: watch for a reply or an invitation to a one-on-one session.
