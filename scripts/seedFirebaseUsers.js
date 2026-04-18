/**
 * Firebase User Seeder
 * =====================
 * Run this script ONCE from a Node.js environment (not inside the app)
 * to create Firebase Auth accounts and Firestore documents for all 50 maktabs.
 *
 * Setup:
 *   1. npm install firebase-admin (in this scripts/ folder or project root)
 *   2. Download your Firebase service account key JSON from:
 *      Firebase Console → Project Settings → Service Accounts → Generate new private key
 *   3. Place the file as scripts/serviceAccountKey.json
 *   4. Run: node scripts/seedFirebaseUsers.js
 */

const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const auth = admin.auth();
const db = admin.firestore();

const MAKTAB_NAMES = [
  'Malpora', 'Sonpah', 'Budibug', 'Astanpora', 'Chak Tengoo',
  'Hagerpora', 'Babapora', 'Tantraypora', 'Mustafa Nagar', 'Sofipora',
  'Maharajpora', 'Noripora A', 'Kulipora', 'Ahmadpora', 'Joharpora',
  'Agar Dangarpura', 'Noulari Malik Mohalla', 'Tulipora', 'Qumru', 'Hardu Panzu',
  'Gund Khwaja Qasim', 'Krali Dangarpura', 'Aarampora', 'Aechihama', 'Watamagam',
  'Malmuh', 'Iskandarpora', 'Tunjiharen', 'Wanihama', 'Yagipora',
  'Mir Mohalla Hagarpora', 'Noripora Jadeed', 'Malla Buchan', 'Khanpora',
  'Noripora Jafri Mohalla', 'Lahori Chak Bund Nara', 'Malik Mohalla Dangarpura',
  'Shippora', 'Aechihama Dangarpura', 'Kanterbug', 'Nussu',
  'Mohalla Saadat Ahmadpora', 'Kuchaypora', 'Ghome Ali Garh', 'Kanchatipora',
  'Haft Chinar', 'Panches', 'Mir Mohalla Gund', 'Amargarh Shalla Boni', 'Alamdarpora',
];

const DEFAULT_PASSWORD = 'Maktab@1234';

const ADMIN_EMAIL = 'admin@nakshamahana.app';
const ADMIN_PASSWORD = 'Admin@9999';

const maktabToEmail = (name) =>
  name.toLowerCase().replace(/\s+/g, '_') + '@nakshamahana.app';

async function createAdmin() {
  try {
    const userRecord = await auth.createUser({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    await db.collection('admins').doc(userRecord.uid).set({
      name: 'Admin',
      email: ADMIN_EMAIL,
      role: 'admin',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`✅  Admin account created: ${ADMIN_EMAIL}  (password: ${ADMIN_PASSWORD})`);
  } catch (err) {
    if (err.code === 'auth/email-already-exists') {
      console.log(`⚠️   Admin account already exists – skipped`);
    } else {
      console.error(`❌  Admin creation failed: ${err.message}`);
    }
  }
}

async function seedUsers() {
  console.log(`\n--- Creating Admin Account ---`);
  await createAdmin();

  console.log(`\n--- Seeding ${MAKTAB_NAMES.length} Maktab Users ---\n`);
  const results = [];

  for (const name of MAKTAB_NAMES) {
    const email = maktabToEmail(name);
    try {
      // Create Firebase Auth user
      const userRecord = await auth.createUser({ email, password: DEFAULT_PASSWORD });

      // Create Firestore document in /maktabs/{uid}
      await db.collection('maktabs').doc(userRecord.uid).set({
        name,
        email,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`✅  ${name.padEnd(40)} ${email}`);
      results.push({ name, email, uid: userRecord.uid, status: 'created' });
    } catch (err) {
      if (err.code === 'auth/email-already-exists') {
        console.log(`⚠️   ${name.padEnd(40)} already exists – skipped`);
        results.push({ name, email, status: 'skipped' });
      } else {
        console.error(`❌  ${name}: ${err.message}`);
        results.push({ name, email, status: 'error', error: err.message });
      }
    }
  }

  console.log('\n--- Summary ---');
  const created = results.filter((r) => r.status === 'created').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;
  const errors = results.filter((r) => r.status === 'error').length;
  console.log(`Created: ${created} | Skipped: ${skipped} | Errors: ${errors}`);
  console.log('\nDefault password for all maktabs:', DEFAULT_PASSWORD);
  process.exit(0);
}

seedUsers().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
