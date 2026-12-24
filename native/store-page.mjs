// Fills in the App Store page for a new version, shows it, and sends it for review. Added 2026-12-24.
// Usage: node native/store-page.mjs fill 1.1 5 | show 1.1 | submit 1.1
// fill:   makes the version if it is not there, picks the build, sets the text, the pictures and the reviewers' notes
// submit: sends it for review. Release stays manual: after approval, someone presses Release.
// The words come from docs/APP-STORE-LISTING.md and docs/app-review-notes.txt, the pictures from docs/store-screenshots/.
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';

const [action, version, buildNumber] = process.argv.slice(2);
const APP = '6802036569', KEYS = `${os.homedir()}/.appstoreconnect`, KEY_ID = 'PWRCG89KNQ';
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const claims = `${encode({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })}.${encode({ iss: fs.readFileSync(`${KEYS}/issuer_id`, 'utf8').trim(), iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
const token = `${claims}.${crypto.sign('sha256', Buffer.from(claims), { key: fs.readFileSync(`${KEYS}/private_keys/AuthKey_${KEY_ID}.p8`), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;

async function apple(method, path, data) {
    const response = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
        method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: data && JSON.stringify({ data })
    });
    const answer = response.status === 204 ? {} : await response.json();
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status}\n${JSON.stringify(answer.errors, null, 1)}`);
    return answer.data;
}
const link = (type, id) => ({ data: { type, id } });
const listing = fs.readFileSync('docs/APP-STORE-LISTING.md', 'utf8');
const words = (heading) => listing.slice(listing.indexOf(heading)).split('```')[1].trim();
const find = async () => (await apple('GET', `apps/${APP}/appStoreVersions?filter[versionString]=${version}`))[0];
const page = async (id) => (await apple('GET', `appStoreVersions/${id}/appStoreVersionLocalizations`)).find(l => l.attributes.locale === 'en-US');

if (action === 'fill') {
    const [build] = await apple('GET', `builds?filter[app]=${APP}&filter[version]=${buildNumber}&filter[preReleaseVersion.version]=${version}`);
    if (build?.attributes.processingState !== 'VALID') throw new Error('That build is not ready at Apple');
    const [last] = await apple('GET', `apps/${APP}/appStoreVersions?limit=1`);
    const it = await find() ?? await apple('POST', 'appStoreVersions', {
        type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: version, releaseType: 'MANUAL', copyright: last.attributes.copyright },
        relationships: { app: link('apps', APP), build: link('builds', build.id) }
    });
    await apple('PATCH', `appStoreVersions/${it.id}/relationships/build`, { type: 'builds', id: build.id });

    const old = (await page(last.id)).attributes;
    const here = await page(it.id);
    await apple('PATCH', `appStoreVersionLocalizations/${here.id}`, { type: 'appStoreVersionLocalizations', id: here.id, attributes: {
        whatsNew: words(`## What's New, version ${version}`), description: words('## Description'),
        promotionalText: here.attributes.promotionalText ?? old.promotionalText, keywords: here.attributes.keywords ?? old.keywords,
        supportUrl: here.attributes.supportUrl ?? old.supportUrl, marketingUrl: here.attributes.marketingUrl ?? old.marketingUrl
    } });

    const sets = await apple('GET', `appStoreVersionLocalizations/${here.id}/appScreenshotSets`);
    const set = sets.find(s => s.attributes.screenshotDisplayType === 'APP_IPHONE_67') ?? await apple('POST', 'appScreenshotSets', {
        type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' }, relationships: { appStoreVersionLocalization: link('appStoreVersionLocalizations', here.id) }
    });
    for (const picture of await apple('GET', `appScreenshotSets/${set.id}/appScreenshots`)) await apple('DELETE', `appScreenshots/${picture.id}`); // last version's, copied here by Apple
    const order = [];
    for (const name of fs.readdirSync('docs/store-screenshots').filter(f => f.endsWith('.png')).sort()) {
        const file = fs.readFileSync(`docs/store-screenshots/${name}`);
        const slot = await apple('POST', 'appScreenshots', { type: 'appScreenshots', attributes: { fileName: name, fileSize: file.length }, relationships: { appScreenshotSet: link('appScreenshotSets', set.id) } });
        for (const part of slot.attributes.uploadOperations) {
            const sent = await fetch(part.url, { method: part.method, headers: Object.fromEntries(part.requestHeaders.map(h => [h.name, h.value])), body: file.subarray(part.offset, part.offset + part.length) });
            if (!sent.ok) throw new Error(`${name}: ${sent.status}`);
        }
        await apple('PATCH', `appScreenshots/${slot.id}`, { type: 'appScreenshots', id: slot.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(file).digest('hex') } });
        order.push({ type: 'appScreenshots', id: slot.id });
    }
    await apple('PATCH', `appScreenshotSets/${set.id}/relationships/appScreenshots`, order);

    const notes = fs.readFileSync('docs/app-review-notes.txt', 'utf8').trim();
    const before = (await apple('GET', `appStoreVersions/${last.id}/appStoreReviewDetail`)).attributes;
    const detail = await apple('GET', `appStoreVersions/${it.id}/appStoreReviewDetail`).catch(() => null);
    const { contactFirstName, contactLastName, contactPhone, contactEmail } = detail?.attributes.contactEmail ? detail.attributes : before;
    const attributes = { contactFirstName, contactLastName, contactPhone, contactEmail, demoAccountRequired: false, notes };
    if (detail) await apple('PATCH', `appStoreReviewDetails/${detail.id}`, { type: 'appStoreReviewDetails', id: detail.id, attributes });
    else await apple('POST', 'appStoreReviewDetails', { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: link('appStoreVersions', it.id) } });
    console.log('Filled in');
}

