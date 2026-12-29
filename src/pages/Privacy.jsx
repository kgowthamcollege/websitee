import React, { useEffect } from "react";
import { STUDIO_ADDRESS, WHATSAPP_NUMBER } from "../data/constants";

// Public at /privacy (also the privacy policy and data-deletion link for Google Play).
// Keep this in step with what the site really collects, and change UPDATED when it changes.
const UPDATED = "29 December 2026";

const CONTENTS = [
  ["collect", "What we collect"],
  ["use", "How we use it"],
  ["share", "Who we share it with"],
  ["cookies", "Cookies and device storage"],
  ["permissions", "Android app permissions"],
  ["keep", "How long we keep it"],
  ["delete", "Delete your account or data"],
  ["rights", "Your choices and rights"],
  ["children", "Children"],
  ["security", "Security"],
  ["changes", "Changes to this policy"],
  ["contact-us", "Contact us"],
];

const DELETE_LINK = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Hi Amman Studios, please delete my account and personal data.\n\nGoogle account email: \nPhone number used for orders: "
)}`;

function Block({ id, title, children }) {
  return (
    <section id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function Privacy({ onCookieSettings }) {
  // Opens links such as /privacy#delete at the right section.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <article className="ap-wrap as-legal">
      <header>
        <h1>Privacy &amp; Cookie Policy</h1>
        <p>Last updated: {UPDATED}</p>
        <p>
          This policy explains what Amman Studios Gifts ("we", "us") does with your information when you use
          www.ammanstudiosgifts.com or the Amman Studios Gifts Android app. The app shows the same shop as the website,
          so the same policy covers both. We do not sell your personal information or use it for third-party advertising.
        </p>
      </header>

      <nav aria-label="On this page">
        <ul>
          {CONTENTS.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
        </ul>
      </nav>

      <Block id="collect" title="What we collect">
        <ul>
          <li><b>Google sign-in:</b> your name, email address, profile picture and an account ID. We never see your Google password.</li>
          <li><b>Contact and delivery details:</b> your name, phone number, email and delivery address.</li>
          <li><b>Location, only if you tap "Allow location access":</b> your position at that moment, used to fill in your address and saved as a map link with your order. We don't track your location in the background.</li>
          <li><b>Orders:</b> the items, total, payment method, order status and any notes or occasion you add.</li>
          <li><b>Payments:</b> the payment and order reference numbers from Razorpay, or a UPI reference. We do not receive or store your card number, CVV, UPI PIN or bank password.</li>
          <li><b>Photos</b> you choose to send us for printing, and their file names.</li>
          <li><b>Bookings and enquiries:</b> your name, phone, email, preferred date, location and event details.</li>
          <li><b>Notifications, only if you allow them:</b> a device token that lets us send alerts to your phone or browser.</li>
          <li><b>Technical data:</b> our hosting and service providers may log your IP address, browser or device type and the time of your visit to run and protect their services.</li>
        </ul>
        <p>Messages typed in the on-site chat assistant stay on your device and are not saved by us. Messages you send us on WhatsApp are received by our team.</p>
      </Block>

      <Block id="use" title="How we use it">
        <ul>
          <li>To take payment for, make, deliver and support your orders</li>
          <li>To handle studio bookings and enquiries, and to contact you about them</li>
          <li>To show your orders and fill in your saved details when you sign in</li>
          <li>To send order updates, and news of products and offers, if you allow notifications</li>
          <li>To prevent misuse and to meet our legal, tax and accounting duties</li>
        </ul>
      </Block>

      <Block id="share" title="Who we share it with">
        <p>We share only what each service needs to do its job:</p>
        <ul>
          <li><b>Google:</b> Firebase for sign-in, our database and notifications; Google Fonts to display text; Google Maps to show our studio.</li>
          <li><b>Razorpay:</b> your name, email, phone and order amount, when you pay through Razorpay.</li>
          <li><b>Cloudinary:</b> stores photos uploaded through the site. Each photo has a hard-to-guess web link that opens for anyone who has it.</li>
          <li><b>WhatsApp and CallMeBot:</b> WhatsApp carries messages you choose to send us. For photo orders, CallMeBot delivers an alert to our studio's WhatsApp with your name, phone, order details and photo links.</li>
          <li><b>OpenStreetMap:</b> receives your coordinates to turn them into an address, only if you share your location.</li>
          <li><b>Vercel:</b> hosts our website.</li>
          <li><b>Delivery partners:</b> your name, phone and address, so they can deliver your order.</li>
          <li><b>Authorities,</b> when the law requires it.</li>
        </ul>
        <p>These providers have their own privacy policies, and some may process data on servers outside India.</p>
        <p><b>Order tracking:</b> anyone who has your order ID or tracking link can see the order's items, total, payment method and status. They cannot see your name, phone or address there. Share the link only with people you trust.</p>
      </Block>

      <Block id="cookies" title="Cookies and device storage">
        <p>
          We mostly use your browser's or app's local storage, which works like cookies. We do not use advertising or
          analytics cookies. You can choose "Essential only" or "Accept all".
        </p>
        <div className="as-legal-table">
          <table>
            <thead><tr><th scope="col">Type</th><th scope="col">What it does</th><th scope="col">Kept until</th></tr></thead>
            <tbody>
              <tr><td>Essential: sign-in</td><td>Keeps you signed in and shows your name, email and picture</td><td>You sign out or clear site or app data</td></tr>
              <tr><td>Essential: settings</td><td>Remembers your cookie choice and whether you dismissed the notifications message</td><td>You clear site or app data</td></tr>
              <tr><td>Essential: notifications</td><td>Lets alerts reach your device, only if you allowed them</td><td>You clear site or app data</td></tr>
              <tr><td>Essential: payment</td><td>Razorpay may set its own cookies when you open its checkout, for payment and fraud prevention</td><td>Set by Razorpay</td></tr>
              <tr><td>Optional: wishlist</td><td>Remembers the gifts you hearted</td><td>You choose "Essential only" or clear site or app data</td></tr>
              <tr><td>Optional: recent orders</td><td>Remembers up to 20 order IDs so you can track them on this device</td><td>You choose "Essential only" or clear site or app data</td></tr>
              <tr><td>Optional: Google Maps</td><td>Shows the studio map. Google may set its own cookies</td><td>Set by Google</td></tr>
            </tbody>
          </table>
        </div>
        <p>With "Essential only", your wishlist and recent orders last just for the current visit, and the map is replaced by a link. Shopping, payment and sign-in still work.</p>
        <button type="button" className="ap-btn ap-btn-primary" onClick={onCookieSettings}>Change cookie settings</button>
      </Block>

      <Block id="permissions" title="Android app permissions">
        <ul>
          <li><b>Internet:</b> needed to load the shop.</li>
          <li><b>Notifications:</b> optional, for order updates and offers. Turn them off at any time in Android Settings → Apps → Amman Studios Gifts → Notifications.</li>
          <li><b>Photos:</b> the app receives only the photos you pick, not your whole gallery.</li>
          <li><b>Location:</b> optional, and used only when you tap the location button.</li>
        </ul>
      </Block>

      <Block id="keep" title="How long we keep it">
        <p>
          We keep your profile, orders, bookings and uploaded photos while they are needed to serve you, or until you ask
          us to delete them. We may need to keep some order and payment records for longer where tax, accounting or other
          laws require it.
        </p>
      </Block>

      <Block id="delete" title="Delete your account or data">
        <p>You can ask us to delete your Amman Studios Gifts account, or only some of your data such as uploaded photos:</p>
        <ol>
          <li>Message us on WhatsApp with the button below, or call <a href="tel:+918682001729">+91 86820 01729</a>.</li>
          <li>Tell us the Google email you sign in with and the phone number used for your orders.</li>
          <li>We will check that the request is really from you, then delete the data.</li>
        </ol>
        <p>
          <b>Deleted:</b> your sign-in account, saved name, phone and address, notification tokens, bookings, enquiries,
          uploaded photos and order history. <b>May be kept:</b> order and payment records the law requires us to hold.
        </p>
        <p>Uninstalling the app or signing out does not delete the data held by us.</p>
        <a className="ap-btn ap-btn-primary" href={DELETE_LINK} target="_blank" rel="noreferrer">Request deletion on WhatsApp</a>
      </Block>

      <Block id="rights" title="Your choices and rights">
        <p>
          You can see and edit your saved details under My Orders &amp; Profile. You can also ask us for a copy of your
          data, ask us to correct or delete it, withdraw a permission you gave, or raise a complaint. Contact us using the
          details below. If we do not resolve your complaint, you may have the right to take it to the Data Protection
          Board of India or your local data protection authority.
        </p>
        <p>If you appear in our photo gallery and want a photo removed, tell us which one.</p>
      </Block>

      <Block id="children" title="Children">
        <p>
          Our shop is meant for adults, and anyone under 18 should use it only with a parent or guardian. Please send
          photos of children or other people only if you have permission to do so. If a child has given us
          personal information without a parent's permission, contact us and we will delete it.
        </p>
      </Block>

      <Block id="security" title="Security">
        <p>
          The website and app use encrypted (HTTPS) connections, and saved orders and profiles can be opened only by the
          signed-in customer they belong to and our studio's admin. No online service is completely secure, so please
          tell us straight away if you think your information has been misused.
        </p>
      </Block>

      <Block id="changes" title="Changes to this policy">
        <p>If we change this policy we will post the new version here and update the date at the top.</p>
      </Block>

      <Block id="contact-us" title="Contact us">
        <p>For privacy questions, requests or complaints:</p>
        <address>
          Amman Studios Gifts<br />
          {STUDIO_ADDRESS}<br />
          Phone and WhatsApp: <a href="tel:+918682001729">+91 86820 01729</a><br />
          Mon–Sat, 10:00 AM – 7:30 PM
        </address>
      </Block>
    </article>
  );
}
