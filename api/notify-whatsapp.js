// Sends a text message to the studio's WhatsApp through CallMeBot
// (https://www.callmebot.com/blog/free-api-whatsapp-messages/).
const DEFAULT_PHONE = "918682001729";
const MAX_MESSAGE_LENGTH = 3000;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    const apiKey = process.env.CALLMEBOT_API_KEY;
    const phone = process.env.CALLMEBOT_PHONE || DEFAULT_PHONE;

    if (!apiKey) {
      return res.status(500).json({ error: "WhatsApp notification key is not configured." });
    }

    const query = new URLSearchParams({
      phone,
      text: message.slice(0, MAX_MESSAGE_LENGTH),
      apikey: apiKey,
    });
    const response = await fetch(`https://api.callmebot.com/whatsapp.php?${query}`);

    if (!response.ok) {
      return res.status(502).json({ error: `WhatsApp notification failed (${response.status}).` });
    }

    return res.status(200).json({ sent: true });
  } catch (error) {
    return res.status(500).json({
      error: error?.message || "Unable to send the WhatsApp notification.",
    });
  }
}
