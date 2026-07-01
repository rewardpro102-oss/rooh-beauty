# Rooh Beauty — Backend (Multi-user + Orders → Excel + Receipts)

Aapki site pehle sirf browser ke localStorage mein data rakhti thi — iska matlab
har user ka data sirf uske apne browser tak seemit tha, aur "order Excel file
mein jaaye" jaisa kaam bilkul possible nahi tha, kyunki static HTML file
server par kuch save nahi kar sakti.

Yeh folder ek **real Node.js backend** hai jo:

- ✅ Hazaron users ko signup / login / logout karne deta hai (asli database mein, password hash karke)
- ✅ Har order ko `data/rooh.db` (SQLite database) mein save karta hai
- ✅ Har order ko turant `data/orders.xlsx` (Excel file) mein ek naya row add karke likh deta hai
- ✅ Har order ka ek PDF receipt banata hai (`data/receipts/ORDER-NUMBER.pdf`), jo customer download kar sakta hai
- ✅ Admin panel mein ek naya "Orders" tab hai jahan se saari orders dekh sakte ho aur poori Excel file download kar sakte ho

Aapki poori original website (design, products, cart, wishlist, admin — sab kuch)
waisi ki waisi hai, `public/index.html` mein. Bas login/signup/checkout ab
real backend se baat karte hain, localStorage se nahi.

## 1. Install (ek baar)

Aapke paas [Node.js](https://nodejs.org) (v18 ya usse upar) installed hona chahiye.

```bash
cd rooh-backend
npm install
```

## 2. Configuration

`.env.example` ko copy karke `.env` banao aur values badlo:

```bash
cp .env.example .env
```

`.env` mein zaroor badlo:
- `JWT_SECRET` — koi bhi lamba random string (login sessions secure karne ke liye)
- `ADMIN_KEY` — jo key admin panel ke "Orders" tab mein daal kar saari orders dekhoge

## 3. Run

```bash
npm start
```

Server chalu ho jayega: `http://localhost:3000` — yahi par aapki poori website bhi
dikhegi (koi alag frontend hosting ki zaroorat nahi).

Production mein deploy karne ke liye koi bhi Node hosting chalega (Railway,
Render, a VPS, etc.) — bas iss poore folder ko upload karke `npm install` aur
`npm start` chalao, aur `.env` set karo.

## 4. Kaise kaam karta hai

- **Signup/Login/Logout**: `AuthManager` ab `/api/auth/signup`, `/api/auth/login`,
  `/api/auth/logout` ko call karta hai. Session ek secure httpOnly cookie mein
  rehta hai (30 din tak yaad rakhta hai).
- **Order place karna**: Checkout ke "Place Order" par click karte hi order
  `/api/orders` par POST hota hai. Backend:
  1. Order ko database mein save karta hai
  2. `data/orders.xlsx` mein naya row add karta hai (real time)
  3. `data/receipts/ORDER-NUMBER.pdf` banata hai
  4. Customer ko "Download Receipt" button dikhta hai
- **Admin → Orders tab**: Admin panel kholo → "Orders" tab → apni `ADMIN_KEY`
  daalo → saari orders list mein dikhengi, aur "Download Excel" button se
  poori `orders.xlsx` file download ho jayegi.

## 5. Important notes

- Yeh setup ek single server + SQLite database use karta hai, jo ek boutique
  jaisi shop ke liye (sainkdo-hazaron users aur orders) bilkul theek hai.
  Agar aage chal kar bahut zyada scale chahiye (lakhs of orders/din), toh
  SQLite ki jagah Postgres/MySQL move karna aasan hai — schema `db.js` mein hai.
- Products abhi bhi frontend (localStorage) mein hain, jaisa pehle tha. Agar
  chaho toh products ko bhi backend database mein move kiya ja sakta hai —
  bata dena, wo bhi bana denge.
- `data/` folder mein aapka database, Excel file, aur saare PDF receipts save
  hote hain — iska regular backup zaroor rakhna.
