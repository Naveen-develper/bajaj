# Nodex — BFHL Graph Analyzer

Parses directed edges, builds tree hierarchies, detects cycles.  
Built for SRM Full Stack Engineering Challenge.

## Setup

```
npm install
npm start
```

Opens at http://localhost:3000

## API

`POST /bfhl` with JSON body `{ "data": ["A->B", "A->C", ...] }`

Returns hierarchies, invalid entries, duplicate edges, and summary.

## Deploy

Works on Vercel, Render, Railway etc.  
For Vercel: `vercel --prod`

## Config

Edit `server.js` and update your credentials (userId, emailId, rollNumber).
