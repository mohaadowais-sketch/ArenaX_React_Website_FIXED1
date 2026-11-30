# ArenaX — React Sports Reservation Website

A responsive React + Vite front-end for the ArenaX sports reservation assignment.

## Run it locally

1. Install Node.js (LTS).
2. Extract this ZIP.
3. Open the extracted `arenax-react` folder in VS Code.
4. Open the terminal in that folder and run:

```bash
npm install
npm run dev
```

5. Open the local URL printed by Vite (usually http://localhost:5173).

To make a production build:

```bash
npm run build
```

## Main files

- `index.html` — page entry point and metadata
- `src/main.jsx` — React entry point
- `src/App.jsx` — website layout, navigation, authentication, booking and cancellation flows
- `src/style.css` — responsive visual styling
- `src/menu.js` — navigation configuration
- `src/script.js` — facilities, time slots, fee calculations, availability and storage helpers

## Included interactions

- Search venues and filter by sport
- Register and log in
- Password hashing with browser Web Crypto SHA-256 and per-user salt
- Choose a date and hourly slot
- Live availability counts and full-slot prevention
- 20% peak-hour surcharge and optional ₹100 rental kit
- Simulated UPI / card / netbanking checkout
- Unique booking IDs and payment references
- View and cancel bookings, with the assignment's refund policy
- Data persistence in browser `localStorage`

## Important limitations

This is a client-side academic demonstration, not a production booking service. Data is stored separately in each browser and is not shared between users or devices. Payments are simulated; no payment gateway is connected. For real deployment, move authentication, booking validation, availability locking and payment processing to a secure backend/database. Do not use localStorage as a production credential store.

The venue photographs are loaded from Unsplash and therefore need an internet connection. Replace them with locally licensed images if required by your submission.
