# FixIt Campus — COMSATS Lahore

A mobile-friendly campus issue reporting app for COMSATS University Lahore students and maintenance staff.

## Staff Admin Password

- **Admin Screen:** Click **Staff Admin** in the top navigation bar (or visit `/admin`).
- **Password:** `admin123` (can be overridden via `ADMIN_PASSWORD` in your environment secrets).

## Core Workflow

1. Students tap **Report an Issue**, upload a photo, select a campus location (`Library`, `Cafeteria`, `Hostel`, `Academic Block`, `Washrooms`, `Parking`, `Other`), and add a short description.
2. **Gemini** analyzes the photo and description on the server (`/api/analyze`) and suggests a **Category** (`Electrical`, `Plumbing`, `Cleanliness`, `Furniture`, `Safety`, `Other`) and **Urgency** (`Low`, `Medium`, `High`). Students can accept or change both before submitting, or continue manually if analysis is unavailable.
3. Submitted reports are stored in **Cloud Firestore** and appear immediately on the public board with photo, location, category, urgency, date, and status.
4. Students can filter the board by **Status**, **Category**, and **Location**.
5. Staff sign in on **Staff Admin** with `admin123` to update report statuses between `Reported`, `In Progress`, and `Fixed`.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
