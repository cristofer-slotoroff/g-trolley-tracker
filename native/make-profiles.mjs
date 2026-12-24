// Makes the two App Store signing profiles (the app and its widget) and installs them for Xcode. Added 2026-12-24.
// Apple ties a profile to a certificate. When the distribution certificate is replaced, run this again.
// Uses the App Store Connect key that upload.sh uses. A profile that exists and is good is reused, nothing is deleted.
// Usage: node native/make-profiles.mjs
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import { execSync } from 'child_process';

const KEYS = `${os.homedir()}/.appstoreconnect`;
const KEY_ID = 'PWRCG89KNQ';
const WANTED = {
    'com.cristoferslotoroff.phillytrolleys': 'Philly Trolleys App Store 1.1',
    'com.cristoferslotoroff.phillytrolleys.widget': 'Philly Trolleys Widget App Store 1.1'
};

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const body = `${encode({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })}.${encode({ iss: fs.readFileSync(`${KEYS}/issuer_id`, 'utf8').trim(), iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
const signature = crypto.sign('sha256', Buffer.from(body), { key: fs.readFileSync(`${KEYS}/private_keys/AuthKey_${KEY_ID}.p8`), dsaEncoding: 'ieee-p1363' });
const token = `${body}.${signature.toString('base64url')}`;

async function apple(path, options = {}) {
    const response = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
    const answer = await response.json();
    if (!response.ok) throw new Error(`${path}: ${response.status} ${answer.errors?.map(e => e.detail).join(' ')}`);
    return answer.data;
}

// The certificate this Mac can sign with, found at Apple by its serial number.
const serial = execSync('security find-certificate -c "Apple Distribution" -p | openssl x509 -noout -serial').toString().trim().split('=')[1];
const certificate = (await apple('certificates?limit=50')).find(c => c.attributes.serialNumber.toUpperCase().replace(/^0+/, '') === serial.replace(/^0+/, ''));
if (!certificate) throw new Error('Apple does not know the distribution certificate on this Mac');

const ids = await apple('bundleIds?limit=100');
const existing = await apple('profiles?limit=100');
const folder = `${os.homedir()}/Library/Developer/Xcode/UserData/Provisioning Profiles`;
fs.mkdirSync(folder, { recursive: true });

for (const [identifier, name] of Object.entries(WANTED)) {
    let profile = existing.find(p => p.attributes.name === name && p.attributes.profileState === 'ACTIVE');
    const isNew = !profile;
    profile ??= await apple('profiles', {
        method: 'POST',
        body: JSON.stringify({ data: {
            type: 'profiles',
            attributes: { name, profileType: 'IOS_APP_STORE' },
            relationships: {
                bundleId: { data: { type: 'bundleIds', id: ids.find(b => b.attributes.identifier === identifier).id } },
                certificates: { data: [{ type: 'certificates', id: certificate.id }] }
            }
        } })
    });
    fs.writeFileSync(`${folder}/${profile.attributes.uuid}.mobileprovision`, Buffer.from(profile.attributes.profileContent, 'base64'));
    console.log(`${isNew ? 'Made' : 'Reused'}: ${name}, good until ${profile.attributes.expirationDate.slice(0, 10)}`);
}
