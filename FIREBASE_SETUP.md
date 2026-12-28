# Firebase Setup

The app is configured to use the Firebase project `commerce-c02d2` in `src/firebase.js`. If you created a different Firebase project, replace that web app configuration with the values from Firebase Console > Project settings > Your apps.

## Enable Firebase services

1. In Firebase Console, open **Authentication > Sign-in method** and enable **Email/Password** and **Google**.
2. In **Authentication > Settings > Authorized domains**, add every hostname serving the app. For production, add `www.ammanstudiosgifts.com` and `ammanstudiosgifts.com`; for local development add the hostname in your browser's address bar (for example, `localhost` or `127.0.0.1`).
3. Create a **Cloud Firestore** database.
4. Under **Authentication > Users**, verify the admin account exists in this project. The admin login uses Email/Password, and its UID must be `WhT8jBMYjkdafDXrz8BZPelpv6h1` with the `admin: true` custom claim. Grant the claim from the trusted Admin SDK setup in [README.md](./README.md); both the app and Firestore rules require it. If sign-in reports `auth/invalid-credential`, verify the email/password provider is enabled and reset the password for that account; publishing Firestore rules does not change sign-in credentials.
5. In Firestore **Rules**, publish the contents of `firestore.rules` from this repository.

The app writes public customer orders to `orders` and enquiries to `inquiries`. Each order also gets a `tracking` record with the same ID, holding only its status, items and total (no address or phone). Customers open it at `/track/<orderId>`; anyone with an order ID can read that one record, but nobody except the admin can list them. The admin changes the status from the Orders page. Re-publish `firestore.rules` whenever it changes — until the `tracking` rules are live, orders still save but customers can't track them. Only the signed-in Firebase user with the configured admin UID can read or delete those records. The UID is an identifier, not a password; access still requires successful Firebase email/password authentication.

Firebase web configuration is included in the browser bundle by design. Do not put service-account keys or other private credentials in `src/firebase.js` or any `VITE_` variable.

## Website push notifications

The pasted Web Push certificate public key is configured in
`src/data/pushNotifications.js`. After a user signs in on the HTTPS website,
the browser asks for notification permission and stores the Web FCM token under
that user's `users/{uid}/deviceTokens` collection.

1. In Firebase Console, open **Project settings > Cloud Messaging > Web Push certificates**
   and confirm the matching public key is registered.
2. Deploy `public/firebase-messaging-sw.js` with the website build.
3. Deploy `firestore.rules` and all notification functions:

```powershell
firebase login
firebase deploy --only firestore:rules,functions
```

The deployed functions notify the configured admin UID of new orders and
enquiries/bookings, notify signed-in customers when their order status changes,
and broadcast newly added products or price reductions to registered customer
devices. When the admin is signed in on the website, new booking requests also
show an in-dashboard alert. Browser push notifications require users to be
signed in and to grant permission.
