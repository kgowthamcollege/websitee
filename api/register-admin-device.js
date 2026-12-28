// POST /api/register-admin-device { token }: called by the Amman Admin app as soon as someone taps
// "Allow" for notifications. The phone then gets booking and order alerts even before signing in.
// These alerts carry no customer details (anyone with the APK could register); the full details
// show in the admin panel after sign-in. The server writes the record, so no Firestore rule allows
// clients to touch the adminDevices list.
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { ConfigError, adminApp } from "./_lib/adminPush.js";

const MAX_DEVICES = 25;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const token = String(req.body?.token || "");
    if (token.length < 20 || token.length > 4096 || !/^[A-Za-z0-9_:\-]+$/.test(token)) {
      return res.status(400).json({ error: "Invalid device token." });
    }
    const devices = getFirestore(adminApp()).collection("adminDevices");
    const ref = devices.doc(encodeURIComponent(token));
    const existing = await ref.get();
    if (!existing.exists) {
      const count = (await devices.count().get()).data().count;
      if (count >= MAX_DEVICES) return res.status(429).json({ error: "Too many admin devices registered." });
    }
    await ref.set({ token, platform: "android", updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return res.status(200).json({ saved: true });
  } catch (error) {
    if (error instanceof ConfigError) return res.status(503).json({ error: error.message, code: "not-configured" });
    console.error("register-admin-device failed", error);
    return res.status(500).json({ error: "Could not register this device." });
  }
}
