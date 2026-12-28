import crypto from "node:crypto";

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { orderId, paymentId, signature } = req.body || {};
  if (!orderId || !paymentId || !signature) {
    return res.status(400).json({ error: "orderId, paymentId and signature are required." });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return res.status(500).json({ error: "Razorpay backend keys are not configured." });
  }

  const expected = crypto.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  const given = String(signature);
  const verified = expected.length === given.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given));

  if (!verified) {
    return res.status(400).json({ error: "Payment signature did not match." });
  }
  return res.status(200).json({ verified: true });
}
