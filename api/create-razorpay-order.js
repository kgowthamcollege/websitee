import Razorpay from "razorpay";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { amount, currency = "INR" } = req.body || {};
    const numericAmount = Number(amount);

    if (!Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: "Amount must be a positive integer in paise." });
    }
    if (currency !== "INR") {
      return res.status(400).json({ error: "Only INR payments are supported." });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return res.status(500).json({ error: "Razorpay backend keys are not configured." });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: numericAmount,
      currency,
      receipt: `order_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    });

    // The checkout must open with the same key that created the order, so send it along.
    return res.status(200).json({
      keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
    });
  } catch (error) {
    // Razorpay SDK errors look like { statusCode, error: { description } }.
    return res.status(500).json({
      error: error?.error?.description || error?.message || "Unable to create Razorpay order.",
    });
  }
}
