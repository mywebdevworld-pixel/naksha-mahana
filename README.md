# نقشہ ماہانہ — Naksha Mahana App

A React Native (Expo) app for 50 Maktabs to upload and view their monthly plans (Naksha Mahana) as images.

---

## Features

| Feature | Detail |
|---|---|
| 🔐 Auth | Each maktab has its own login (Firebase Auth) |
| 🏠 Home Feed | All uploads from all maktabs, newest first |
| 🔍 Search | Search by maktab name in real-time |
| 📤 Upload | Pick from gallery or take a photo, upload to Cloudinary |
| ☁️ Storage | Images stored on Cloudinary (free tier: 25 GB) |
| 🗄️ Database | Firestore stores upload metadata |

---

## Project Structure

```
naksha-mahana/
├── App.js                        # Root component
├── src/
│   ├── config/
│   │   ├── firebase.js           # 🔴 Add your Firebase config here
│   │   └── cloudinary.js         # 🔴 Add your Cloudinary config here
│   ├── constants/
│   │   └── maktabs.js            # All 50 maktab names & helpers
│   ├── context/
│   │   └── AuthContext.js        # Auth state management
│   ├── navigation/
│   │   └── AppNavigator.js       # Stack navigator
│   └── screens/
│       ├── LoginScreen.js        # Login with maktab name + password
│       ├── HomeScreen.js         # Feed + search
│       └── UploadScreen.js       # Image picker + upload
├── scripts/
│   └── seedFirebaseUsers.js      # One-time script to create all 50 users
└── firestore.rules                # Firestore security rules
```

---

## Setup Instructions

### Step 1 — Firebase

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project (e.g. `naksha-mahana`)
3. Enable **Authentication → Email/Password** sign-in method
4. Create a **Firestore Database** (Start in production mode)
5. Go to **Project Settings → Your Apps → Add App → Web**
6. Copy the config and paste it into `src/config/firebase.js`

### Step 2 — Cloudinary

1. Sign up at [https://cloudinary.com](https://cloudinary.com) (free)
2. From the Dashboard, note your **Cloud Name**
3. Go to **Settings → Upload → Add upload preset**
   - Set **Signing Mode** to `Unsigned`
   - Note the preset name
4. Paste both values into `src/config/cloudinary.js`

### Step 3 — Seed 50 Maktab Users

Run this **once** from your computer (not inside the app):

```bash
# Install firebase-admin in the scripts folder
cd scripts
npm init -y
npm install firebase-admin

# Download Service Account Key:
# Firebase Console → Project Settings → Service Accounts → Generate new private key
# Save it as scripts/serviceAccountKey.json

node seedFirebaseUsers.js
```

This creates:
- 50 Firebase Auth users with emails like `malpora@nakshamahana.app`
- Default password: `Maktab@1234` (share individually with each maktab, ask them to change)
- A `/maktabs/{uid}` Firestore document for each

### Step 4 — Deploy Firestore Rules

In Firebase Console → Firestore → Rules, paste the contents of `firestore.rules`.

### Step 5 — Run the App

```bash
cd naksha-mahana
npm start
# Scan QR code with Expo Go app on your phone
```

---

## Maktab Login Details (share privately)

| Maktab | Email | Default Password |
|---|---|---|
| Malpora | malpora@nakshamahana.app | Maktab@1234 |
| Sonpah | sonpah@nakshamahana.app | Maktab@1234 |
| … (50 total) | … | Maktab@1234 |

> 🔒 Each maktab should change their password after first login via Firebase Console or by adding a "Change Password" screen.

---

## Tech Stack

- **React Native** (Expo)
- **Firebase Auth** — email/password authentication
- **Cloud Firestore** — stores upload metadata (maktab name, image URL, timestamp, note)
- **Cloudinary** — stores actual images
- **React Navigation** — stack navigation
