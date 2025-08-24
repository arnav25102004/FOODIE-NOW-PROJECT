# FoodieNow - Full Stack CRUD + Email + Uploads

Tech stack: HTML + CSS + Vanilla JS (frontend), Node.js + Express + MySQL + Multer + Nodemailer (backend)

## Features
- User registration with profile picture upload (Multer, stored locally under `server/uploads/profiles`)
- Registration confirmation email via Nodemailer
- Users CRUD REST API backed by MySQL
- Simple Orders API that emails order confirmation to the customer
- Multiple frontend pages: Home, Register, Users, Order, About
- Nodemon for development, sample `.env.example`

## Getting Started

1. Install dependencies
```bash
cd /workspace
npm install
```

2. Configure environment
```bash
cp server/.env.example server/.env
# Edit server/.env with your MySQL and Gmail App Password
```

3. Prepare MySQL database
- Create a MySQL database named `foodienow` (or change `DB_NAME` in `.env`).
- The server auto-creates the `users` and `orders` tables on first run.

4. Run the server (Nodemon)
```bash
npm run dev
```
Server runs at `http://localhost:3001`.

5. Open the frontend
- Open `index.html` in your browser (or serve statically).

## REST API

- `POST /api/users` (multipart/form-data)
  - fields: `name`, `email`, `phone`, `profilePicture` (file)
- `GET /api/users`
- `GET /api/users/:id`
- `PUT /api/users/:id` (multipart/form-data; same fields as POST, file optional)
- `DELETE /api/users/:id`
- `POST /api/orders` (JSON: `{ userEmail, items:[{name,qty,price}], total, address }`)

## Frontend Pages
- `register.html` – form to register a user, uploads profile picture
- `users.html` – list, update, and delete users
- `order.html` – simple order creator that emails confirmation
- `about.html` – info page

## Testing with Postman/Thunder Client
- Import the above endpoints; try registering a user with a picture.

## Notes
- Images are stored locally. If you redeploy, preserve `server/uploads/`.
- For Gmail, enable 2FA and create an App Password.