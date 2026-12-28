const { applicationDefault, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const PROJECT_ID = "commerce-c02d2";
const uid = process.argv[2];

if (uid === "--help" || uid === "-h") {
  console.log("Usage: npm --prefix functions run set-admin -- <firebase-auth-uid>");
  process.exit(0);
}

if (!uid || process.argv.length !== 3) {
  console.error("Usage: npm --prefix functions run set-admin -- <firebase-auth-uid>");
  process.exit(1);
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error("Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON file outside the repository.");
  process.exit(1);
}

initializeApp({
  credential: applicationDefault(),
  projectId: PROJECT_ID,
});

async function grantAdminClaim() {
  const auth = getAuth();
  const user = await auth.getUser(uid);
  await auth.setCustomUserClaims(uid, {
    ...user.customClaims,
    admin: true,
  });
  console.log(`Granted admin claim to Firebase user ${uid}. Sign out and sign in again to refresh the ID token.`);
}

grantAdminClaim().catch((error) => {
  console.error(`Could not grant admin claim: ${error.code || error.message}`);
  process.exitCode = 1;
});
