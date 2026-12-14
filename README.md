# Cricket Auction Pro

A responsive cricket tournament registration and real-time auction starter built with HTML, CSS, JavaScript, Node.js, Express and Socket.IO.

## Run locally
1. Install Node.js (LTS).
2. Extract this folder.
3. Open a terminal in this folder.
4. Run `npm install`
5. Run `npm start`
6. Open http://localhost:3000

## Demo accounts
- Admin: `admin` / `admin123`
- Team A: `team_a` / `team123`
- Team B: `team_b` / `team123`
- Team C: `team_c` / `team123`

Open the website in multiple browser windows to test real-time bidding. Use the admin in one window and team accounts in other windows.

## Player registration
Players can open `/` and click "I'm a player — register for the auction". Registrations are pending until approved by admin.

## Important limitations before public deployment
This is a working prototype, not a production-ready tournament system:
- Demo users, teams, players and auction state are stored in server memory. Restarting the server resets them.
- Add MongoDB or PostgreSQL persistence before real use.
- Replace demo credentials with secure user creation, password reset and role-based account management.
- Use HTTPS, a strong SESSION_SECRET, secure cookies, rate limiting, input validation and CSRF protection in production.
- Configure persistent image storage (e.g. Cloudinary or S3); this prototype stores uploaded images as data URLs in memory.
- Add an auction clock enforcement rule on the server before production. This starter displays a countdown; the admin currently closes each lot manually.
- For deployment, use a Node hosting provider that supports persistent WebSocket connections. Configure trusted proxy and secure session cookies for HTTPS.

## Main features
- Admin and team-owner role logins
- Player registration with image upload
- Admin approval/rejection
- Socket.IO live auction state
- Team bids, minimum increments and purse validation
- Sold/unsold handling and squad allocation
- Live team purse and player-pool dashboard
