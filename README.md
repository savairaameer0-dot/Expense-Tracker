# Expense Tracker (Full Stack)

A personal expense tracker with real user accounts. Sign up, log in, and your data is saved on a server in a database, so it is still there after you clear your browser.

Built as a learning project: it started as a plain HTML/CSS/JS page that saved everything in `localStorage`, and grew into a full stack app with a Node.js backend.

## Features

- Sign up and log in (passwords hashed with bcrypt, login tokens expire after 7 days)
- Add, edit and delete transactions
- Dashboard with spending by category, last 6 months chart and recent transactions
- Monthly budgets per category, with a marker that shows where an even pace would be today
- Recurring rules (rent, internet bill, Netflix, gym fee): the server adds the transaction on every due date, and checks once an hour
- Multi-currency with a base currency and editable exchange rates; the server converts everything again when you change them
- Import many transactions from a bank statement CSV, with automatic categories and duplicate skipping
- Export all your transactions as CSV
- Search and category filter
- Light and dark theme
- Every request is validated, and each user can only see and change their own data

## Tech Stack

| Part | Tools |
|------|-------|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Node.js (18 or newer), Express |
| Database | SQLite |
| Security | bcrypt password hashing, JWT login tokens |

## Project Structure

```
Expense-Tracker/
  public/     index.html, style.css, script.js     (frontend)
  server/     server.js, db.js, package.json, .env.example
  README.md
```

## Getting Started

1. Install [Node.js](https://nodejs.org) (version 18 or newer).
2. Clone the repo:

   ```bash
   git clone https://github.com/savairaameer0-dot/Expense-Tracker.git
   cd Expense-Tracker/server
   ```

3. Install the packages:

   ```bash
   npm install
   ```

4. Create your `.env` file from the example:

   ```bash
   copy .env.example .env      # Windows
   cp .env.example .env        # Mac / Linux
   ```

5. Open `.env` and set `JWT_SECRET` to your own long random text (20 or more characters). This key signs the login tokens, so keep it private.
6. Start the server:

   ```bash
   npm start
   ```

7. Open **http://localhost:3000** in your browser.

Do not double-click `index.html`. The page has to be served by the server, otherwise login and saving will not work.

## Important Notes

- The `.env` file and the database (`server/data/`) are never pushed to GitHub (see `.gitignore`).
- The database file is created automatically the first time the server starts.
- Exchange rates are fixed numbers that you edit in Settings. They are not live rates.

## Roadmap

- Live exchange rates from an API
- Password reset (needs email sending)
- Deploying online (needs hosting that can run Node and keep the SQLite file)

## A note on how this was built

This is a learning project. I am building it step by step to improve my skills in HTML, CSS, JavaScript and backend development.