if (action === 'show') {
    const it = await find(), here = await page(it.id), a = here.attributes;
    const build = await apple('GET', `appStoreVersions/${it.id}/build`);
    console.log(version, it.attributes.appVersionState, '| release:', it.attributes.releaseType, '| build:', build?.attributes.version);
    console.log(`\nWHAT'S NEW\n${a.whatsNew}\n\nPROMO\n${a.promotionalText}\n\nDESCRIPTION\n${a.description}\n\nKEYWORDS ${a.keywords}\n${a.supportUrl} ${a.marketingUrl}`);
    for (const set of await apple('GET', `appStoreVersionLocalizations/${here.id}/appScreenshotSets`)) {
        for (const p of await apple('GET', `appScreenshotSets/${set.id}/appScreenshots`)) console.log(set.attributes.screenshotDisplayType, p.attributes.fileName, p.attributes.assetDeliveryState?.state, p.attributes.assetDeliveryState?.errors?.map(e => e.description).join() || '');
    }
    const d = (await apple('GET', `appStoreVersions/${it.id}/appStoreReviewDetail`)).attributes;
    console.log('Reviewer contact set:', !!(d.contactEmail && d.contactPhone && d.contactLastName), '| notes:', d.notes.length, 'characters');
}

if (action === 'submit') {
    const it = await find();
    const open = (await apple('GET', `reviewSubmissions?filter[app]=${APP}&filter[state]=READY_FOR_REVIEW`))[0];
    const box = open ?? await apple('POST', 'reviewSubmissions', { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: link('apps', APP) } });
    await apple('POST', 'reviewSubmissionItems', { type: 'reviewSubmissionItems', relationships: { reviewSubmission: link('reviewSubmissions', box.id), appStoreVersion: link('appStoreVersions', it.id) } });
    await apple('PATCH', `reviewSubmissions/${box.id}`, { type: 'reviewSubmissions', id: box.id, attributes: { submitted: true } });
    console.log('Sent:', (await find()).attributes.appVersionState);
}
