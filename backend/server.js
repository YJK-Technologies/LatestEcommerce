// //server.js
// const express = require("express");
// const cors = require("cors");
// const dataRoutes = require("./routes/dataRoutes");
// const app = express();
// const PORT = 5508;

// app.use(cors());
// app.use(express.json({limit:'10mb'}));
// app.use(express.urlencoded({ limit: "10mb", extended: true })); 

// app.use("/", dataRoutes);


// app.listen(PORT, () => {
//   console.log(`Server is running on port ${PORT}`);
// });

// server.js (Local HTTP)
require("dotenv").config();
const express = require("express");
const dataRoutes = require("./routes/dataRoutes");
const { applySecurityAndParsers } = require("./config/securityConfig");

const app = express();
const PORT = Number(process.env.PORT);
const bodyLimit = process.env.JSON_BODY_LIMIT;

applySecurityAndParsers(app, bodyLimit);
app.use("/", dataRoutes);

app.use("/hero_banners",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static("D:\\yjk_uploads\\hero_banners")
);
app.use(
  "/categories",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static("D:\\yjk_uploads\\categories")
);

app.use(
  "/product_gallery",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static("D:\\yjk_uploads\\product_gallery")
);

app.use(
  "/products",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static("D:\\yjk_uploads\\products")
);

app.use(
  "/store_settings",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static("D:\\yjk_uploads\\store_settings")
);

app.listen(PORT, () => {
  console.log(`Local server running on http://localhost:${PORT}`);
});