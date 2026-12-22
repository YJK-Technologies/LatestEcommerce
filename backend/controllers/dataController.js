// // controllers/dataController.js
const sql = require("mssql");
const jwt = require("jsonwebtoken");
const connection = require("../connection/connection");
const { getRefreshCookieOptions } = require("../config/securityConfig");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const dbConfig = require("../config/dbConfig.js");
const transporter = require("../mailer");
const otpStorage = {};
const generateOTP = () => Math.floor(1000 + Math.random() * 9000).toString();

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || "15m";
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || "7d";

const UPLOAD_ROOT = "D:\\yjk_uploads";

const UPLOAD_DIRS = {
  banner: { dir: path.join(UPLOAD_ROOT, "hero_banners"), prefix: "BNR" },
  category: { dir: path.join(UPLOAD_ROOT, "categories"), prefix: "CAT" },
  gallery: { dir: path.join(UPLOAD_ROOT, "product_gallery"), prefix: "GAL" },
  product: { dir: path.join(UPLOAD_ROOT, "products"), prefix: "PRD" },
  store_settings: { dir: path.join(UPLOAD_ROOT, "store_settings"), prefix: "QR" },
};

// Ensure all upload folders exist once on startup
for (const { dir } of Object.values(UPLOAD_DIRS)) {
  fs.mkdirSync(dir, { recursive: true });
}

function getTargetConfig(type) {
  const config = UPLOAD_DIRS[type];
  if (!config) {
    throw new Error(`Unsupported upload type: ${type}`);
  }
  return config;
}

function extractFileName(rawSource) {
  if (!rawSource || typeof rawSource !== "string") return "";
  const val = rawSource.trim();
  if (!val || val.startsWith("data:image/") || val.startsWith("blob:")) return "";

  try {
    if (val.startsWith("http://") || val.startsWith("https://")) {
      const { pathname } = new URL(val);
      return decodeURIComponent(path.basename(pathname || ""));
    }
  } catch {
    // Fallback to path parsing below
  }

  return decodeURIComponent(path.basename(val.replace(/\\/g, "/")));
}

function isSafeChildPath(baseDir, candidatePath) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedCandidate = path.resolve(candidatePath);
  return resolvedCandidate !== resolvedBase && resolvedCandidate.startsWith(resolvedBase + path.sep);
}

function saveImageFile(type, rawImage) {
  if (!rawImage || typeof rawImage !== "string") return "";
  const val = rawImage.trim();
  if (!val) return "";

  const { dir, prefix } = getTargetConfig(type);
  const match = val.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);

  if (match) {
    const rawExt = match[1].toLowerCase();
    const ext = rawExt === "jpeg" ? "jpg" : rawExt;
    const fileName = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;
    const fullPath = path.join(dir, fileName);

    fs.writeFileSync(fullPath, Buffer.from(match[2], "base64"));
    return fullPath;
  }

  const fileName = extractFileName(val);
  return fileName ? path.join(dir, fileName) : val;
}

function deleteImageFile(type, rawImage, matchToken = "") {
  const { dir } = getTargetConfig(type);
  if (!fs.existsSync(dir)) return;

  const fileName = extractFileName(rawImage);
  const targetNoExt = fileName ? fileName.replace(/\.[^/.]+$/, "") : "";
  const safeToken = String(matchToken || "").trim();

  if (!fileName && !safeToken) return;

  for (const file of fs.readdirSync(dir)) {
    const fileNoExt = file.replace(/\.[^/.]+$/, "");
    const matchesFile =
      Boolean(fileName) && (file === fileName || (targetNoExt && fileNoExt === targetNoExt));
    const matchesToken = Boolean(safeToken) && file.includes(safeToken);

    if (matchesFile || matchesToken) {
      const filePath = path.join(dir, file);
      if (isSafeChildPath(dir, filePath) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  }
}

function syncUpdatedImage(type, newRawImage, oldRawImage) {
  const oldFileName = extractFileName(oldRawImage);
  const savedPath = saveImageFile(type, newRawImage);
  const newFileName = extractFileName(savedPath);

  if (oldFileName && oldFileName !== newFileName) {
    deleteImageFile(type, oldRawImage);
  }

  return savedPath;
}

function resolveAppRole(userRow) {
  const roleStr = String(userRow.role_id ?? "").trim().toLowerCase();
  const isSuperAdmin = String(userRow.super_admin ?? "").trim().toLowerCase() === "yes";
  if (isSuperAdmin || roleStr === "ad" || roleStr === "admin" || roleStr === "1") {
    return "admin";
  }
  return "customer";
}

function issueTokens(res, payload) {
  const accessToken = jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES_IN });
  const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
  res.cookie("yjk_refresh_token", refreshToken, getRefreshCookieOptions());
  return { accessToken, refreshToken };
}

const getCategoriesMaster = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "ICF")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_Item_Category_Master @mode,'','','','','','','',0,0,0,0,'','','','','',@company_code,@location_code,0,'','','','',''`);

    if (result.recordset.length > 0) {
      return res.status(200).json(result.recordset);
    }
    return res.status(404).json({ message: "Data not found" });
  } catch (err) {
    console.error("getCategoriesMaster Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const loginWithEmail = async (req, res) => {
  const { email_id, user_password } = req.body;

  if (!email_id || !user_password) {
    return res.status(400).json({
      success: false,
      message: "Email ID and password are required",
    });
  }

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "ELUC")
      .input("user_password", sql.NVarChar, user_password)
      .input("email_id", sql.NVarChar, email_id)
      .query("EXEC sp_user_info_hdr @mode,'','','','','','',@user_password,'','','',@email_id,'','','','','','','','','','','','','','','',''");

    const userRow = result.recordset?.[0];
    if (!userRow) {
      return res.status(401).json({
        success: false,
        message: "Invalid Email ID or Password",
      });
    }

    const payload = {
      user_code: String(userRow.user_code || "").trim(),
      email_id: String(userRow.email_id || email_id).trim(),
      company_code: String(userRow.company_code || "").trim(),
      role: resolveAppRole(userRow),
    };

    const { accessToken, refreshToken } = issueTokens(res, payload);

    return res.status(200).json({
      success: true,
      accessToken,
      refreshToken,
      expiresIn: 900,
      user: userRow,
    });
  } catch (err) {
    console.error("loginWithEmail Error:", err);
    const msg = err?.originalError?.info?.message || err.message || "Internal Server Error";
    const isAuthErr = /invalid|closed|inactive|required/i.test(msg);
    return res.status(isAuthErr ? 401 : 500).json({
      success: false,
      message: msg,
    });
  }
};

const refreshTokenHandler = async (req, res) => {
  const token = req.cookies?.yjk_refresh_token || req.body?.refreshToken;
  if (!token) {
    return res.status(401).json({ success: false, message: "Refresh token missing" });
  }

  try {
    const decoded = jwt.verify(token, REFRESH_SECRET);
    const payload = {
      user_code: decoded.user_code,
      email_id: decoded.email_id,
      company_code: decoded.company_code,
      role: decoded.role,
    };
    const tokens = issueTokens(res, payload);
    return res.status(200).json({ success: true, ...tokens, expiresIn: 900 });
  } catch {
    res.clearCookie("yjk_refresh_token", { path: "/" });
    return res.status(401).json({ success: false, message: "Invalid or expired refresh token" });
  }
};

const logoutUser = async (req, res) => {
  const jwtUser = req.user || {};
  const email_id = String(jwtUser.email_id || req.body?.email_id || "").trim();
  const company_code = String(jwtUser.company_code || req.body?.company_code || "").trim();
  const modified_by = String(jwtUser.user_code || req.body?.user_code || email_id).trim();

  if (!email_id || !company_code) {
    return res.status(400).json({
      success: false,
      message: "Email ID and company code are required for logout",
    });
  }

  try {
    const pool = await connection.connectToDatabase();
    await pool
      .request()
      .input("mode", sql.NVarChar, "ELO")
      .input("company_code", sql.NVarChar, company_code)
      .input("email_id", sql.NVarChar, email_id)
      .input("modified_by", sql.NVarChar, modified_by)
      .query("EXEC sp_user_info_hdr @mode,@company_code,'','','','','','','','','',@email_id,'','','','','','',@modified_by,@modified_by,'','','','','','','',''");

    res.clearCookie("yjk_refresh_token", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (err) {
    console.error("logoutUser Error:", err);
    const msg = err?.originalError?.info?.message || err.message || "Internal Server Error";
    return res.status(500).json({
      success: false,
      message: msg,
    });
  }
};

// Code added by SakthiGanesh J on 14-12-2026
const sendOTP = async (email, otp, storeName = "YJK Store") => {
  const mailOptions = {
    from: "alert@yjktechnologies.com",
    to: email,
    subject: `${storeName} - Password Reset OTP`,
    text: `Your password reset verification code is: ${otp}. This code expires in 5 minutes.`,
  };
  await transporter.sendMail(mailOptions);
};

const forgetPassword = async (req, res) => {
  const { email_id, company_code = "", store_name = "YJK Store" } = req.body;
  const cleanEmail = String(email_id || "").trim().toLowerCase();

  if (!cleanEmail) {
    return res.status(400).json({ success: false, message: "Email address is required." });
  }

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "VE")
      .input("company_code", sql.NVarChar, company_code)
      .input("email_id", sql.NVarChar, cleanEmail)
      .query(
  `EXEC sp_user_info_hdr @mode, @company_code, '', '', '', '', '', '', '', '', @email_id, '', '', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL`
);

    if (result.recordset.length > 0) {
      const otp = generateOTP();
      await sendOTP(cleanEmail, otp, store_name);

      otpStorage[cleanEmail] = {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
        verified: false,
      };

      return res.status(200).json({
        success: true,
        message: "4-digit verification code sent to your email.",
      });
    }

    return res.status(404).json({ success: false, message: "Email address not found." });
  } catch (error) {
    console.error("Error in forgetPassword:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Unable to send OTP.",
    });
  }
};

const verifyOtp = (req, res) => {
  const { email_id, enteredOtp } = req.body;
  const cleanEmail = String(email_id || "").trim().toLowerCase();
  const record = otpStorage[cleanEmail];

  if (!record) {
    return res.status(401).json({ success: false, message: "OTP not requested or expired." });
  }
  if (Date.now() > record.expiresAt) {
    delete otpStorage[cleanEmail];
    return res.status(401).json({ success: false, message: "OTP has expired. Please request a new one." });
  }
  if (record.otp !== String(enteredOtp || "").trim()) {
    return res.status(401).json({ success: false, message: "Invalid OTP." });
  }

  otpStorage[cleanEmail].verified = true;
  return res.status(200).json({ success: true, message: "OTP verified successfully." });
};

const Passwords = async (req, res) => {
  const { email_id, user_password, company_code = "" } = req.body;
  const cleanEmail = String(email_id || "").trim().toLowerCase();
  const record = otpStorage[cleanEmail];

  if (!record || !record.verified) {
    return res.status(403).json({
      success: false,
      message: "Please verify your OTP before resetting password.",
    });
  }

  try {
    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "UP")
      .input("company_code", sql.NVarChar, company_code)
      .input("email_id", sql.NVarChar, cleanEmail)
      .input("user_password", sql.NVarChar, String(user_password || "").trim())
      .query(
  `EXEC sp_user_info_hdr @mode, @company_code, '', '', '', '', @user_password, '', '', '', @email_id, '', '', '', '', '', '', 'SELF_RESET', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL`
);

    delete otpStorage[cleanEmail];
    return res.status(200).json({ success: true, message: "Password updated successfully." });
  } catch (err) {
    console.error("Error in Passwords:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Error updating password.",
    });
  }
};

// Code ended by SakthiGanesh J on 14-12-2026
// Code added by Dinesh Gokul on 02-12-2026
const brandsInsert = async (req, res) => {
  const { brand_name, primary_category, origin_country, product_count, is_featured, brand_status, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("brand_name", sql.NVarChar, brand_name)
      .input("primary_category", sql.NVarChar, primary_category)
      .input("origin_country", sql.NVarChar, origin_country)
      .input("product_count", sql.Int, product_count)
      .input("is_featured", sql.Bit, is_featured)
      .input("brand_status", sql.NVarChar, brand_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_brands @mode, 0, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "brands inserted successfully" });
  } catch (err) {
    console.error("Error during brands insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const brandsUpdate = async (req, res) => {
  const { brand_id, brand_status, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("brand_id", sql.NVarChar, brand_id)
      .input("brand_status", sql.NVarChar, brand_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_brands @mode, @brand_id, '', '', '', 0, 0, @brand_status, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "brands updated successfully" });
  } catch (err) {
    console.error("Error during brands update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const brandsDelete = async (req, res) => {
  const { brand_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("brand_id", sql.NVarChar, brand_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_brands @mode, @brand_id, '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "brands deleted successfully" });
  } catch (err) {
    console.error("Error during brands delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const brandsLoopInsert = async (req, res) => {
  const brandsData = req.body.brandsData;
  if (!brandsData || !brandsData.length) {
    return res.status(400).json("Invalid or empty brandsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of brandsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("brand_name", sql.NVarChar, item.brand_name)
        .input("primary_category", sql.NVarChar, item.primary_category)
        .input("origin_country", sql.NVarChar, item.origin_country)
        .input("product_count", sql.Int, item.product_count)
        .input("is_featured", sql.Bit, item.is_featured)
        .input("brand_status", sql.NVarChar, item.brand_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_brands @mode, @brand_id, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("brands data inserted successfully");
  } catch (err) {
    console.error("Error in brandsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated brandsLoopUpdate API for sp_brands
const brandsLoopUpdate = async (req, res) => {
  const brandsData = req.body.brandsData;
  if (!brandsData || !brandsData.length) {
    return res.status(400).json("Invalid or empty brandsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of brandsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("brand_name", sql.NVarChar, item.brand_name)
        .input("primary_category", sql.NVarChar, item.primary_category)
        .input("origin_country", sql.NVarChar, item.origin_country)
        .input("product_count", sql.Int, item.product_count)
        .input("is_featured", sql.Bit, item.is_featured)
        .input("brand_status", sql.NVarChar, item.brand_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_brands @mode, @brand_id, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("brands data updated successfully");
  } catch (err) {
    console.error("Error in brandsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated brandsLoopDelete API for sp_brands
const brandsLoopDelete = async (req, res) => {
  const brandsData = req.body.brandsData;
  if (!brandsData || !brandsData.length) {
    return res.status(400).json("Invalid or empty brandsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of brandsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_brands @mode, @brand_id, '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("brands data deleted successfully");
  } catch (err) {
    console.error("Error in brandsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryInsert = async (req, res) => {
  const { product_id, image_url, sort_order, company_code, location_code, created_by } = req.body;

  try {
    const localImagePath = saveImageFile("gallery", image_url);

    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("product_id", sql.NVarChar, product_id)
      .input("image_url", sql.NVarChar(sql.MAX), localImagePath)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_product_gallery @mode, 0, @product_id, @image_url, @sort_order, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "product gallery inserted successfully" });
  } catch (err) {
    console.error("Error during product gallery insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryUpdate = async (req, res) => {
  const { gallery_id, image_url, old_image_url, company_code, location_code, modified_by } = req.body;

  try {
    const newImagePath = syncUpdatedImage("gallery", image_url, old_image_url);

    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "U")
      .input("gallery_id", sql.Int, Number(gallery_id))
      .input("image_url", sql.NVarChar(sql.MAX), newImagePath)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(
        `EXEC sp_product_gallery @mode, @gallery_id, '', @image_url, 0, @company_code, @location_code, '', '', @modified_by, ''`
      );

    res.status(200).json({
      success: true,
      message: "product gallery updated successfully",
      image_url: newImagePath,
    });
  } catch (err) {
    console.error("Error during product gallery update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryDelete = async (req, res) => {
  const { gallery_id, image_url, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("gallery_id", sql.Int, Number(gallery_id))
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_gallery @mode, @gallery_id, '', '', 0, @company_code, @location_code, '', '', '', ''`);

    deleteImageFile("gallery", image_url || "");

    res.status(200).json({ success: true, message: "product gallery deleted successfully" });
  } catch (err) {
    console.error("Error during product gallery delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryLoopInsert = async (req, res) => {
  const product_galleryData = req.body.product_galleryData;
  if (!product_galleryData || !product_galleryData.length) {
    return res.status(400).json("Invalid or empty product_galleryData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_galleryData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("gallery_id", sql.Int, item.gallery_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("image_url", sql.NVarChar, item.image_url)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, @image_url, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_gallery data inserted successfully");
  } catch (err) {
    console.error("Error in product_galleryLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated product_galleryLoopUpdate API for sp_product_gallery
const product_galleryLoopUpdate = async (req, res) => {
  const product_galleryData = req.body.product_galleryData;
  if (!product_galleryData || !product_galleryData.length) {
    return res.status(400).json("Invalid or empty product_galleryData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_galleryData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("gallery_id", sql.Int, item.gallery_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("image_url", sql.NVarChar, item.image_url)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, @image_url, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_gallery data updated successfully");
  } catch (err) {
    console.error("Error in product_galleryLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated product_galleryLoopDelete API for sp_product_gallery
const product_galleryLoopDelete = async (req, res) => {
  const product_galleryData = req.body.product_galleryData;
  if (!product_galleryData || !product_galleryData.length) {
    return res.status(400).json("Invalid or empty product_galleryData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_galleryData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("gallery_id", sql.Int, item.gallery_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, '', 0, @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_gallery data deleted successfully");
  } catch (err) {
    console.error("Error in product_galleryLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoInsert = async (req, res) => {
  const { Item_code, brand_id, subcategory_id, in_stock, stock_count, is_best_seller, is_new_arrival, is_limited_offer, free_delivery, delivery_estimate, product_description, 
  company_code, location_code, tag_name, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("Item_code", sql.NVarChar, Item_code)
      .input("brand_id", sql.NVarChar, brand_id)
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("in_stock", sql.Bit, in_stock)
      .input("stock_count", sql.Int, stock_count)
      .input("is_best_seller", sql.Bit, is_best_seller)
      .input("is_new_arrival", sql.Bit, is_new_arrival)
      .input("is_limited_offer", sql.Bit, is_limited_offer)
      .input("free_delivery", sql.Bit, free_delivery)
      .input("delivery_estimate", sql.NVarChar, delivery_estimate)
      .input("product_description", sql.NVarChar, product_description)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("tag_name", sql.NVarChar, tag_name)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, 
      @delivery_estimate, @product_description, @company_code, @location_code, @tag_name, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "item add info inserted successfully" });
  } catch (err) {
    console.error("Error during item add info insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoUpdate = async (req, res) => {
  const { Item_code, brand_id, subcategory_id, in_stock, stock_count, is_best_seller, is_new_arrival, is_limited_offer, free_delivery, delivery_estimate, product_description,
     company_code, location_code, tag_name, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("Item_code", sql.NVarChar, Item_code)
      .input("brand_id", sql.NVarChar, brand_id)
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("in_stock", sql.Bit, in_stock)
      .input("stock_count", sql.Int, stock_count)
      .input("is_best_seller", sql.Bit, is_best_seller)
      .input("is_new_arrival", sql.Bit, is_new_arrival)
      .input("is_limited_offer", sql.Bit, is_limited_offer)
      .input("free_delivery", sql.Bit, free_delivery)
      .input("delivery_estimate", sql.NVarChar, delivery_estimate)
      .input("product_description", sql.NVarChar, product_description)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("tag_name", sql.NVarChar, tag_name)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, 
      @delivery_estimate, @product_description, @company_code, @location_code, @tag_name, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "item add info updated successfully" });
  } catch (err) {
    console.error("Error during item add info update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoDelete = async (req, res) => {
  const { Item_code, brand_id, subcategory_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("Item_code", sql.NVarChar, Item_code)
      .input("brand_id", sql.NVarChar, brand_id)
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, '', 0, '', '', '', '', '', '', @company_code, @location_code, 0, '', '', '', ''`);

    res.status(200).json({ success: true, message: "item add info deleted successfully" });
  } catch (err) {
    console.error("Error during item add info delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoLoopInsert = async (req, res) => {
  const item_add_infoData = req.body.item_add_infoData;
  if (!item_add_infoData || !item_add_infoData.length) {
    return res.status(400).json("Invalid or empty item_add_infoData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of item_add_infoData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("Item_code", sql.NVarChar, item.Item_code)
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("in_stock", sql.Bit, item.in_stock)
        .input("stock_count", sql.Int, item.stock_count)
        .input("is_best_seller", sql.Bit, item.is_best_seller)
        .input("is_new_arrival", sql.Bit, item.is_new_arrival)
        .input("is_limited_offer", sql.Bit, item.is_limited_offer)
        .input("free_delivery", sql.Bit, item.free_delivery)
        .input("delivery_estimate", sql.NVarChar, item.delivery_estimate)
        .input("product_description", sql.NVarChar, item.product_description)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("tag_name", sql.NVarChar, item.tag_name)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, 
        @delivery_estimate, @product_description, @company_code, @location_code, @tag_name, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("item_add_info data inserted successfully");
  } catch (err) {
    console.error("Error in item_add_infoLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoLoopUpdate = async (req, res) => {
  const item_add_infoData = req.body.item_add_infoData;
  if (!item_add_infoData || !item_add_infoData.length) {
    return res.status(400).json("Invalid or empty item_add_infoData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of item_add_infoData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("Item_code", sql.NVarChar, item.Item_code)
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("in_stock", sql.Bit, item.in_stock)
        .input("stock_count", sql.Int, item.stock_count)
        .input("is_best_seller", sql.Bit, item.is_best_seller)
        .input("is_new_arrival", sql.Bit, item.is_new_arrival)
        .input("is_limited_offer", sql.Bit, item.is_limited_offer)
        .input("free_delivery", sql.Bit, item.free_delivery)
        .input("delivery_estimate", sql.NVarChar, item.delivery_estimate)
        .input("product_description", sql.NVarChar, item.product_description)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("tag_name", sql.NVarChar, item.tag_name)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, @delivery_estimate,
        @product_description, @company_code, @location_code, @tag_name, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("item_add_info data updated successfully");
  } catch (err) {
    console.error("Error in item_add_infoLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoLoopDelete = async (req, res) => {
  const item_add_infoData = req.body.item_add_infoData;
  if (!item_add_infoData || !item_add_infoData.length) {
    return res.status(400).json("Invalid or empty item_add_infoData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of item_add_infoData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("Item_code", sql.NVarChar, item.Item_code)
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, '', 0, '', '', '', '', '', '', @company_code, @location_code, 0, '', '', '', ''`);
    }
    res.status(200).json("item_add_info data deleted successfully");
  } catch (err) {
    console.error("Error in item_add_infoLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
// Code ended by Dinesh Gokul on 02-12-2026
// Code added by SakthiGanesh J on 03-12-2026
const product_highlightsInsert = async (req, res) => {
  const { product_id, highlight_summary, highlight_text, sort_order, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("product_id", sql.NVarChar, product_id)
      .input("highlight_summary", sql.NVarChar, highlight_summary)
      .input("highlight_text", sql.NVarChar, highlight_text)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_product_highlights @mode, 0, @product_id, @highlight_summary, @highlight_text, @sort_order, @company_code, @location_code, 
      @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "product highlights inserted successfully" });
  } catch (err) {
    console.error("Error during product highlights insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_highlightsUpdate = async (req, res) => {
  const { highlight_id, highlight_summary, highlight_text, sort_order, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("highlight_id", sql.Int, highlight_id)
      .input("highlight_summary", sql.NVarChar, highlight_summary)
      .input("highlight_text", sql.NVarChar, highlight_text)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_product_highlights @mode, @highlight_id, '', @highlight_summary, @highlight_text, @sort_order, @company_code, 
      @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "product highlights updated successfully" });
  } catch (err) {
    console.error("Error during product highlights update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_highlightsDelete = async (req, res) => {
  const { highlight_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("highlight_id", sql.Int, highlight_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_highlights @mode, @highlight_id, '', '', '', 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "product highlights deleted successfully" });
  } catch (err) {
    console.error("Error during product highlights delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_highlightsLoopInsert = async (req, res) => {
  const product_highlightsData = req.body.product_highlightsData;
  if (!product_highlightsData || !product_highlightsData.length) {
    return res.status(400).json("Invalid or empty product_highlightsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_highlightsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("highlight_id", sql.Int, item.highlight_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("highlight_summary", sql.NVarChar, item.highlight_summary)
        .input("highlight_text", sql.NVarChar, item.highlight_text)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_highlights @mode, @highlight_id, @product_id, @highlight_summary, @highlight_text, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_highlights data inserted successfully");
  } catch (err) {
    console.error("Error in product_highlightsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_highlightsLoopUpdate = async (req, res) => {
  const product_highlightsData = req.body.product_highlightsData;
  if (!product_highlightsData || !product_highlightsData.length) {
    return res.status(400).json("Invalid or empty product_highlightsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_highlightsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("highlight_id", sql.Int, item.highlight_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("highlight_summary", sql.NVarChar, item.highlight_summary)
        .input("highlight_text", sql.NVarChar, item.highlight_text)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_highlights @mode, @highlight_id, @product_id, @highlight_summary, @highlight_text, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_highlights data updated successfully");
  } catch (err) {
    console.error("Error in product_highlightsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_highlightsLoopDelete = async (req, res) => {
  const product_highlightsData = req.body.product_highlightsData;
  if (!product_highlightsData || !product_highlightsData.length) {
    return res.status(400).json("Invalid or empty product_highlightsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_highlightsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("highlight_id", sql.Int, item.highlight_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_highlights @mode, @highlight_id, @product_id, '', '', 0, @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_highlights data deleted successfully");
  } catch (err) {
    console.error("Error in product_highlightsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_specificationsInsert = async (req, res) => {
  const { spec_id, product_id, spec_key, spec_value, sort_order, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("spec_id", sql.Int, spec_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("spec_key", sql.NVarChar, spec_key)
      .input("spec_value", sql.NVarChar, spec_value)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_product_specifications @mode, @spec_id, @product_id, @spec_key, @spec_value, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "product specifications inserted successfully" });
  } catch (err) {
    console.error("Error during product specifications insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_specificationsUpdate = async (req, res) => {
  const { spec_id, product_id, spec_key, spec_value, sort_order, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("spec_id", sql.Int, spec_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("spec_key", sql.NVarChar, spec_key)
      .input("spec_value", sql.NVarChar, spec_value)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_product_specifications @mode, @spec_id, @product_id, @spec_key, @spec_value, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "product specifications updated successfully" });
  } catch (err) {
    console.error("Error during product specifications update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_specificationsDelete = async (req, res) => {
  const { spec_id, product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("spec_id", sql.Int, spec_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_specifications @mode, @spec_id, @product_id, '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "product specifications deleted successfully" });
  } catch (err) {
    console.error("Error during product specifications delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_specificationsLoopInsert = async (req, res) => {
  const product_specificationsData = req.body.product_specificationsData;
  if (!product_specificationsData || !product_specificationsData.length) {
    return res.status(400).json("Invalid or empty product_specificationsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_specificationsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("spec_id", sql.Int, item.spec_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("spec_key", sql.NVarChar, item.spec_key)
        .input("spec_value", sql.NVarChar, item.spec_value)
        .input("sort_order", sql.NVarChar, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_specifications @mode, @spec_id, @product_id, @spec_key, @spec_value, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_specifications data inserted successfully");
  } catch (err) {
    console.error("Error in product_specificationsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_specificationsLoopUpdate = async (req, res) => {
  const product_specificationsData = req.body.product_specificationsData;
  if (!product_specificationsData || !product_specificationsData.length) {
    return res.status(400).json("Invalid or empty product_specificationsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_specificationsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("spec_id", sql.Int, item.spec_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("spec_key", sql.NVarChar, item.spec_key)
        .input("spec_value", sql.NVarChar, item.spec_value)
        .input("sort_order", sql.NVarChar, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_specifications @mode, @spec_id, @product_id, @spec_key, @spec_value, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_specifications data updated successfully");
  } catch (err) {
    console.error("Error in product_specificationsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_specificationsLoopDelete = async (req, res) => {
  const product_specificationsData = req.body.product_specificationsData;
  if (!product_specificationsData || !product_specificationsData.length) {
    return res.status(400).json("Invalid or empty product_specificationsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_specificationsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("spec_id", sql.Int, item.spec_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_specifications @mode, @spec_id, @product_id, '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_specifications data deleted successfully");
  } catch (err) {
    console.error("Error in product_specificationsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_colorsInsert = async (req, res) => {
  const { product_id, color_name, color_hex, sort_order, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("product_id", sql.NVarChar, product_id)
      .input("color_name", sql.NVarChar, color_name)
      .input("color_hex", sql.NVarChar, color_hex)
      .input("sort_order", sql.NVarChar, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_product_colors @mode, 0, @product_id, @color_name, @color_hex, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "product colors inserted successfully" });
  } catch (err) {
    console.error("Error during product colors insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_colorsUpdate = async (req, res) => {
  const { color_id, product_id, color_name, color_hex, sort_order, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("color_id", sql.Int, color_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("color_name", sql.NVarChar, color_name)
      .input("color_hex", sql.NVarChar, color_hex)
      .input("sort_order", sql.NVarChar, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_product_colors @mode, @color_id, @product_id, @color_name, @color_hex, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "product colors updated successfully" });
  } catch (err) {
    console.error("Error during product colors update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_colorsDelete = async (req, res) => {
  const { color_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("color_id", sql.Int, color_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_colors @mode, @color_id, '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "product colors deleted successfully" });
  } catch (err) {
    console.error("Error during product colors delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_colorsLoopInsert = async (req, res) => {
  const product_colorsData = req.body.product_colorsData;
  if (!product_colorsData || !product_colorsData.length) {
    return res.status(400).json("Invalid or empty product_colorsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_colorsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("color_id", sql.Int, item.color_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("color_name", sql.NVarChar, item.color_name)
        .input("color_hex", sql.NVarChar, item.color_hex)
        .input("sort_order", sql.NVarChar, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_colors @mode, @color_id, @product_id, @color_name, @color_hex, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_colors data inserted successfully");
  } catch (err) {
    console.error("Error in product_colorsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_colorsLoopUpdate = async (req, res) => {
  const product_colorsData = req.body.product_colorsData;
  if (!product_colorsData || !product_colorsData.length) {
    return res.status(400).json("Invalid or empty product_colorsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_colorsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("color_id", sql.Int, item.color_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("color_name", sql.NVarChar, item.color_name)
        .input("color_hex", sql.NVarChar, item.color_hex)
        .input("sort_order", sql.NVarChar, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_colors @mode, @color_id, @product_id, @color_name, @color_hex, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_colors data updated successfully");
  } catch (err) {
    console.error("Error in product_colorsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_colorsLoopDelete = async (req, res) => {
  const product_colorsData = req.body.product_colorsData;
  if (!product_colorsData || !product_colorsData.length) {
    return res.status(400).json("Invalid or empty product_colorsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_colorsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("color_id", sql.Int, item.color_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_colors @mode, @color_id, @product_id, '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_colors data deleted successfully");
  } catch (err) {
    console.error("Error in product_colorsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_variantsInsert = async (req, res) => {
  const { product_id, variant_type, variant_value, caption, sort_order, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("product_id", sql.NVarChar, product_id)
      .input("variant_type", sql.NVarChar, variant_type)
      .input("variant_value", sql.NVarChar, variant_value)
      .input("caption", sql.NVarChar, caption)
      .input("sort_order", sql.NVarChar, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_product_variants @mode, 0, @product_id, @variant_type, @variant_value, @caption, @sort_order, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "product variants inserted successfully" });
  } catch (err) {
    console.error("Error during product variants insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_variantsUpdate = async (req, res) => {
  const { variant_id, variant_value,  sort_order, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("variant_id", sql.Int, variant_id)
      .input("variant_value", sql.NVarChar, variant_value)
      .input("sort_order", sql.NVarChar, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_product_variants @mode, @variant_id, '', '', @variant_value, '', @sort_order, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "product variants updated successfully" });
  } catch (err) {
    console.error("Error during product variants update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_variantsDelete = async (req, res) => {
  const { variant_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("variant_id", sql.Int, variant_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_variants @mode, @variant_id, '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "product variants deleted successfully" });
  } catch (err) {
    console.error("Error during product variants delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_variantsLoopInsert = async (req, res) => {
  const product_variantsData = req.body.product_variantsData;
  if (!product_variantsData || !product_variantsData.length) {
    return res.status(400).json("Invalid or empty product_variantsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_variantsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("variant_id", sql.Int, item.variant_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("variant_type", sql.NVarChar, item.variant_type)
        .input("variant_value", sql.NVarChar, item.variant_value)
        .input("caption", sql.NVarChar, item.caption)
        .input("sort_order", sql.NVarChar, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_variants @mode, @variant_id, @product_id, @variant_type, @variant_value, @caption, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_variants data inserted successfully");
  } catch (err) {
    console.error("Error in product_variantsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_variantsLoopUpdate = async (req, res) => {
  const product_variantsData = req.body.product_variantsData;
  if (!product_variantsData || !product_variantsData.length) {
    return res.status(400).json("Invalid or empty product_variantsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_variantsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("variant_id", sql.Int, item.variant_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("variant_type", sql.NVarChar, item.variant_type)
        .input("variant_value", sql.NVarChar, item.variant_value)
        .input("caption", sql.NVarChar, item.caption)
        .input("sort_order", sql.NVarChar, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_variants @mode, @variant_id, @product_id, @variant_type, @variant_value, @caption, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_variants data updated successfully");
  } catch (err) {
    console.error("Error in product_variantsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_variantsLoopDelete = async (req, res) => {
  const product_variantsData = req.body.product_variantsData;
  if (!product_variantsData || !product_variantsData.length) {
    return res.status(400).json("Invalid or empty product_variantsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_variantsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("variant_id", sql.Int, item.variant_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_variants @mode, @variant_id, @product_id, '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_variants data deleted successfully");
  } catch (err) {
    console.error("Error in product_variantsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cart_itemsInsert = async (req, res) => {
  const { cart_item_id, user_id, product_id, product_quantity, selected_color, selected_size, selected_storage, is_saved_for_later, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("cart_item_id", sql.Int, cart_item_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_quantity", sql.Int, product_quantity)
      .input("selected_color", sql.NVarChar, selected_color)
      .input("selected_size", sql.NVarChar, selected_size)
      .input("selected_storage", sql.NVarChar, selected_storage)
      .input("is_saved_for_later", sql.Bit, is_saved_for_later)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_cart_items @mode, @cart_item_id, @user_id, @product_id, @product_quantity, @selected_color, @selected_size, @selected_storage, @is_saved_for_later, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "cart items inserted successfully" });
  } catch (err) {
    console.error("Error during cart items insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cart_itemsUpdate = async (req, res) => {
  const { cart_item_id, user_id, product_id, product_quantity, selected_color, selected_size, selected_storage, is_saved_for_later, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("cart_item_id", sql.Int, cart_item_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_quantity", sql.Int, product_quantity)
      .input("selected_color", sql.NVarChar, selected_color)
      .input("selected_size", sql.NVarChar, selected_size)
      .input("selected_storage", sql.NVarChar, selected_storage)
      .input("is_saved_for_later", sql.Bit, is_saved_for_later)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_cart_items @mode, @cart_item_id, @user_id, @product_id, @product_quantity, @selected_color, @selected_size, @selected_storage, @is_saved_for_later, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "cart items updated successfully" });
  } catch (err) {
    console.error("Error during cart items update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cart_itemsDelete = async (req, res) => {
  const { cart_item_id, user_id, product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("cart_item_id", sql.Int, cart_item_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_cart_items @mode, @cart_item_id, @user_id, @product_id, 0, '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "cart items deleted successfully" });
  } catch (err) {
    console.error("Error during cart items delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cart_itemsLoopInsert = async (req, res) => {
  const cart_itemsData = req.body.cart_itemsData;
  if (!cart_itemsData || !cart_itemsData.length) {
    return res.status(400).json("Invalid or empty cart_itemsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of cart_itemsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("cart_item_id", sql.Int, item.cart_item_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_quantity", sql.Int, item.product_quantity)
        .input("selected_color", sql.NVarChar, item.selected_color)
        .input("selected_size", sql.NVarChar, item.selected_size)
        .input("selected_storage", sql.NVarChar, item.selected_storage)
        .input("is_saved_for_later", sql.Bit, item.is_saved_for_later)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_cart_items @mode, @cart_item_id, @user_id, @product_id, @product_quantity, @selected_color, @selected_size, @selected_storage, @is_saved_for_later, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("cart_items data inserted successfully");
  } catch (err) {
    console.error("Error in cart_itemsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cart_itemsLoopUpdate = async (req, res) => {
  const cart_itemsData = req.body.cart_itemsData;
  if (!cart_itemsData || !cart_itemsData.length) {
    return res.status(400).json("Invalid or empty cart_itemsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of cart_itemsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("cart_item_id", sql.Int, item.cart_item_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_quantity", sql.Int, item.product_quantity)
        .input("selected_color", sql.NVarChar, item.selected_color)
        .input("selected_size", sql.NVarChar, item.selected_size)
        .input("selected_storage", sql.NVarChar, item.selected_storage)
        .input("is_saved_for_later", sql.Bit, item.is_saved_for_later)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_cart_items @mode, @cart_item_id, @user_id, @product_id, @product_quantity, @selected_color, @selected_size, @selected_storage, @is_saved_for_later, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("cart_items data updated successfully");
  } catch (err) {
    console.error("Error in cart_itemsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cart_itemsLoopDelete = async (req, res) => {
  const cart_itemsData = req.body.cart_itemsData;
  if (!cart_itemsData || !cart_itemsData.length) {
    return res.status(400).json("Invalid or empty cart_itemsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of cart_itemsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("cart_item_id", sql.Int, item.cart_item_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_cart_items @mode, @cart_item_id, @user_id, @product_id, 0, '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("cart_items data deleted successfully");
  } catch (err) {
    console.error("Error in cart_itemsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const compare_itemsInsert = async (req, res) => {
  const { compare_id, user_id, product_id, sort_order, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("compare_id", sql.Int, compare_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_compare_items @mode, @compare_id, @user_id, @product_id, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "compare items inserted successfully" });
  } catch (err) {
    console.error("Error during compare items insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const compare_itemsUpdate = async (req, res) => {
  const { compare_id, user_id, product_id, sort_order, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("compare_id", sql.Int, compare_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_compare_items @mode, @compare_id, @user_id, @product_id, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "compare items updated successfully" });
  } catch (err) {
    console.error("Error during compare items update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const compare_itemsDelete = async (req, res) => {
  const { compare_id, user_id, product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("compare_id", sql.Int, compare_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_compare_items @mode, @compare_id, @user_id, @product_id, 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "compare items deleted successfully" });
  } catch (err) {
    console.error("Error during compare items delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const compare_itemsLoopInsert = async (req, res) => {
  const compare_itemsData = req.body.compare_itemsData;
  if (!compare_itemsData || !compare_itemsData.length) {
    return res.status(400).json("Invalid or empty compare_itemsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of compare_itemsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("compare_id", sql.Int, item.compare_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_compare_items @mode, @compare_id, @user_id, @product_id, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("compare_items data inserted successfully");
  } catch (err) {
    console.error("Error in compare_itemsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const compare_itemsLoopUpdate = async (req, res) => {
  const compare_itemsData = req.body.compare_itemsData;
  if (!compare_itemsData || !compare_itemsData.length) {
    return res.status(400).json("Invalid or empty compare_itemsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of compare_itemsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("compare_id", sql.Int, item.compare_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_compare_items @mode, @compare_id, @user_id, @product_id, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("compare_items data updated successfully");
  } catch (err) {
    console.error("Error in compare_itemsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const compare_itemsLoopDelete = async (req, res) => {
  const compare_itemsData = req.body.compare_itemsData;
  if (!compare_itemsData || !compare_itemsData.length) {
    return res.status(400).json("Invalid or empty compare_itemsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of compare_itemsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("compare_id", sql.Int, item.compare_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_compare_items @mode, @compare_id, @user_id, @product_id, 0, @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("compare_items data deleted successfully");
  } catch (err) {
    console.error("Error in compare_itemsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Code ended by SakthiGanesh J on 03-12-2026

// Code added by Dinesh Gokul on 03-12-2026
const user_recent_searchesInsert = async (req, res) => {
  const { user_id, search_query, search_category, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("search_id", sql.Int, 0)
      .input("user_id", sql.NVarChar, user_id)
      .input("search_query", sql.NVarChar, search_query)
      .input("search_category", sql.NVarChar, search_category || "All")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_user_recent_searches @mode, @search_id, @user_id, @search_query, @search_category, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "user recent search inserted successfully" });
  } catch (err) {
    console.error("Error during user_recent_searches insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const user_recent_searchesUpdate = async (req, res) => {
  const { search_id, user_id, search_query, search_category, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("search_id", sql.Int, search_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("search_query", sql.NVarChar, search_query)
      .input("search_category", sql.NVarChar, search_category || "All")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_user_recent_searches @mode, @search_id, @user_id, @search_query, @search_category, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "user recent search updated successfully" });
  } catch (err) {
    console.error("Error during user_recent_searches update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const user_recent_searchesDelete = async (req, res) => {
  const { search_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("search_id", sql.Int, search_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_user_recent_searches @mode, @search_id, '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "user recent search deleted successfully" });
  } catch (err) {
    console.error("Error during user_recent_searches delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getUserRecentSearches = async (req, res) => {
  const { user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("user_id", sql.NVarChar, user_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_user_recent_searches @mode, 0, @user_id, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during getUserRecentSearches:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
// Code ended by Dinesh Gokul on 03-12-2026
// Code added by SakthiGanesh J on 03-12-2026
const subcategoriesInsert = async (req, res) => {
  const { subcategory_id, category_id, subcategory_name, subcategory_slug, Display_Order, Is_Active, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("category_id", sql.NVarChar, category_id)
      .input("subcategory_name", sql.NVarChar, subcategory_name)
      .input("subcategory_slug", sql.NVarChar, subcategory_slug)
      .input("Display_Order", sql.Int, Display_Order)
      .input("Is_Active", sql.Bit, Is_Active)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_subcategories @mode, @subcategory_id, @category_id, @subcategory_name, @subcategory_slug, @Display_Order, @Is_Active, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "subcategories inserted successfully" });
  } catch (err) {
    console.error("Error during subcategories insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const subcategoriesUpdate = async (req, res) => {
  const { subcategory_id, category_id, subcategory_name, subcategory_slug, Display_Order, Is_Active, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("category_id", sql.NVarChar, category_id)
      .input("subcategory_name", sql.NVarChar, subcategory_name)
      .input("subcategory_slug", sql.NVarChar, subcategory_slug)
      .input("Display_Order", sql.Int, Display_Order)
      .input("Is_Active", sql.Bit, Is_Active)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_subcategories @mode, @subcategory_id, @category_id, @subcategory_name, @subcategory_slug, @Display_Order, @Is_Active, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "subcategories updated successfully" });
  } catch (err) {
    console.error("Error during subcategories update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const subcategoriesDelete = async (req, res) => {
  const { subcategory_id, category_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("category_id", sql.NVarChar, category_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_subcategories @mode, @subcategory_id, @category_id, '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "subcategories deleted successfully" });
  } catch (err) {
    console.error("Error during subcategories delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const subcategoriesLoopInsert = async (req, res) => {
  const subcategoriesData = req.body.subcategoriesData;
  if (!subcategoriesData || !subcategoriesData.length) {
    return res.status(400).json("Invalid or empty subcategoriesData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of subcategoriesData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("category_id", sql.NVarChar, item.category_id)
        .input("subcategory_name", sql.NVarChar, item.subcategory_name)
        .input("subcategory_slug", sql.NVarChar, item.subcategory_slug)
        .input("Display_Order", sql.Int, item.Display_Order)
        .input("Is_Active", sql.Bit, item.Is_Active)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_subcategories @mode, @subcategory_id, @category_id, @subcategory_name, @subcategory_slug, @Display_Order, @Is_Active, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("subcategories data inserted successfully");
  } catch (err) {
    console.error("Error in subcategoriesLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const subcategoriesLoopUpdate = async (req, res) => {
  const subcategoriesData = req.body.subcategoriesData;
  if (!subcategoriesData || !subcategoriesData.length) {
    return res.status(400).json("Invalid or empty subcategoriesData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of subcategoriesData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("category_id", sql.NVarChar, item.category_id)
        .input("subcategory_name", sql.NVarChar, item.subcategory_name)
        .input("subcategory_slug", sql.NVarChar, item.subcategory_slug)
        .input("Display_Order", sql.Int, item.Display_Order)
        .input("Is_Active", sql.Bit, item.Is_Active)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_subcategories @mode, @subcategory_id, @category_id, @subcategory_name, @subcategory_slug, @Display_Order, @Is_Active, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("subcategories data updated successfully");
  } catch (err) {
    console.error("Error in subcategoriesLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const subcategoriesLoopDelete = async (req, res) => {
  const subcategoriesData = req.body.subcategoriesData;
  if (!subcategoriesData || !subcategoriesData.length) {
    return res.status(400).json("Invalid or empty subcategoriesData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of subcategoriesData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("category_id", sql.NVarChar, item.category_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_subcategories @mode, @subcategory_id, @category_id, '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("subcategories data deleted successfully");
  } catch (err) {
    console.error("Error in subcategoriesLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Code ended by SakthiGanesh J on 03-12-2026

// Code added by Dinesh Gokul on 03-12-2026
// Helper: Convert Base64 Data URL from frontend upload to Buffer for SQL VARBINARY(MAX)
function toImageBuffer(imageInput) {
  if (!imageInput || typeof imageInput !== "string") return null;
  const trimmed = imageInput.trim();
  if (!trimmed) return null;
  const base64Data = trimmed.includes(",") ? trimmed.split(",")[1] : trimmed;
  return Buffer.from(base64Data, "base64");
}

const categoryInsert = async (req, res) => {
  const {
    Item_Category_Code,
    Item_Category_Name,
    Item_Category_Description,
    Item_Category_Image,
    Is_Active,
    Display_Order,
    product_count,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const localImagePath = saveImageFile("category", Item_Category_Image);

    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("Item_Category_Code", sql.NVarChar, Item_Category_Code || "")
      .input("Item_Category_Name", sql.NVarChar, Item_Category_Name)
      .input("Item_Category_Description", sql.NVarChar, Item_Category_Description || "")
      .input("Item_Category_Image", sql.NVarChar(sql.MAX), localImagePath)
      .input("Is_Active", sql.Bit, Is_Active ?? 1)
      .input("Display_Order", sql.Int, Number(Display_Order) || 1)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("product_count", sql.Int, Number(product_count) || 0)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_Item_Category_Master @mode, '', @Item_Category_Code, @Item_Category_Name, @Item_Category_Description, @Item_Category_Image, '', '', @Is_Active, 0, 0, @Display_Order, 1, '', 'WEB', 0, '', @company_code, @location_code, @product_count, '', @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "category inserted successfully" });
  } catch (err) {
    console.error("Error during category insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const categoryUpdate = async (req, res) => {
  const {
    Item_Category_Code,
    Item_Category_Name,
    Item_Category_Description,
    Item_Category_Image,
    old_image_url,
    Is_Active,
    Display_Order,
    product_count,
    Keyfield,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const cleanCode = String(Item_Category_Code || "").trim();
    const cleanCompany = String(company_code || "").trim();
    const resolvedKeyfield = String(Keyfield || "").trim() || `${cleanCode}${cleanCompany}`;

    const newImagePath = syncUpdatedImage("category", Item_Category_Image, old_image_url);

    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "U")
      .input("Item_Category_Code", sql.NVarChar, cleanCode)
      .input("Item_Category_Name", sql.NVarChar, Item_Category_Name)
      .input("Item_Category_Description", sql.NVarChar, Item_Category_Description || "")
      .input("Item_Category_Image", sql.NVarChar(sql.MAX), newImagePath)
      .input("Is_Active", sql.Bit, Is_Active ?? 1)
      .input("Display_Order", sql.Int, Number(Display_Order) || 1)
      .input("Keyfield", sql.NVarChar, resolvedKeyfield)
      .input("company_code", sql.NVarChar, cleanCompany)
      .input("location_code", sql.NVarChar, location_code)
      .input("product_count", sql.Int, Number(product_count) || 0)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(
        `EXEC sp_Item_Category_Master @mode, '', @Item_Category_Code, @Item_Category_Name, @Item_Category_Description, @Item_Category_Image, '', '', @Is_Active, 0, 0, @Display_Order, 1, '', 'WEB', 0, @Keyfield, @company_code, @location_code, @product_count, '', '', '', @modified_by, ''`
      );

    res.status(200).json({
      success: true,
      message: "category updated successfully",
      image_url: newImagePath,
    });
  } catch (err) {
    console.error("Error during category update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const categoryDelete = async (req, res) => {
  const {
    Item_Category_Code,
    Item_Category_Image,
    image_url,
    Keyfield,
    company_code,
    location_code,
  } = req.body;

  try {
    const cleanCode = String(Item_Category_Code || "").trim();
    const cleanCompany = String(company_code || "").trim();
    const resolvedKeyfield = String(Keyfield || "").trim() || `${cleanCode}_${cleanCompany}`;

    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "D")
      .input("Keyfield", sql.NVarChar, resolvedKeyfield)
      .input("company_code", sql.NVarChar, cleanCompany)
      .input("location_code", sql.NVarChar, location_code)
      .query(
        `EXEC sp_Item_Category_Master @mode, '', '', '', '', NULL, '', '', 0, 0, 0, 0, 0, '', '', 0, @Keyfield, @company_code, @location_code, 0, '', '', '', '', ''`
      );

    deleteImageFile("category", Item_Category_Image || image_url || "");

    res.status(200).json({
      success: true,
      message: "category deleted successfully",
    });
  } catch (err) {
    console.error("Error during category delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const categoryGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC sp_Item_Category_Master @mode, '', '', '', '', NULL, '', '', 0, 0, 0, 0, 0, '', '', 0, '', @company_code, @location_code, 0, '', '', '', '', ''`);

    const rows = (result.recordset || []).filter((r) => {
      const matchCompany = !company_code || String(r.company_code || "").trim() === String(company_code).trim();
      const matchLocation = !location_code || String(r.location_code || "").trim() === String(location_code).trim();
      return matchCompany && matchLocation;
    });

    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error("Error during categoryGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
// Code ended by Dinesh Gokul on 03-12-2026

//Code Added By Pavun on 03-12-2026
const userRegister = async (req, res) => {
  const { company_code, location_code, user_name, first_name, user_password, user_status, super_admin,
    email_id, role_id, created_by, phone_number } = req.body;

  let user_img = null;

  if (req.file) {
    user_img = req.file.buffer;
  }

  try {
    pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "I")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("user_name", sql.NVarChar, user_name)
      .input("first_name", sql.NVarChar, first_name)
      .input("user_password", sql.NVarChar, user_password)
      .input("user_status", sql.NVarChar, user_status)
      .input("email_id", sql.NVarChar, email_id)
      .input("role_id", sql.NVarChar, role_id)
      .input("user_img", sql.VarBinary, user_img)
      .input("super_admin", sql.NVarChar, super_admin)
      .input("phone_number", sql.NVarChar, phone_number)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_user_info_hdr @mode,@company_code,@location_code,'',@user_name,@first_name,'',@user_password,@user_status,'','',
        @email_id,'','',@role_id,@user_img,@super_admin,@phone_number,@created_by,'','','','','','','','',''`);

    return res.status(200).json({
      success: true,
      message: "Data inserted successfully",
      data: result.recordsets?.[0]?.[0] || null
    });
  } catch (err) {
    console.error("Error in item_add_infoLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getCountry = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'country','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const searchBrands = async (req, res) => {
  const { brand_name, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("brand_name", sql.NVarChar, brand_name)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_brands @mode,0,@brand_name,'','',0,0,'',@company_code,@location_code,'','','',''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during brands insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code Ended By Pavun on 03-12-2026

//Code ended By Dinesh Gokul on 04-12-2026
const categorySearch = async (req, res) => {
  const { Item_Category_Name, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "SC")
      .input("Item_Category_Name", sql.NVarChar, Item_Category_Name)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_Item_Category_Master @mode, '', '', @Item_Category_Name, '', NULL, '', '', 0, 0, 0, 0, 0, '', '', 0, '', @company_code, @location_code, 0, '', '', '', '', ''`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during categorySearch:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getCategoriesCodeName = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "IC")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_Item_Category_Master @mode,'','','','','','','',0,0,0,0,'','','','','',@company_code,@location_code,0,'','','','',''`);

    if (result.recordset.length > 0) {
      return res.status(200).json(result.recordset);
    }
    return res.status(404).json({ message: "Data not found" });
  } catch (err) {
    console.error("getCategoriesMaster Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getStatus = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'status','','','', '' , 0,'','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getuom = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'UOM','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getourbrand = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'our_brand','','','', '' , 0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getItemGroupCode = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Item Group','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );
    res.json(result.recordset);
  } catch (err) {
    console.error("Error during update:", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};
//Code ended By Dinesh Gokul on 04-12-2026
//Code added By SakthiGanesh J on 04-12-2026
const userCustomerCreateLink = async (req, res) => {
  const { company_code, location_code, user_code, customer_name, customer_addr_1, customer_addr_2,
    customer_area, customer_state, customer_country, office_type, created_by, } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("user_code", sql.NVarChar, user_code)
      .input("customer_name", sql.NVarChar, customer_name)
      .input("customer_addr_1", sql.NVarChar, customer_addr_1)
      .input("customer_addr_2", sql.NVarChar, customer_addr_2)
      .input("customer_area", sql.NVarChar, customer_area)
      .input("customer_state", sql.NVarChar, customer_state)
      .input("customer_country", sql.NVarChar, customer_country)
      .input("office_type", sql.NVarChar, office_type)
      .input("created_by", sql.NVarChar, created_by)
      .query(` EXEC dbo.sp_user_customer_create_link @company_code, @location_code, 
      @user_code, @customer_name, @customer_addr_1, @customer_addr_2, @customer_area, 
      @customer_state, @customer_country, @office_type,@created_by `);

    const responseData = result.recordset?.[0] || {};

    res.status(200).json({
      success: true,
      message: responseData.message || "Customer linked successfully",
      data: responseData,
    });
  } catch (err) {
    console.error("Error during user customer create/link:", err);
    res.status(500).json({
      success: false,
      message: err.message || "Internal Server Error",
    });
  }
};

const getUserCustomerDetails = async (req, res) => {
  const { company_code, user_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "UC")
      .input("company_code", sql.NVarChar, company_code)
      .input("tempstr1", sql.NVarChar, user_code)
      .input("tempstr2", sql.NVarChar, location_code)
      .query(` EXEC dbo.sp_customer_info_hdr @mode, @company_code, '', '', '',
      NULL, '', '', '', '', @tempstr1, @tempstr2, NULL, NULL, NULL, NULL, NULL, NULL `);

    const records = result.recordset || [];

    res.status(200).json({
      success: true,
      hasCustomer: records.length > 0,
      count: records.length,
      data: records,
    });
  } catch (err) {
    console.error("Error fetching user customer details:", err);
    res.status(500).json({
      success: false,
      message: err.message || "Internal Server Error",
    });
  }
};
//Code ended By SakthiGanesh J on 04-12-2026

//Code Added By pavun on 04-12-2026
const searchSubcategories = async (req, res) => {
  const { category_id, subcategory_name, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("category_id", sql.NVarChar, category_id)
      .input("subcategory_name", sql.NVarChar, subcategory_name)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_subcategories @mode, 0, @category_id, @subcategory_name, '', 0, 0, @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during subcategories insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const searchProductGallery = async (req, res) => {
  const { product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_gallery @mode, 0, @product_id, NULL, 0, @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during product gallery delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const searchProductSpecifications = async (req, res) => {
  const { product_id, spec_key, company_code, location_code, } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("product_id", sql.NVarChar, product_id)
      .input("spec_key", sql.NVarChar, spec_key)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_specifications @mode, 0, @product_id, @spec_key, '', '', @company_code, @location_code, '', NULL, '', NULL`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error("Error during product specifications search:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getItemCode = async (req, res) => {
  const { company_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.VarChar(10), "OI")
      .input("company_code", sql.VarChar(18), company_code)
      .query(`EXEC sp_item_brand_info @mode, @company_code,
      '', '', '', '',  0, '', '', '',  0,  0,  0,  0, '', '', '', '', '', '', '', '', '', '', '', '', '', 0, 0, '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL `);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};


const searchProductHighlights = async (req, res) => {
  const { product_id, highlight_text, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("product_id", sql.NVarChar, product_id || "")
      .input("highlight_text", sql.NVarChar, highlight_text || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC sp_product_highlights @mode, 0, @product_id, '', @highlight_text, 0, @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during searchProductHighlights:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const searchProductVariants = async (req, res) => {
  const { product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_variants @mode, 0, @product_id, '', '', '', 0, @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during product variants insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getMeasurementType = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Measurement Type','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};
//Code Ended By pavun on 04-12-2026

//Code added By Dinesh Gokul on 04-12-2026
const getSubCategoriesCodeName = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SCC")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_subcategories @mode, 0, '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      return res.status(200).json(result.recordset);
    }
    return res.status(404).json({ message: "Data not found" });
  } catch (err) {
    console.error("getCategoriesMaster Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

//Code added By Dinesh Gokul on 04-12-2026
const getBrandName = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "BN")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_brands @mode, '', '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      return res.status(200).json(result.recordset);
    }
    return res.status(404).json({ message: "Data not found" });
  } catch (err) {
    console.error("getCategoriesMaster Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const gettaxitemsales = async (req, res) => {
  const { company_code } = req.body;
  let pool;
  try {
    pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "TS")
      .input("company_code", sql.VarChar, company_code)
      .query(`EXEC [sp_tax_name_hdr] @mode,@company_code,'', '', 0, '', '','', '', '','', '','',
    null, null, null, null, null, null, null, null;`);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getotherpurtax = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC [sp_tax_name_hdr] 'OPT',@company_code,'','',0,'','','','','','','','',null,null,null,null,null,null,null,null"
      );
    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getothersalestax = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC [sp_tax_name_hdr] 'OST',@company_code,'','',0,'','','','','','','','',null,null,null,null,null,null,null,null"
      );
    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const gettaxitempur = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC [sp_tax_name_hdr] 'TP',@company_code,'tax_type','',0,'','','','','','','','',null,null,null,null,null,null,null,null"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const productInsert = async (req, res) => {
  const { company_code, location_code, Item_code, Item_name, Item_wigh, Item_BaseUOM, Item_SecondaryUOM, Item_short_name, 
    Item_Last_salesRate_ExTax, Item_Last_salesRate_IncludingTax, Item_std_purch_price, Item_std_sales_price, 
    Item_purch_tax_type, Item_sales_tax_type, hsn, Item_Register_Brand, Item_Our_Brand, status, item_images, 
    Item_other_purch_taxtype, Item_other_sales_taxtype, MRP_Price, discount_Percentage, item_group_code, 
    brand_id, subcategory_id, in_stock, stock_count, is_best_seller, is_new_arrival, is_limited_offer, 
    free_delivery, delivery_estimate, product_description, tag_name, item_category, created_by,
  } = req.body;

  try {
    const localImagePath = saveImageFile("product", item_images);

    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("Item_code", sql.NVarChar, Item_code)
      .input("Item_name", sql.NVarChar, Item_name)
      .input("Item_wigh", sql.Decimal(10, 2), Item_wigh || 0)
      .input("Item_BaseUOM", sql.NVarChar, Item_BaseUOM || "")
      .input("Item_SecondaryUOM", sql.NVarChar, Item_SecondaryUOM || "")
      .input("Item_short_name", sql.NVarChar, Item_short_name || "")
      .input("Item_Last_salesRate_ExTax", sql.Decimal(12, 2), Item_Last_salesRate_ExTax|| 0)
      .input("Item_Last_salesRate_IncludingTax", sql.Decimal(12, 2), Item_Last_salesRate_IncludingTax || 0)
      .input("Item_std_purch_price", sql.Decimal(12, 2), Item_std_purch_price || 0)
      .input("Item_std_sales_price", sql.Decimal(12, 2), Item_std_sales_price || 0)
      .input("Item_purch_tax_type", sql.NVarChar, Item_purch_tax_type || "")
      .input("Item_sales_tax_type", sql.NVarChar, Item_sales_tax_type || "")
      .input("hsn", sql.NVarChar, hsn || "")
      .input("Item_Register_Brand", sql.NVarChar, Item_Register_Brand || "")
      .input("Item_Our_Brand", sql.NVarChar, Item_Our_Brand || "")
      .input("status", sql.NVarChar, status || "Active")
      .input("item_images", sql.NVarChar(sql.MAX), localImagePath)
      .input("Item_other_purch_taxtype", sql.NVarChar, Item_other_purch_taxtype || "")
      .input("Item_other_sales_taxtype", sql.NVarChar, Item_other_sales_taxtype || "")
      .input("MRP_Price", sql.Decimal(10, 2), MRP_Price || 0)
      .input("discount_Percentage", sql.Decimal(5, 2), discount_Percentage || 0)
      .input("item_group_code", sql.NVarChar, item_group_code || "")
      .input("brand_id", sql.Int, brand_id || 0)
      .input("subcategory_id", sql.Int, subcategory_id || 0)
      .input("in_stock", sql.Bit, in_stock ? 1 : 0)
      .input("stock_count", sql.Int, stock_count || 0)
      .input("is_best_seller", sql.Bit, is_best_seller ? 1 : 0)
      .input("is_new_arrival", sql.Bit, is_new_arrival ? 1 : 0)
      .input("is_limited_offer", sql.Bit, is_limited_offer ? 1 : 0)
      .input("free_delivery", sql.Bit, free_delivery ? 1 : 0)
      .input("delivery_estimate", sql.NVarChar, delivery_estimate || "")
      .input("product_description", sql.NVarChar, product_description || "")
      .input("tag_name", sql.NVarChar, tag_name || "")
      .input("item_category", sql.NVarChar, item_category)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC [dbo].[sp_item_brand_info]  @mode, @company_code, @location_code, @Item_code, '', @Item_name,
      @Item_wigh, @Item_BaseUOM, @Item_SecondaryUOM, @Item_short_name, @Item_Last_salesRate_ExTax, @Item_Last_salesRate_IncludingTax,
      @Item_std_purch_price, @Item_std_sales_price, '', @Item_purch_tax_type, @Item_sales_tax_type, '', '', @hsn, @Item_Register_Brand,
      @Item_Our_Brand, @status, @item_images, '', @Item_other_purch_taxtype, @Item_other_sales_taxtype, @MRP_Price, @discount_Percentage, '', 
      '', @item_group_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer,
      @free_delivery, @delivery_estimate, @product_description, @tag_name, @item_category, @created_by, '', '', '', '', '', NULL, NULL, NULL, NULL`);

    res.status(200).json({ success: true, message: "product inserted successfully" });
  } catch (err) {
    console.error("Error during product insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const productUpdate = async (req, res) => {
  const {
    company_code,
    location_code,
    Item_code,
    Item_name,
    Item_wigh,
    Item_BaseUOM,
    Item_SecondaryUOM,
    Item_short_name,
    Item_Last_salesRate_ExTax,
    Item_Last_salesRate_IncludingTax,
    Item_std_purch_price,
    Item_std_sales_price,
    Item_purch_tax_type,
    Item_sales_tax_type,
    hsn,
    Item_Register_Brand,
    Item_Our_Brand,
    status,
    item_images,
    old_image_url,
    Item_other_purch_taxtype,
    Item_other_sales_taxtype,
    MRP_Price,
    discount_Percentage,
    item_group_code,
    brand_id,
    subcategory_id,
    in_stock,
    stock_count,
    is_best_seller,
    is_new_arrival,
    is_limited_offer,
    free_delivery,
    delivery_estimate,
    product_description,
    tag_name,
    modified_by,
    item_category
  } = req.body;

  try {
    const newImagePath = syncUpdatedImage("product", item_images, old_image_url);

    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "U")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("Item_code", sql.NVarChar, Item_code)
      .input("Item_name", sql.NVarChar, Item_name)
      .input("Item_wigh", sql.Decimal(10, 2), Item_wigh || 0)
      .input("Item_BaseUOM", sql.NVarChar, Item_BaseUOM || "")
      .input("Item_SecondaryUOM", sql.NVarChar, Item_SecondaryUOM || "")
      .input("Item_short_name", sql.NVarChar, Item_short_name || "")
      .input("Item_Last_salesRate_ExTax", sql.Decimal(12, 2), Item_Last_salesRate_ExTax || 0)
      .input("Item_Last_salesRate_IncludingTax", sql.Decimal(12, 2), Item_Last_salesRate_IncludingTax || 0)
      .input("Item_std_purch_price", sql.Decimal(12, 2), Item_std_purch_price || 0)
      .input("Item_std_sales_price", sql.Decimal(12, 2), Item_std_sales_price || 0)
      .input("Item_purch_tax_type", sql.NVarChar, Item_purch_tax_type || "")
      .input("Item_sales_tax_type", sql.NVarChar, Item_sales_tax_type || "")
      .input("hsn", sql.NVarChar, hsn || "")
      .input("Item_Register_Brand", sql.NVarChar, Item_Register_Brand || "")
      .input("Item_Our_Brand", sql.NVarChar, Item_Our_Brand || "")
      .input("status", sql.NVarChar, status || "Active")
      .input("item_images", sql.NVarChar(sql.MAX), newImagePath)
      .input("Item_other_purch_taxtype", sql.NVarChar, Item_other_purch_taxtype || "")
      .input("Item_other_sales_taxtype", sql.NVarChar, Item_other_sales_taxtype || "")
      .input("MRP_Price", sql.Decimal(10, 2), MRP_Price || 0)
      .input("discount_Percentage", sql.Decimal(5, 2), discount_Percentage || 0)
      .input("item_group_code", sql.NVarChar, item_group_code || "")
      .input("brand_id", sql.Int, brand_id || 0)
      .input("subcategory_id", sql.Int, subcategory_id || 0)
      .input("in_stock", sql.Bit, in_stock ? 1 : 0)
      .input("stock_count", sql.Int, stock_count || 0)
      .input("is_best_seller", sql.Bit, is_best_seller ? 1 : 0)
      .input("is_new_arrival", sql.Bit, is_new_arrival ? 1 : 0)
      .input("is_limited_offer", sql.Bit, is_limited_offer ? 1 : 0)
      .input("free_delivery", sql.Bit, free_delivery ? 1 : 0)
      .input("delivery_estimate", sql.NVarChar, delivery_estimate || "")
      .input("product_description", sql.NVarChar, product_description || "")
      .input("tag_name", sql.NVarChar, tag_name || "")
      .input("item_category", sql.NVarChar, item_category)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(
        `EXEC [dbo].[sp_item_brand_info] @mode, @company_code, @location_code, @Item_code, '', @Item_name,
        @Item_wigh, @Item_BaseUOM, @Item_SecondaryUOM, @Item_short_name, @Item_Last_salesRate_ExTax, @Item_Last_salesRate_IncludingTax,
        @Item_std_purch_price, @Item_std_sales_price, '', @Item_purch_tax_type, @Item_sales_tax_type, '', '', @hsn, @Item_Register_Brand,
        @Item_Our_Brand, @status, @item_images, '', @Item_other_purch_taxtype, @Item_other_sales_taxtype, @MRP_Price, @discount_Percentage, '',
        '', @item_group_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer,
        @free_delivery, @delivery_estimate, @product_description, @tag_name, @item_category, '', @modified_by, '', '', '', '', NULL, NULL, NULL, NULL`
      );

    res.status(200).json({
      success: true,
      message: "product updated successfully",
      item_images: newImagePath,
    });
  } catch (err) {
    console.error("Error during product update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const productDelete = async (req, res) => {
  const { Item_code, company_code, location_code, item_images, image_url } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "D")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("Item_code", sql.NVarChar, Item_code)
      .query(
        `EXEC [dbo].[sp_item_brand_info] @mode, @company_code, @location_code, @Item_code, '', '', 0, '', '',
        '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', NULL, '', '', '', 0, 0, '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '',
        '', '', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL`
      );

    deleteImageFile("product", item_images || image_url || "");

    res.status(200).json({ success: true, message: "product deleted successfully" });
  } catch (err) {
    console.error("Error during product delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 04-12-2026

//Code added By SakthiGanesh J on 05-12-2026
const orders_hdrInsert = async (req, res) => {
  const { order_id, order_number, user_id, order_date, subtotal_amount, product_discount, coupon_code, coupon_discount, 
    shipping_fee, tax_amount, total_amount, delivery_address_id, recipient_name, recipient_phone, delivery_speed, payment_method, 
    payment_status, order_status, estimated_delivery, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("order_id", sql.NVarChar, order_id)
      .input("order_number", sql.NVarChar, order_number)
      .input("user_id", sql.NVarChar, user_id)
      .input("order_date", sql.DateTime, order_date)
      .input("subtotal_amount", sql.Decimal(18, 2), subtotal_amount)
      .input("product_discount", sql.Decimal(18, 2), product_discount)
      .input("coupon_code", sql.NVarChar, coupon_code)
      .input("coupon_discount", sql.Decimal(18, 2), coupon_discount)
      .input("shipping_fee", sql.Decimal(18, 2), shipping_fee)
      .input("tax_amount", sql.Decimal(18, 2), tax_amount)
      .input("total_amount", sql.Decimal(18, 2), total_amount)
      .input("delivery_address_id", sql.NVarChar, delivery_address_id)
      .input("recipient_name", sql.NVarChar, recipient_name)
      .input("recipient_phone", sql.NVarChar, recipient_phone)
      .input("delivery_speed", sql.NVarChar, delivery_speed)
      .input("payment_method", sql.NVarChar, payment_method)
      .input("payment_status", sql.NVarChar, payment_status)
      .input("order_status", sql.NVarChar, order_status)
      .input("estimated_delivery", sql.NVarChar, estimated_delivery)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_orders_hdr @mode, @order_id, @order_number, @user_id, @order_date, @subtotal_amount, @product_discount, @coupon_code, @coupon_discount, 
        @shipping_fee, @tax_amount, @total_amount, @delivery_address_id, @recipient_name, @recipient_phone, @delivery_speed, @payment_method, @payment_status, 
        @order_status, @estimated_delivery, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "orders hdr inserted successfully" });
  } catch (err) {
    console.error("Error during orders hdr insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const orders_hdrUpdate = async (req, res) => {
  const { order_id, order_number, user_id, order_date, subtotal_amount, product_discount, coupon_code, 
    coupon_discount, shipping_fee, tax_amount, total_amount, delivery_address_id, recipient_name, recipient_phone, 
    delivery_speed, payment_method, payment_status, order_status, estimated_delivery, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("order_id", sql.NVarChar, order_id)
      .input("order_number", sql.NVarChar, order_number)
      .input("user_id", sql.NVarChar, user_id)
      .input("order_date", sql.DateTime, order_date)
      .input("subtotal_amount", sql.Decimal(18, 2), subtotal_amount)
      .input("product_discount", sql.Decimal(18, 2), product_discount)
      .input("coupon_code", sql.NVarChar, coupon_code)
      .input("coupon_discount", sql.Decimal(18, 2), coupon_discount)
      .input("shipping_fee", sql.Decimal(18, 2), shipping_fee)
      .input("tax_amount", sql.Decimal(18, 2), tax_amount)
      .input("total_amount", sql.Decimal(18, 2), total_amount)
      .input("delivery_address_id", sql.NVarChar, delivery_address_id)
      .input("recipient_name", sql.NVarChar, recipient_name)
      .input("recipient_phone", sql.NVarChar, recipient_phone)
      .input("delivery_speed", sql.NVarChar, delivery_speed)
      .input("payment_method", sql.NVarChar, payment_method)
      .input("payment_status", sql.NVarChar, payment_status)
      .input("order_status", sql.NVarChar, order_status)
      .input("estimated_delivery", sql.NVarChar, estimated_delivery)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_orders_hdr @mode, @order_id, @order_number, @user_id, @order_date, @subtotal_amount, @product_discount, @coupon_code, 
        @coupon_discount, @shipping_fee, @tax_amount, @total_amount, @delivery_address_id, @recipient_name, @recipient_phone, @delivery_speed, 
        @payment_method, @payment_status, @order_status, @estimated_delivery, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "orders hdr updated successfully" });
  } catch (err) {
    console.error("Error during orders hdr update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const orders_hdrDelete = async (req, res) => {
  const { order_id, user_id, coupon_code, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("order_id", sql.NVarChar, order_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("coupon_code", sql.NVarChar, coupon_code)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_orders_hdr @mode, @order_id, '', @user_id, '', 0, 0, @coupon_code, 0, 0, 0, 0, 
        '', '', '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "orders hdr deleted successfully" });
  } catch (err) {
    console.error("Error during orders hdr delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const orders_hdrLoopInsert = async (req, res) => {
  const orders_hdrData = req.body.orders_hdrData;
  if (!orders_hdrData || !orders_hdrData.length) {
    return res.status(400).json("Invalid or empty orders_hdrData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of orders_hdrData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("order_id", sql.NVarChar, item.order_id)
        .input("order_number", sql.NVarChar, item.order_number)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("order_date", sql.DateTime, item.order_date)
        .input("subtotal_amount", sql.Decimal(18, 2), item.subtotal_amount)
        .input("product_discount", sql.Decimal(18, 2), item.product_discount)
        .input("coupon_code", sql.NVarChar, item.coupon_code)
        .input("coupon_discount", sql.Decimal(18, 2), item.coupon_discount)
        .input("shipping_fee", sql.Decimal(18, 2), item.shipping_fee)
        .input("tax_amount", sql.Decimal(18, 2), item.tax_amount)
        .input("total_amount", sql.Decimal(18, 2), item.total_amount)
        .input("delivery_address_id", sql.NVarChar, item.delivery_address_id)
        .input("recipient_name", sql.NVarChar, item.recipient_name)
        .input("recipient_phone", sql.NVarChar, item.recipient_phone)
        .input("delivery_speed", sql.NVarChar, item.delivery_speed)
        .input("payment_method", sql.NVarChar, item.payment_method)
        .input("payment_status", sql.NVarChar, item.payment_status)
        .input("order_status", sql.NVarChar, item.order_status)
        .input("estimated_delivery", sql.NVarChar, item.estimated_delivery)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_orders_hdr @mode, @order_id, @order_number, @user_id, @order_date, @subtotal_amount, @product_discount, @coupon_code, @coupon_discount, 
          @shipping_fee, @tax_amount, @total_amount, @delivery_address_id, @recipient_name, @recipient_phone, @delivery_speed, @payment_method, @payment_status, 
          @order_status, @estimated_delivery, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("orders_hdr data inserted successfully");
  } catch (err) {
    console.error("Error in orders_hdrLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const orders_hdrLoopUpdate = async (req, res) => {
  const orders_hdrData = req.body.orders_hdrData;
  if (!orders_hdrData || !orders_hdrData.length) {
    return res.status(400).json("Invalid or empty orders_hdrData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of orders_hdrData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("order_id", sql.NVarChar, item.order_id)
        .input("order_number", sql.NVarChar, item.order_number)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("order_date", sql.DateTime, item.order_date)
        .input("subtotal_amount", sql.Decimal(18, 2), item.subtotal_amount)
        .input("product_discount", sql.Decimal(18, 2), item.product_discount)
        .input("coupon_code", sql.NVarChar, item.coupon_code)
        .input("coupon_discount", sql.Decimal(18, 2), item.coupon_discount)
        .input("shipping_fee", sql.Decimal(18, 2), item.shipping_fee)
        .input("tax_amount", sql.Decimal(18, 2), item.tax_amount)
        .input("total_amount", sql.Decimal(18, 2), item.total_amount)
        .input("delivery_address_id", sql.NVarChar, item.delivery_address_id)
        .input("recipient_name", sql.NVarChar, item.recipient_name)
        .input("recipient_phone", sql.NVarChar, item.recipient_phone)
        .input("delivery_speed", sql.NVarChar, item.delivery_speed)
        .input("payment_method", sql.NVarChar, item.payment_method)
        .input("payment_status", sql.NVarChar, item.payment_status)
        .input("order_status", sql.NVarChar, item.order_status)
        .input("estimated_delivery", sql.NVarChar, item.estimated_delivery)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_orders_hdr @mode, @order_id, @order_number, @user_id, @order_date, @subtotal_amount, @product_discount, @coupon_code, @coupon_discount, 
          @shipping_fee, @tax_amount, @total_amount, @delivery_address_id, @recipient_name, @recipient_phone, @delivery_speed, @payment_method, @payment_status, 
          @order_status, @estimated_delivery, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("orders_hdr data updated successfully");
  } catch (err) {
    console.error("Error in orders_hdrLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const orders_hdrLoopDelete = async (req, res) => {
  const orders_hdrData = req.body.orders_hdrData;
  if (!orders_hdrData || !orders_hdrData.length) {
    return res.status(400).json("Invalid or empty orders_hdrData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of orders_hdrData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("order_id", sql.NVarChar, item.order_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("coupon_code", sql.NVarChar, item.coupon_code)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_orders_hdr @mode, @order_id, '', @user_id, '', 0, 0, @coupon_code, 0, 0, 0, 0, 
          '', '', '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("orders_hdr data deleted successfully");
  } catch (err) {
    console.error("Error in orders_hdrLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_detailsInsert = async (req, res) => {
  const { order_id, product_id, product_title, brand_name, product_uom, product_quantity, unit_original_price, unit_selling_price, line_total_amount, selected_color, selected_size, selected_storage, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("order_id", sql.NVarChar, order_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_title", sql.NVarChar, product_title)
      .input("brand_name", sql.NVarChar, brand_name)
      .input("product_uom", sql.NVarChar, product_uom)
      .input("product_quantity", sql.Int, product_quantity)
      .input("unit_original_price", sql.Decimal(18, 2), unit_original_price)
      .input("unit_selling_price", sql.Decimal(18, 2), unit_selling_price)
      .input("line_total_amount", sql.Decimal(18, 2), line_total_amount)
      .input("selected_color", sql.NVarChar, selected_color)
      .input("selected_size", sql.NVarChar, selected_size)
      .input("selected_storage", sql.NVarChar, selected_storage)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_order_details @mode, @order_id, @product_id, @product_title, @brand_name, @product_uom, @product_quantity, @unit_original_price, @unit_selling_price, @line_total_amount, @selected_color, @selected_size, @selected_storage, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "order details inserted successfully" });
  } catch (err) {
    console.error("Error during order details insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_detailsUpdate = async (req, res) => {
  const { order_id, product_id, product_title, brand_name, product_uom, product_quantity, unit_original_price, unit_selling_price, line_total_amount, selected_color, selected_size, selected_storage, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("order_id", sql.NVarChar, order_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_title", sql.NVarChar, product_title)
      .input("brand_name", sql.NVarChar, brand_name)
      .input("product_uom", sql.NVarChar, product_uom)
      .input("product_quantity", sql.Int, product_quantity)
      .input("unit_original_price", sql.Decimal(18, 2), unit_original_price)
      .input("unit_selling_price", sql.Decimal(18, 2), unit_selling_price)
      .input("line_total_amount", sql.Decimal(18, 2), line_total_amount)
      .input("selected_color", sql.NVarChar, selected_color)
      .input("selected_size", sql.NVarChar, selected_size)
      .input("selected_storage", sql.NVarChar, selected_storage)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_order_details @mode, @order_id, @product_id, @product_title, @brand_name, @product_uom, @product_quantity, @unit_original_price, @unit_selling_price, @line_total_amount, @selected_color, @selected_size, @selected_storage, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "order details updated successfully" });
  } catch (err) {
    console.error("Error during order details update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_detailsDelete = async (req, res) => {
  const { order_id, product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("order_id", sql.NVarChar, order_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_order_details @mode, @order_id, @product_id, '', '', '', 0, 0, 0, 0, '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "order details deleted successfully" });
  } catch (err) {
    console.error("Error during order details delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_detailsLoopInsert = async (req, res) => {
  const order_detailsData = req.body.order_detailsData;
  if (!order_detailsData || !order_detailsData.length) {
    return res.status(400).json("Invalid or empty order_detailsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of order_detailsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("order_id", sql.NVarChar, item.order_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_title", sql.NVarChar, item.product_title)
        .input("brand_name", sql.NVarChar, item.brand_name)
        .input("product_uom", sql.NVarChar, item.product_uom)
        .input("product_quantity", sql.Int, item.product_quantity)
        .input("unit_original_price", sql.Decimal(18, 2), item.unit_original_price)
        .input("unit_selling_price", sql.Decimal(18, 2), item.unit_selling_price)
        .input("line_total_amount", sql.Decimal(18, 2), item.line_total_amount)
        .input("selected_color", sql.NVarChar, item.selected_color)
        .input("selected_size", sql.NVarChar, item.selected_size)
        .input("selected_storage", sql.NVarChar, item.selected_storage)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_order_details @mode, @order_id, @product_id, @product_title, @brand_name, @product_uom, @product_quantity, @unit_original_price, @unit_selling_price, @line_total_amount, @selected_color, @selected_size, @selected_storage, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("order_details data inserted successfully");
  } catch (err) {
    console.error("Error in order_detailsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_detailsLoopUpdate = async (req, res) => {
  const order_detailsData = req.body.order_detailsData;
  if (!order_detailsData || !order_detailsData.length) {
    return res.status(400).json("Invalid or empty order_detailsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of order_detailsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("order_id", sql.NVarChar, item.order_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_title", sql.NVarChar, item.product_title)
        .input("brand_name", sql.NVarChar, item.brand_name)
        .input("product_uom", sql.NVarChar, item.product_uom)
        .input("product_quantity", sql.Int, item.product_quantity)
        .input("unit_original_price", sql.Decimal(18, 2), item.unit_original_price)
        .input("unit_selling_price", sql.Decimal(18, 2), item.unit_selling_price)
        .input("line_total_amount", sql.Decimal(18, 2), item.line_total_amount)
        .input("selected_color", sql.NVarChar, item.selected_color)
        .input("selected_size", sql.NVarChar, item.selected_size)
        .input("selected_storage", sql.NVarChar, item.selected_storage)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_order_details @mode, @order_id, @product_id, @product_title, @brand_name, @product_uom, @product_quantity, @unit_original_price, @unit_selling_price, @line_total_amount, @selected_color, @selected_size, @selected_storage, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("order_details data updated successfully");
  } catch (err) {
    console.error("Error in order_detailsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_detailsLoopDelete = async (req, res) => {
  const order_detailsData = req.body.order_detailsData;
  if (!order_detailsData || !order_detailsData.length) {
    return res.status(400).json("Invalid or empty order_detailsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of order_detailsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("order_id", sql.NVarChar, item.order_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_order_details @mode, @order_id, @product_id, '', '', '', 0, 0, 0, 0, '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("order_details data deleted successfully");
  } catch (err) {
    console.error("Error in order_detailsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_tracking_stepsInsert = async (req, res) => {
  const { tracking_step_id, order_id, tracking_status, tracking_date_display, is_completed, tracking_description, tracking_sequence, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("tracking_step_id", sql.Int, tracking_step_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("tracking_status", sql.NVarChar, tracking_status)
      .input("tracking_date_display", sql.NVarChar, tracking_date_display)
      .input("is_completed", sql.Bit, is_completed)
      .input("tracking_description", sql.NVarChar, tracking_description)
      .input("tracking_sequence", sql.Int, tracking_sequence)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_order_tracking_steps @mode, @tracking_step_id, @order_id, @tracking_status, @tracking_date_display, @is_completed, @tracking_description, @tracking_sequence, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "order tracking steps inserted successfully" });
  } catch (err) {
    console.error("Error during order tracking steps insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_tracking_stepsUpdate = async (req, res) => {
  const { tracking_step_id, order_id, tracking_status, tracking_date_display, is_completed, tracking_description, tracking_sequence, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("tracking_step_id", sql.Int, tracking_step_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("tracking_status", sql.NVarChar, tracking_status)
      .input("tracking_date_display", sql.NVarChar, tracking_date_display)
      .input("is_completed", sql.Bit, is_completed)
      .input("tracking_description", sql.NVarChar, tracking_description)
      .input("tracking_sequence", sql.Int, tracking_sequence)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_order_tracking_steps @mode, @tracking_step_id, @order_id, @tracking_status, @tracking_date_display, @is_completed, @tracking_description, @tracking_sequence, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "order tracking steps updated successfully" });
  } catch (err) {
    console.error("Error during order tracking steps update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_tracking_stepsDelete = async (req, res) => {
  const { tracking_step_id, order_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("tracking_step_id", sql.Int, tracking_step_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_order_tracking_steps @mode, @tracking_step_id, @order_id, '', '', '', '', 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "order tracking steps deleted successfully" });
  } catch (err) {
    console.error("Error during order tracking steps delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_tracking_stepsLoopInsert = async (req, res) => {
  const order_tracking_stepsData = req.body.order_tracking_stepsData;
  if (!order_tracking_stepsData || !order_tracking_stepsData.length) {
    return res.status(400).json("Invalid or empty order_tracking_stepsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of order_tracking_stepsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("tracking_step_id", sql.Int, item.tracking_step_id)
        .input("order_id", sql.NVarChar, item.order_id)
        .input("tracking_status", sql.NVarChar, item.tracking_status)
        .input("tracking_date_display", sql.NVarChar, item.tracking_date_display)
        .input("is_completed", sql.Bit, item.is_completed)
        .input("tracking_description", sql.NVarChar, item.tracking_description)
        .input("tracking_sequence", sql.Int, item.tracking_sequence)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_order_tracking_steps @mode, @tracking_step_id, @order_id, @tracking_status, @tracking_date_display, @is_completed, @tracking_description, @tracking_sequence, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("order_tracking_steps data inserted successfully");
  } catch (err) {
    console.error("Error in order_tracking_stepsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_tracking_stepsLoopUpdate = async (req, res) => {
  const order_tracking_stepsData = req.body.order_tracking_stepsData;
  if (!order_tracking_stepsData || !order_tracking_stepsData.length) {
    return res.status(400).json("Invalid or empty order_tracking_stepsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of order_tracking_stepsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("tracking_step_id", sql.Int, item.tracking_step_id)
        .input("order_id", sql.NVarChar, item.order_id)
        .input("tracking_status", sql.NVarChar, item.tracking_status)
        .input("tracking_date_display", sql.NVarChar, item.tracking_date_display)
        .input("is_completed", sql.Bit, item.is_completed)
        .input("tracking_description", sql.NVarChar, item.tracking_description)
        .input("tracking_sequence", sql.Int, item.tracking_sequence)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_order_tracking_steps @mode, @tracking_step_id, @order_id, @tracking_status, @tracking_date_display, @is_completed, @tracking_description, @tracking_sequence, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("order_tracking_steps data updated successfully");
  } catch (err) {
    console.error("Error in order_tracking_stepsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const order_tracking_stepsLoopDelete = async (req, res) => {
  const order_tracking_stepsData = req.body.order_tracking_stepsData;
  if (!order_tracking_stepsData || !order_tracking_stepsData.length) {
    return res.status(400).json("Invalid or empty order_tracking_stepsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of order_tracking_stepsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("tracking_step_id", sql.Int, item.tracking_step_id)
        .input("order_id", sql.NVarChar, item.order_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_order_tracking_steps @mode, @tracking_step_id, @order_id, '', '', '', '', 0, @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("order_tracking_steps data deleted successfully");
  } catch (err) {
    console.error("Error in order_tracking_stepsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersInsert = async (req, res) => {
  const { carrier_id, carrier_name, service_type, avg_delivery_days, active_shipments, on_time_rate, carrier_status, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("carrier_id", sql.NVarChar, carrier_id)
      .input("carrier_name", sql.NVarChar, carrier_name)
      .input("service_type", sql.NVarChar, service_type)
      .input("avg_delivery_days", sql.Decimal(5, 2), avg_delivery_days)
      .input("active_shipments", sql.Int, active_shipments)
      .input("on_time_rate", sql.NVarChar, on_time_rate)
      .input("carrier_status", sql.NVarChar, carrier_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_delivery_carriers @mode, @carrier_id, @carrier_name, @service_type, @avg_delivery_days, @active_shipments, @on_time_rate, @carrier_status, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "delivery carriers inserted successfully" });
  } catch (err) {
    console.error("Error during delivery carriers insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersUpdate = async (req, res) => {
  const { carrier_id, carrier_name, service_type, avg_delivery_days, active_shipments, on_time_rate, carrier_status, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("carrier_id", sql.NVarChar, carrier_id)
      .input("carrier_name", sql.NVarChar, carrier_name)
      .input("service_type", sql.NVarChar, service_type)
      .input("avg_delivery_days", sql.Decimal(5, 2), avg_delivery_days)
      .input("active_shipments", sql.Int, active_shipments)
      .input("on_time_rate", sql.NVarChar, on_time_rate)
      .input("carrier_status", sql.NVarChar, carrier_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_delivery_carriers @mode, @carrier_id, @carrier_name, @service_type, @avg_delivery_days, @active_shipments, @on_time_rate, @carrier_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "delivery carriers updated successfully" });
  } catch (err) {
    console.error("Error during delivery carriers update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersDelete = async (req, res) => {
  const { carrier_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("carrier_id", sql.NVarChar, carrier_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_delivery_carriers @mode, @carrier_id, '', '', 0, 0, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "delivery carriers deleted successfully" });
  } catch (err) {
    console.error("Error during delivery carriers delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersLoopInsert = async (req, res) => {
  const delivery_carriersData = req.body.delivery_carriersData;
  if (!delivery_carriersData || !delivery_carriersData.length) {
    return res.status(400).json("Invalid or empty delivery_carriersData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of delivery_carriersData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("carrier_id", sql.NVarChar, item.carrier_id)
        .input("carrier_name", sql.NVarChar, item.carrier_name)
        .input("service_type", sql.NVarChar, item.service_type)
        .input("avg_delivery_days", sql.Decimal(5, 2), item.avg_delivery_days)
        .input("active_shipments", sql.Int, item.active_shipments)
        .input("on_time_rate", sql.NVarChar, item.on_time_rate)
        .input("carrier_status", sql.NVarChar, item.carrier_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_delivery_carriers @mode, @carrier_id, @carrier_name, @service_type, @avg_delivery_days, @active_shipments, @on_time_rate, @carrier_status, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("delivery_carriers data inserted successfully");
  } catch (err) {
    console.error("Error in delivery_carriersLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersLoopUpdate = async (req, res) => {
  const delivery_carriersData = req.body.delivery_carriersData;
  if (!delivery_carriersData || !delivery_carriersData.length) {
    return res.status(400).json("Invalid or empty delivery_carriersData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of delivery_carriersData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("carrier_id", sql.NVarChar, item.carrier_id)
        .input("carrier_name", sql.NVarChar, item.carrier_name)
        .input("service_type", sql.NVarChar, item.service_type)
        .input("avg_delivery_days", sql.Decimal(5, 2), item.avg_delivery_days)
        .input("active_shipments", sql.Int, item.active_shipments)
        .input("on_time_rate", sql.NVarChar, item.on_time_rate)
        .input("carrier_status", sql.NVarChar, item.carrier_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_delivery_carriers @mode, @carrier_id, @carrier_name, @service_type, @avg_delivery_days, @active_shipments, @on_time_rate, @carrier_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("delivery_carriers data updated successfully");
  } catch (err) {
    console.error("Error in delivery_carriersLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersLoopDelete = async (req, res) => {
  const delivery_carriersData = req.body.delivery_carriersData;
  if (!delivery_carriersData || !delivery_carriersData.length) {
    return res.status(400).json("Invalid or empty delivery_carriersData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of delivery_carriersData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("carrier_id", sql.NVarChar, item.carrier_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_delivery_carriers @mode, @carrier_id, '', '', 0, 0, '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("delivery_carriers data deleted successfully");
  } catch (err) {
    console.error("Error in delivery_carriersLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesInsert = async (req, res) => {
  const { pincode_id, pincode, city_name, state_name, express_air_available, white_glove_available, cod_available, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("pincode_id", sql.Int, pincode_id)
      .input("pincode", sql.NVarChar, pincode)
      .input("city_name", sql.NVarChar, city_name)
      .input("state_name", sql.NVarChar, state_name)
      .input("express_air_available", sql.Bit, express_air_available)
      .input("white_glove_available", sql.Bit, white_glove_available)
      .input("cod_available", sql.Bit, cod_available)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_serviceable_pincodes @mode, @pincode_id, @pincode, @city_name, @state_name, @express_air_available, @white_glove_available, @cod_available, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "serviceable pincodes inserted successfully" });
  } catch (err) {
    console.error("Error during serviceable pincodes insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesUpdate = async (req, res) => {
  const { pincode_id, pincode, city_name, state_name, express_air_available, white_glove_available, cod_available, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("pincode_id", sql.Int, pincode_id)
      .input("pincode", sql.NVarChar, pincode)
      .input("city_name", sql.NVarChar, city_name)
      .input("state_name", sql.NVarChar, state_name)
      .input("express_air_available", sql.Bit, express_air_available)
      .input("white_glove_available", sql.Bit, white_glove_available)
      .input("cod_available", sql.Bit, cod_available)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_serviceable_pincodes @mode, @pincode_id, @pincode, @city_name, @state_name, @express_air_available, @white_glove_available, @cod_available, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "serviceable pincodes updated successfully" });
  } catch (err) {
    console.error("Error during serviceable pincodes update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesDelete = async (req, res) => {
  const { pincode_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("pincode_id", sql.Int, pincode_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_serviceable_pincodes @mode, @pincode_id, '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "serviceable pincodes deleted successfully" });
  } catch (err) {
    console.error("Error during serviceable pincodes delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesLoopInsert = async (req, res) => {
  const serviceable_pincodesData = req.body.serviceable_pincodesData;
  if (!serviceable_pincodesData || !serviceable_pincodesData.length) {
    return res.status(400).json("Invalid or empty serviceable_pincodesData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of serviceable_pincodesData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("pincode_id", sql.Int, item.pincode_id)
        .input("pincode", sql.NVarChar, item.pincode)
        .input("city_name", sql.NVarChar, item.city_name)
        .input("state_name", sql.NVarChar, item.state_name)
        .input("express_air_available", sql.Bit, item.express_air_available)
        .input("white_glove_available", sql.Bit, item.white_glove_available)
        .input("cod_available", sql.Bit, item.cod_available)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_serviceable_pincodes @mode, @pincode_id, @pincode, @city_name, @state_name, @express_air_available, @white_glove_available, @cod_available, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("serviceable_pincodes data inserted successfully");
  } catch (err) {
    console.error("Error in serviceable_pincodesLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesLoopUpdate = async (req, res) => {
  const serviceable_pincodesData = req.body.serviceable_pincodesData;
  if (!serviceable_pincodesData || !serviceable_pincodesData.length) {
    return res.status(400).json("Invalid or empty serviceable_pincodesData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of serviceable_pincodesData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("pincode_id", sql.Int, item.pincode_id)
        .input("pincode", sql.NVarChar, item.pincode)
        .input("city_name", sql.NVarChar, item.city_name)
        .input("state_name", sql.NVarChar, item.state_name)
        .input("express_air_available", sql.Bit, item.express_air_available)
        .input("white_glove_available", sql.Bit, item.white_glove_available)
        .input("cod_available", sql.Bit, item.cod_available)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_serviceable_pincodes @mode, @pincode_id, @pincode, @city_name, @state_name, @express_air_available, @white_glove_available, @cod_available, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("serviceable_pincodes data updated successfully");
  } catch (err) {
    console.error("Error in serviceable_pincodesLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesLoopDelete = async (req, res) => {
  const serviceable_pincodesData = req.body.serviceable_pincodesData;
  if (!serviceable_pincodesData || !serviceable_pincodesData.length) {
    return res.status(400).json("Invalid or empty serviceable_pincodesData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of serviceable_pincodesData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("pincode_id", sql.Int, item.pincode_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_serviceable_pincodes @mode, @pincode_id, '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("serviceable_pincodes data deleted successfully");
  } catch (err) {
    console.error("Error in serviceable_pincodesLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const hero_bannersInsert = async (req, res) => {
  const {  badge_text, banner_title, banner_subtitle, cta_text, category_link, image_url, banner_theme,
    accent_color, display_order, is_active, company_code, location_code, created_by } = req.body;

  try {
    const localLocationPath = saveImageFile("banner", image_url);

    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("badge_text", sql.NVarChar, badge_text)
      .input("banner_title", sql.NVarChar, banner_title)
      .input("banner_subtitle", sql.NVarChar, banner_subtitle)
      .input("cta_text", sql.NVarChar, cta_text)
      .input("category_link", sql.NVarChar, category_link)
      .input("image_url", sql.NVarChar(sql.MAX), localLocationPath)
      .input("banner_theme", sql.NVarChar, banner_theme)
      .input("accent_color", sql.NVarChar, accent_color)
      .input("display_order", sql.Int, display_order)
      .input("is_active", sql.Bit, is_active)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_hero_banners @mode, '', @badge_text, @banner_title, @banner_subtitle, @cta_text, @category_link, @image_url, @banner_theme, @accent_color, @display_order, @is_active, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "hero banners inserted successfully" });
  } catch (err) {
    console.error("Error during hero banners insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const hero_bannersUpdate = async (req, res) => {
  const { banner_id, badge_text, banner_title, banner_subtitle, cta_text, category_link,image_url, banner_theme, accent_color,
    old_image_url, display_order, is_active, company_code, location_code, modified_by } = req.body;

  try {

    const localLocationPath = old_image_url
      ? syncUpdatedImage("banner", image_url, old_image_url)
      : saveImageFile("banner", image_url);

    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("banner_id", sql.NVarChar, banner_id)
      .input("badge_text", sql.NVarChar, badge_text)
      .input("banner_title", sql.NVarChar, banner_title)
      .input("banner_subtitle", sql.NVarChar, banner_subtitle)
      .input("cta_text", sql.NVarChar, cta_text)
      .input("category_link", sql.NVarChar, category_link)
      .input("image_url", sql.NVarChar(sql.MAX), localLocationPath)
      .input("banner_theme", sql.NVarChar, banner_theme)
      .input("accent_color", sql.NVarChar, accent_color)
      .input("display_order", sql.Int, display_order)
      .input("is_active", sql.Bit, is_active)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_hero_banners @mode, @banner_id, @badge_text, @banner_title, @banner_subtitle, @cta_text, @category_link, @image_url, @banner_theme, @accent_color, @display_order, @is_active, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "hero banners updated successfully" });
  } catch (err) {
    console.error("Error during hero banners update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const hero_bannersDelete = async (req, res) => {
  const { banner_id, image_url, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    let imageSourceToDelete = image_url || "";

    if (!imageSourceToDelete && banner_id) {
      const tableCheck = await pool
        .request()
        .input("banner_id", sql.NVarChar, banner_id)
        .input("company_code", sql.NVarChar, company_code)
        .input("location_code", sql.NVarChar, location_code)
        .query(`
          SELECT TOP 1 image_url
          FROM hero_banners
          WHERE banner_id = @banner_id
            AND (@company_code IS NULL OR @company_code = '' OR company_code = @company_code)
            AND (@location_code IS NULL OR @location_code = '' OR location_code = @location_code)
        `)
        .catch(() => ({ recordset: [] }));

      imageSourceToDelete = tableCheck.recordset?.[0]?.image_url || "";
    }

    await pool
      .request()
      .input("mode", sql.NVarChar, "D")
      .input("banner_id", sql.NVarChar, banner_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(
        `EXEC sp_hero_banners @mode, @banner_id, '', '', '', '', '', NULL, '', '', 0, '', @company_code, @location_code, '', NULL, '', NULL`
      );

    deleteImageFile("banner", imageSourceToDelete, banner_id);

    res.status(200).json({ success: true, message: "hero banners deleted successfully" });
  } catch (err) {
    console.error("Error during hero banners delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getHeroBanners = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "S")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_hero_banners @mode, '', '', '', '', '', '', NULL, '', '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error("Error during hero banners search:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const hero_bannersLoopInsert = async (req, res) => {
  const hero_bannersData = req.body.hero_bannersData;
  if (!hero_bannersData || !hero_bannersData.length) {
    return res.status(400).json("Invalid or empty hero_bannersData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of hero_bannersData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("banner_id", sql.NVarChar, item.banner_id)
        .input("badge_text", sql.NVarChar, item.badge_text)
        .input("banner_title", sql.NVarChar, item.banner_title)
        .input("banner_subtitle", sql.NVarChar, item.banner_subtitle)
        .input("cta_text", sql.NVarChar, item.cta_text)
        .input("category_link", sql.NVarChar, item.category_link)
        .input("image_url", sql.VarBinary, item.image_url)
        .input("banner_theme", sql.NVarChar, item.banner_theme)
        .input("accent_color", sql.NVarChar, item.accent_color)
        .input("display_order", sql.Int, item.display_order)
        .input("is_active", sql.Bit, item.is_active)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_hero_banners @mode, @banner_id, @badge_text, @banner_title, @banner_subtitle, @cta_text, @category_link, @image_url, @banner_theme, @accent_color, @display_order, @is_active, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("hero_banners data inserted successfully");
  } catch (err) {
    console.error("Error in hero_bannersLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const hero_bannersLoopUpdate = async (req, res) => {
  const hero_bannersData = req.body.hero_bannersData;
  if (!hero_bannersData || !hero_bannersData.length) {
    return res.status(400).json("Invalid or empty hero_bannersData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of hero_bannersData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("banner_id", sql.NVarChar, item.banner_id)
        .input("badge_text", sql.NVarChar, item.badge_text)
        .input("banner_title", sql.NVarChar, item.banner_title)
        .input("banner_subtitle", sql.NVarChar, item.banner_subtitle)
        .input("cta_text", sql.NVarChar, item.cta_text)
        .input("category_link", sql.NVarChar, item.category_link)
        .input("image_url", sql.VarBinary, item.image_url)
        .input("banner_theme", sql.NVarChar, item.banner_theme)
        .input("accent_color", sql.NVarChar, item.accent_color)
        .input("display_order", sql.Int, item.display_order)
        .input("is_active", sql.Bit, item.is_active)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_hero_banners @mode, @banner_id, @badge_text, @banner_title, @banner_subtitle, @cta_text, @category_link, @image_url, @banner_theme, @accent_color, @display_order, @is_active, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("hero_banners data updated successfully");
  } catch (err) {
    console.error("Error in hero_bannersLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const hero_bannersLoopDelete = async (req, res) => {
  const hero_bannersData = req.body.hero_bannersData;
  if (!hero_bannersData || !hero_bannersData.length) {
    return res.status(400).json("Invalid or empty hero_bannersData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of hero_bannersData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("banner_id", sql.NVarChar, item.banner_id)
        .input("category_link", sql.NVarChar, item.category_link)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_hero_banners @mode, @banner_id, '', '', '', '', @category_link, '', '', '', 0, '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("hero_banners data deleted successfully");
  } catch (err) {
    console.error("Error in hero_bannersLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsGet = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "S")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(
        `EXEC sp_store_settings_test @mode, 0, '', '', '', 0, 0, 0, 0, 0, '', @company_code, @location_code, '', '', '', '', '', '', NULL, '', NULL`
      );

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error("Error during store settings search:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsInsert = async (req, res) => {
  const {
    store_name,
    support_email,
    support_phone,
    gst_rate,
    free_shipping_threshold,
    enable_cod,
    enable_guest_checkout,
    maintenance_mode,
    payment_qr_url,
    old_payment_qr_url,
    company_code,
    location_code,
    company_name,
    location_name,
    User_Company_code,
    User_Location_code,
    DefaultWarehouse,
    created_by,
    created_date,
  } = req.body;

  try {
    const localImagePath = syncUpdatedImage(
      "store_settings",
      payment_qr_url,
      old_payment_qr_url
    );

    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "I")
      .input("store_name", sql.NVarChar, store_name)
      .input("support_email", sql.NVarChar, support_email)
      .input("support_phone", sql.NVarChar, support_phone)
      .input("gst_rate", sql.Decimal(5, 2), gst_rate)
      .input("free_shipping_threshold", sql.Decimal(18, 2), free_shipping_threshold)
      .input("enable_cod", sql.Bit, enable_cod)
      .input("enable_guest_checkout", sql.Bit, enable_guest_checkout)
      .input("maintenance_mode", sql.Bit, maintenance_mode)
      .input("payment_qr_url", sql.NVarChar(sql.MAX), localImagePath)
      .input("DefaultWarehouse", sql.NVarChar, DefaultWarehouse)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("company_name", sql.NVarChar, company_name || company_code || "")
      .input("location_name", sql.NVarChar, location_name || location_code || "")
      .input("User_Company_code", sql.NVarChar, User_Company_code || "")
      .input("User_Location_code", sql.NVarChar, User_Location_code || "")
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(
        `EXEC sp_store_settings_test @mode, 0, @store_name, @support_email, @support_phone, @gst_rate, @free_shipping_threshold, @enable_cod, @enable_guest_checkout, @maintenance_mode, @payment_qr_url, @company_code, @location_code, @company_name, @location_name, @User_Company_code, @User_Location_code, @DefaultWarehouse, @created_by, @created_date, '', NULL`
      );

    res.status(200).json({ success: true, message: "store settings inserted successfully" });
  } catch (err) {
    console.error("Error during store settings insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsUpdate = async (req, res) => {
  const {
    setting_id,
    store_name,
    support_email,
    support_phone,
    gst_rate,
    free_shipping_threshold,
    enable_cod,
    enable_guest_checkout,
    maintenance_mode,
    payment_qr_url,
    company_code,
    location_code,
    company_name,
    location_name,
    User_Company_code,
    User_Location_code,
    DefaultWarehouse,
    modified_by,
    modified_date,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "U")
      .input("setting_id", sql.Int, setting_id)
      .input("store_name", sql.NVarChar, store_name)
      .input("support_email", sql.NVarChar, support_email)
      .input("support_phone", sql.NVarChar, support_phone)
      .input("gst_rate", sql.Decimal(5, 2), gst_rate)
      .input("free_shipping_threshold", sql.Decimal(18, 2), free_shipping_threshold)
      .input("enable_cod", sql.Bit, enable_cod)
      .input("enable_guest_checkout", sql.Bit, enable_guest_checkout)
      .input("maintenance_mode", sql.Bit, maintenance_mode)
      .input("payment_qr_url", sql.NVarChar, payment_qr_url)
      .input("DefaultWarehouse", sql.NVarChar, DefaultWarehouse)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("company_name", sql.NVarChar, company_name || company_code || "")
      .input("location_name", sql.NVarChar, location_name || location_code || "")
      .input("User_Company_code", sql.NVarChar, User_Company_code || "")
      .input("User_Location_code", sql.NVarChar, User_Location_code || "")
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(
        `EXEC sp_store_settings_test @mode, @setting_id, @store_name, @support_email, @support_phone, @gst_rate, @free_shipping_threshold, @enable_cod, @enable_guest_checkout, @maintenance_mode, @payment_qr_url, @company_code, @location_code, @company_name, @location_name, @User_Company_code, @User_Location_code, @DefaultWarehouse, '', NULL, @modified_by, @modified_date`
      );

    res.status(200).json({ success: true, message: "store settings updated successfully" });
  } catch (err) {
    console.error("Error during store settings update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsDelete = async (req, res) => {
  const { setting_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "D")
      .input("setting_id", sql.Int, setting_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(
        `EXEC sp_store_settings_test @mode, @setting_id, '', '', '', 0, 0, 0, 0, 0, '', @company_code, @location_code, '', '', '', '', '', '', NULL, '', NULL`
      );

    res.status(200).json({ success: true, message: "store settings deleted successfully" });
  } catch (err) {
    console.error("Error during store settings delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsLoopInsert = async (req, res) => {
  const store_settingsData = req.body.store_settingsData;
  if (!store_settingsData || !store_settingsData.length) {
    return res.status(400).json("Invalid or empty store_settingsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of store_settingsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("setting_id", sql.Int, item.setting_id)
        .input("store_name", sql.NVarChar, item.store_name)
        .input("support_email", sql.NVarChar, item.support_email)
        .input("support_phone", sql.NVarChar, item.support_phone)
        .input("gst_rate", sql.Decimal(5, 2), item.gst_rate)
        .input("free_shipping_threshold", sql.Decimal(18, 2), item.free_shipping_threshold)
        .input("enable_cod", sql.Bit, item.enable_cod)
        .input("enable_guest_checkout", sql.Bit, item.enable_guest_checkout)
        .input("maintenance_mode", sql.Bit, item.maintenance_mode)
        .input("payment_qr_url", sql.NVarChar, item.payment_qr_url)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("DefaultWarehouse", sql.NVarChar, item.DefaultWarehouse)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_store_settings_test @mode, @setting_id, @store_name, @support_email, @support_phone, @gst_rate, @free_shipping_threshold, @enable_cod, @enable_guest_checkout, @maintenance_mode, @payment_qr_url, @company_code, @location_code, @DefaultWarehouse, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("store_settings data inserted successfully");
  } catch (err) {
    console.error("Error in store_settingsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsLoopUpdate = async (req, res) => {
  const store_settingsData = req.body.store_settingsData;
  if (!store_settingsData || !store_settingsData.length) {
    return res.status(400).json("Invalid or empty store_settingsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of store_settingsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("setting_id", sql.Int, item.setting_id)
        .input("store_name", sql.NVarChar, item.store_name)
        .input("support_email", sql.NVarChar, item.support_email)
        .input("support_phone", sql.NVarChar, item.support_phone)
        .input("gst_rate", sql.Decimal(5, 2), item.gst_rate)
        .input("free_shipping_threshold", sql.Decimal(18, 2), item.free_shipping_threshold)
        .input("enable_cod", sql.Bit, item.enable_cod)
        .input("enable_guest_checkout", sql.Bit, item.enable_guest_checkout)
        .input("maintenance_mode", sql.Bit, item.maintenance_mode)
        .input("payment_qr_url", sql.NVarChar, item.payment_qr_url)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("DefaultWarehouse", sql.NVarChar, item.DefaultWarehouse)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_store_settings_test @mode, @setting_id, @store_name, @support_email, @support_phone, @gst_rate, @free_shipping_threshold, @enable_cod, @enable_guest_checkout, @maintenance_mode, @payment_qr_url, @company_code, @location_code, @DefaultWarehouse, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("store_settings data updated successfully");
  } catch (err) {
    console.error("Error in store_settingsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const store_settingsLoopDelete = async (req, res) => {
  const store_settingsData = req.body.store_settingsData;
  if (!store_settingsData || !store_settingsData.length) {
    return res.status(400).json("Invalid or empty store_settingsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of store_settingsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("setting_id", sql.Int, item.setting_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_store_settings_test @mode, @setting_id, '', '', '', 0, 0, '', '', '', '', @company_code, @location_code, '', '', '', '', ''`);
    }
    res.status(200).json("store_settings data deleted successfully");
  } catch (err) {
    console.error("Error in store_settingsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

//Code ended By SakthiGanesh J on 05-12-2026

const productSearch = async (req, res) => {
  const { Item_name, item_category, stock_level, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "ASC")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("Item_name", sql.NVarChar, Item_name || "")
      .input("item_category", sql.NVarChar, item_category || "")
      .input("stock_level", sql.NVarChar, stock_level || "")
      .query(`EXEC sp_item_brand_info @mode, @company_code, @location_code, '', '', @Item_name, 0, '', '', '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', NULL, '', '', '', 0, 0, '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', @item_category, '', '', @stock_level, '', '', '', NULL, NULL, NULL, NULL`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during productSearch:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

//Code Added By Pavun on 05-12-2026
const searchProductColors = async (req, res) => {
  const { product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_colors @mode, 0, @product_id, '', '', '', @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during product gallery delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const productWishlistInsert = async (req, res) => {
  const { product_id, user_id, Type, added_price, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("added_price", sql.Decimal(18,2), added_price)
      .input("Type", sql.NVarChar, Type)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_wishlist_items @mode, 0, @user_id, @product_id, @added_price, @Type, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "wishlist item inserted successfully" });
  } catch (err) {
    console.error("Error during wishlist item insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const productWishlistDelete = async (req, res) => {
  const { wishlist_id, user_id, Type, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("wishlist_id", sql.Int, wishlist_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("Type", sql.NVarChar, Type)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_wishlist_items @mode, @wishlist_id, @user_id, '', 0, @Type, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "wishlist item deleted successfully" });
  } catch (err) {
    console.error("Error during wishlist item delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getProductWishlist = async (req, res) => {
  const { user_id, Type, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "S")
      .input("user_id", sql.NVarChar, user_id)
      .input("Type", sql.NVarChar, Type)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_wishlist_items @mode, 0, @user_id, '', 0, @Type, @company_code, @location_code, '', '', '', ''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during wishlist item delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code Ended By Pavun on 05-12-2026

//Code added By Ramya  on 05-12-2026

const notification_masterInsert = async (req, res) => {
  const { notification_master_id, notification_code, notification_title, notification_message, notification_type, target_route_link, status, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("notification_master_id", sql.NVarChar, notification_master_id)
      .input("notification_code", sql.NVarChar, notification_code)
      .input("notification_title", sql.NVarChar, notification_title)
      .input("notification_message", sql.NVarChar, notification_message)
      .input("notification_type", sql.NVarChar, notification_type)
      .input("target_route_link", sql.NVarChar, target_route_link)
      .input("status", sql.NVarChar, status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_notification_master @mode, @notification_master_id, @notification_code, @notification_title, @notification_message, @notification_type, @target_route_link, @status, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "notification master inserted successfully" });
  } catch (err) {
    console.error("Error during notification master insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_masterUpdate = async (req, res) => {
  const { notification_master_id, notification_code, notification_title, notification_message, notification_type, target_route_link, status, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("notification_master_id", sql.NVarChar, notification_master_id)
      .input("notification_code", sql.NVarChar, notification_code)
      .input("notification_title", sql.NVarChar, notification_title)
      .input("notification_message", sql.NVarChar, notification_message)
      .input("notification_type", sql.NVarChar, notification_type)
      .input("target_route_link", sql.NVarChar, target_route_link)
      .input("status", sql.NVarChar, status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_notification_master @mode, @notification_master_id, @notification_code, @notification_title, @notification_message, @notification_type, @target_route_link, @status, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "notification master updated successfully" });
  } catch (err) {
    console.error("Error during notification master update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_masterDelete = async (req, res) => {
  const { notification_master_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("notification_master_id", sql.NVarChar, notification_master_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_notification_master @mode, @notification_master_id, '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "notification master deleted successfully" });
  } catch (err) {
    console.error("Error during notification master delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_transactionInsert = async (req, res) => {
  const { notification_transaction_id, notification_master_id, user_id, notification_title, notification_message, notification_type, target_route_link, reference_type, reference_id, is_read, read_date, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("notification_transaction_id", sql.NVarChar, notification_transaction_id)
      .input("notification_master_id", sql.NVarChar, notification_master_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("notification_title", sql.NVarChar, notification_title)
      .input("notification_message", sql.NVarChar, notification_message)
      .input("notification_type", sql.NVarChar, notification_type)
      .input("target_route_link", sql.NVarChar, target_route_link)
      .input("reference_type", sql.NVarChar, reference_type)
      .input("reference_id", sql.NVarChar, reference_id)
      .input("is_read", sql.Bit, is_read)
      .input("read_date", sql.DateTime, read_date)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_notification_transaction @mode, @notification_transaction_id, @notification_master_id, @user_id, @notification_title, @notification_message, @notification_type, @target_route_link, @reference_type, @reference_id, @is_read, @read_date, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "notification transaction inserted successfully" });
  } catch (err) {
    console.error("Error during notification transaction insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_transactionUpdate = async (req, res) => {
  const { notification_transaction_id, notification_master_id, user_id, notification_title, notification_message, notification_type, target_route_link, reference_type, reference_id, is_read, read_date, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("notification_transaction_id", sql.NVarChar, notification_transaction_id)
      .input("notification_master_id", sql.NVarChar, notification_master_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("notification_title", sql.NVarChar, notification_title)
      .input("notification_message", sql.NVarChar, notification_message)
      .input("notification_type", sql.NVarChar, notification_type)
      .input("target_route_link", sql.NVarChar, target_route_link)
      .input("reference_type", sql.NVarChar, reference_type)
      .input("reference_id", sql.NVarChar, reference_id)
      .input("is_read", sql.Bit, is_read)
      .input("read_date", sql.DateTime, read_date)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_notification_transaction @mode, @notification_transaction_id, @notification_master_id, @user_id, @notification_title, @notification_message, @notification_type, @target_route_link, @reference_type, @reference_id, @is_read, @read_date, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "notification transaction updated successfully" });
  } catch (err) {
    console.error("Error during notification transaction update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_transactionDelete = async (req, res) => {
  const { notification_transaction_id, notification_master_id, user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("notification_transaction_id", sql.NVarChar, notification_transaction_id)
      .input("notification_master_id", sql.NVarChar, notification_master_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_notification_transaction @mode, @notification_transaction_id, @notification_master_id, @user_id, '', '', '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "notification transaction deleted successfully" });
  } catch (err) {
    console.error("Error during notification transaction delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsInsert = async (req, res) => {
  const { campaign_id, campaign_title, campaign_type, discount_label, valid_until, is_active, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("campaign_id", sql.NVarChar, campaign_id || "")
      .input("campaign_title", sql.NVarChar, campaign_title)
      .input("campaign_type", sql.NVarChar, campaign_type)
      .input("discount_label", sql.NVarChar, discount_label)
      .input("valid_until", sql.DateTime, valid_until)
      .input("is_active", sql.Bit, is_active)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_offer_campaigns @mode, @campaign_id, @campaign_title, @campaign_type, @discount_label, @valid_until, @is_active, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "offer campaigns inserted successfully" });
  } catch (err) {
    console.error("Error during offer campaigns insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsUpdate = async (req, res) => {
  const { campaign_id, campaign_title, campaign_type, discount_label, valid_until, is_active, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("campaign_id", sql.NVarChar, campaign_id)
      .input("campaign_title", sql.NVarChar, campaign_title)
      .input("campaign_type", sql.NVarChar, campaign_type)
      .input("discount_label", sql.NVarChar, discount_label)
      .input("valid_until", sql.DateTime, valid_until)
      .input("is_active", sql.Bit, is_active)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_offer_campaigns @mode, @campaign_id, @campaign_title, @campaign_type, @discount_label, @valid_until, @is_active, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "offer campaigns updated successfully" });
  } catch (err) {
    console.error("Error during offer campaigns update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsDelete = async (req, res) => {
  const { campaign_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("campaign_id", sql.NVarChar, campaign_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_offer_campaigns @mode, @campaign_id, '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "offer campaigns deleted successfully" });
  } catch (err) {
    console.error("Error during offer campaigns delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsLoopInsert = async (req, res) => {
  const offer_campaignsData = req.body.offer_campaignsData;
  if (!offer_campaignsData || !offer_campaignsData.length) {
    return res.status(400).json("Invalid or empty offer_campaignsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of offer_campaignsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("campaign_id", sql.NVarChar, item.campaign_id)
        .input("campaign_title", sql.NVarChar, item.campaign_title)
        .input("campaign_type", sql.NVarChar, item.campaign_type)
        .input("discount_label", sql.NVarChar, item.discount_label)
        .input("valid_until", sql.DateTime, item.valid_until)
        .input("is_active", sql.Bit, item.is_active)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_offer_campaigns @mode, @campaign_id, @campaign_title, @campaign_type, @discount_label, @valid_until, @is_active, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("offer_campaigns data inserted successfully");
  } catch (err) {
    console.error("Error in offer_campaignsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsLoopUpdate = async (req, res) => {
  const offer_campaignsData = req.body.offer_campaignsData;
  if (!offer_campaignsData || !offer_campaignsData.length) {
    return res.status(400).json("Invalid or empty offer_campaignsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of offer_campaignsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("campaign_id", sql.NVarChar, item.campaign_id)
        .input("campaign_title", sql.NVarChar, item.campaign_title)
        .input("campaign_type", sql.NVarChar, item.campaign_type)
        .input("discount_label", sql.NVarChar, item.discount_label)
        .input("valid_until", sql.DateTime, item.valid_until)
        .input("is_active", sql.Bit, item.is_active)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_offer_campaigns @mode, @campaign_id, @campaign_title, @campaign_type, @discount_label, @valid_until, @is_active, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("offer_campaigns data updated successfully");
  } catch (err) {
    console.error("Error in offer_campaignsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsLoopDelete = async (req, res) => {
  const offer_campaignsData = req.body.offer_campaignsData;
  if (!offer_campaignsData || !offer_campaignsData.length) {
    return res.status(400).json("Invalid or empty offer_campaignsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of offer_campaignsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("campaign_id", sql.NVarChar, item.campaign_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_offer_campaigns @mode, @campaign_id, '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("offer_campaigns data deleted successfully");
  } catch (err) {
    console.error("Error in offer_campaignsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsInsert = async (req, res) => {
  const { coupon_code, coupon_title, discount_percent, flat_discount, max_discount, min_spend, expiry_date, coupon_description, terms_and_conditions, category_id, is_active, 
    show_suggestion, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("coupon_code", sql.NVarChar, coupon_code)
      .input("coupon_title", sql.NVarChar, coupon_title)
      .input("discount_percent", sql.Int, discount_percent)
      .input("flat_discount", sql.Decimal(18, 2), flat_discount)
      .input("max_discount", sql.Decimal(18, 2), max_discount)
      .input("min_spend", sql.Decimal(18, 2), min_spend)
      .input("expiry_date", sql.Date, expiry_date)
      .input("coupon_description", sql.NVarChar, coupon_description)
      .input("terms_and_conditions", sql.NVarChar, terms_and_conditions)
      .input("category_id", sql.NVarChar, category_id)
      .input("is_active", sql.Bit, is_active)
      .input("show_suggestion", sql.Bit, show_suggestion)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_coupons @mode, @coupon_code, @coupon_title, @discount_percent, @flat_discount, @max_discount, @min_spend, @expiry_date, @coupon_description, @terms_and_conditions, @category_id, @is_active, 
        @show_suggestion, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "coupons inserted successfully" });
  } catch (err) {
    console.error("Error during coupons insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsUpdate = async (req, res) => {
  const { coupon_code, coupon_title, discount_percent, flat_discount, max_discount, min_spend, expiry_date, coupon_description, terms_and_conditions, category_id, is_active, 
    show_suggestion, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("coupon_code", sql.NVarChar, coupon_code)
      .input("coupon_title", sql.NVarChar, coupon_title)
      .input("discount_percent", sql.Int, discount_percent)
      .input("flat_discount", sql.Decimal(18, 2), flat_discount)
      .input("max_discount", sql.Decimal(18, 2), max_discount)
      .input("min_spend", sql.Decimal(18, 2), min_spend)
      .input("expiry_date", sql.Date, expiry_date)
      .input("coupon_description", sql.NVarChar, coupon_description)
      .input("terms_and_conditions", sql.NVarChar, terms_and_conditions)
      .input("category_id", sql.NVarChar, category_id)
      .input("is_active", sql.Bit, is_active)
      .input("show_suggestion", sql.Bit, show_suggestion)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_coupons @mode, @coupon_code, @coupon_title, @discount_percent, @flat_discount, @max_discount, @min_spend, @expiry_date, @coupon_description, @terms_and_conditions, @category_id, 
      @is_active, @show_suggestion, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "coupons updated successfully" });
  } catch (err) {
    console.error("Error during coupons update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsDelete = async (req, res) => {
  const { coupon_code, category_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("coupon_code", sql.NVarChar, coupon_code)
      .input("category_id", sql.NVarChar, category_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_coupons @mode, @coupon_code, '', 0, 0, 0, 0, '', '', '', @category_id, '', 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "coupons deleted successfully" });
  } catch (err) {
    console.error("Error during coupons delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsLoopInsert = async (req, res) => {
  const couponsData = req.body.couponsData;
  if (!couponsData || !couponsData.length) {
    return res.status(400).json("Invalid or empty couponsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of couponsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("coupon_code", sql.NVarChar, item.coupon_code)
        .input("coupon_title", sql.NVarChar, item.coupon_title)
        .input("discount_percent", sql.Int, item.discount_percent)
        .input("flat_discount", sql.Decimal(18, 2), item.flat_discount)
        .input("max_discount", sql.Decimal(18, 2), item.max_discount)
        .input("min_spend", sql.Decimal(18, 2), item.min_spend)
        .input("expiry_date", sql.Date, item.expiry_date)
        .input("coupon_description", sql.NVarChar, item.coupon_description)
        .input("terms_and_conditions", sql.NVarChar, item.terms_and_conditions)
        .input("category_id", sql.NVarChar, item.category_id)
        .input("is_active", sql.Bit, item.is_active)
        .input("show_suggestion", sql.Bit, item.show_suggestion)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_coupons @mode, @coupon_code, @coupon_title, @discount_percent, @flat_discount, @max_discount, @min_spend, @expiry_date, @coupon_description, @terms_and_conditions, @category_id, 
        @is_active, @show_suggestion, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("coupons data inserted successfully");
  } catch (err) {
    console.error("Error in couponsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsLoopUpdate = async (req, res) => {
  const couponsData = req.body.couponsData;
  if (!couponsData || !couponsData.length) {
    return res.status(400).json("Invalid or empty couponsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of couponsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("coupon_code", sql.NVarChar, item.coupon_code)
        .input("coupon_title", sql.NVarChar, item.coupon_title)
        .input("discount_percent", sql.Int, item.discount_percent)
        .input("flat_discount", sql.Decimal(18, 2), item.flat_discount)
        .input("max_discount", sql.Decimal(18, 2), item.max_discount)
        .input("min_spend", sql.Decimal(18, 2), item.min_spend)
        .input("expiry_date", sql.Date, item.expiry_date)
        .input("coupon_description", sql.NVarChar, item.coupon_description)
        .input("terms_and_conditions", sql.NVarChar, item.terms_and_conditions)
        .input("category_id", sql.NVarChar, item.category_id)
        .input("is_active", sql.Bit, item.is_active)
        .input("show_suggestion", sql.Bit, item.show_suggestion)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_coupons @mode, @coupon_code, @coupon_title, @discount_percent, @flat_discount, @max_discount, @min_spend, @expiry_date, @coupon_description, @terms_and_conditions, @category_id, @is_active, 
        @show_suggestion, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("coupons data updated successfully");
  } catch (err) {
    console.error("Error in couponsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsLoopDelete = async (req, res) => {
  const couponsData = req.body.couponsData;
  if (!couponsData || !couponsData.length) {
    return res.status(400).json("Invalid or empty couponsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of couponsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("coupon_code", sql.NVarChar, item.coupon_code)
        .input("category_id", sql.NVarChar, item.category_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_coupons @mode, @coupon_code, '', 0, 0, 0, 0, '', '', '', @category_id, '', 0, @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("coupons data deleted successfully");
  } catch (err) {
    console.error("Error in couponsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
const payment_transactionsInsert = async (req, res) => {
  const { payment_id, transaction_ref, order_id, order_number, currency, customer_name, payment_method, transaction_amount, transaction_date, transaction_status, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("payment_id", sql.NVarChar, payment_id)
      .input("transaction_ref", sql.NVarChar, transaction_ref)
      .input("order_id", sql.NVarChar, order_id)
      .input("order_number", sql.NVarChar, order_number)
      .input("currency", sql.NVarChar, currency)
      .input("customer_name", sql.NVarChar, customer_name)
      .input("payment_method", sql.NVarChar, payment_method)
      .input("transaction_amount", sql.Decimal(18, 2), transaction_amount)
      .input("transaction_date", sql.DateTime, transaction_date)
      .input("transaction_status", sql.NVarChar, transaction_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_payment_transactions @mode, @payment_id, @transaction_ref, @order_id, @order_number, @currency, @customer_name, @payment_method, @transaction_amount, @transaction_date, @transaction_status, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "payment transactions inserted successfully" });
  } catch (err) {
    console.error("Error during payment transactions insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const payment_transactionsUpdate = async (req, res) => {
  const { payment_id, transaction_ref, order_id, order_number, currency, customer_name, payment_method, transaction_amount, transaction_date, transaction_status, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("payment_id", sql.NVarChar, payment_id)
      .input("transaction_ref", sql.NVarChar, transaction_ref)
      .input("order_id", sql.NVarChar, order_id)
      .input("order_number", sql.NVarChar, order_number)
      .input("currency", sql.NVarChar, currency)
      .input("customer_name", sql.NVarChar, customer_name)
      .input("payment_method", sql.NVarChar, payment_method)
      .input("transaction_amount", sql.Decimal(18, 2), transaction_amount)
      .input("transaction_date", sql.DateTime, transaction_date)
      .input("transaction_status", sql.NVarChar, transaction_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_payment_transactions @mode, @payment_id, @transaction_ref, @order_id, @order_number, @currency, @customer_name, @payment_method, @transaction_amount, @transaction_date, @transaction_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "payment transactions updated successfully" });
  } catch (err) {
    console.error("Error during payment transactions update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const payment_transactionsDelete = async (req, res) => {
  const { payment_id, order_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("payment_id", sql.NVarChar, payment_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_payment_transactions @mode, @payment_id, '', @order_id, '', '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "payment transactions deleted successfully" });
  } catch (err) {
    console.error("Error during payment transactions delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const return_requestsInsert = async (req, res) => {
  const { return_id, order_id, order_number, customer_name, product_id, product_title, return_reason, refund_amount, requested_date, return_status, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("return_id", sql.NVarChar, return_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("order_number", sql.NVarChar, order_number)
      .input("customer_name", sql.NVarChar, customer_name)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_title", sql.NVarChar, product_title)
      .input("return_reason", sql.NVarChar, return_reason)
      .input("refund_amount", sql.Decimal(18, 2), refund_amount)
      .input("requested_date", sql.DateTime, requested_date)
      .input("return_status", sql.NVarChar, return_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_return_requests @mode, @return_id, @order_id, @order_number, @customer_name, @product_id, @product_title, @return_reason, @refund_amount, @requested_date, @return_status, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "return requests inserted successfully" });
  } catch (err) {
    console.error("Error during return requests insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const return_requestsUpdate = async (req, res) => {
  const { return_id, order_id, order_number, customer_name, product_id, product_title, return_reason, refund_amount, requested_date, return_status, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("return_id", sql.NVarChar, return_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("order_number", sql.NVarChar, order_number)
      .input("customer_name", sql.NVarChar, customer_name)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_title", sql.NVarChar, product_title)
      .input("return_reason", sql.NVarChar, return_reason)
      .input("refund_amount", sql.Decimal(18, 2), refund_amount)
      .input("requested_date", sql.DateTime, requested_date)
      .input("return_status", sql.NVarChar, return_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_return_requests @mode, @return_id, @order_id, @order_number, @customer_name, @product_id, @product_title, @return_reason, @refund_amount, @requested_date, @return_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "return requests updated successfully" });
  } catch (err) {
    console.error("Error during return requests update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const return_requestsDelete = async (req, res) => {
  const { return_id, order_id, product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("return_id", sql.NVarChar, return_id)
      .input("order_id", sql.NVarChar, order_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_return_requests @mode, @return_id, @order_id, '', '', @product_id, '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "return requests deleted successfully" });
  } catch (err) {
    console.error("Error during return requests delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
// ---------- HEADER LOOP CRUD ----------
// Auto-generated return_requestsLoopInsert API for sp_return_requests
const return_requestsLoopInsert = async (req, res) => {
  const return_requestsData = req.body.return_requestsData;
  if (!return_requestsData || !return_requestsData.length) {
    return res.status(400).json("Invalid or empty return_requestsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of return_requestsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("return_id", sql.NVarChar, item.return_id)
        .input("order_id", sql.NVarChar, item.order_id)
        .input("order_number", sql.NVarChar, item.order_number)
        .input("customer_name", sql.NVarChar, item.customer_name)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_title", sql.NVarChar, item.product_title)
        .input("return_reason", sql.NVarChar, item.return_reason)
        .input("refund_amount", sql.Decimal(18, 2), item.refund_amount)
        .input("requested_date", sql.DateTime, item.requested_date)
        .input("return_status", sql.NVarChar, item.return_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_return_requests @mode, @return_id, @order_id, @order_number, @customer_name, @product_id, @product_title, @return_reason, @refund_amount, @requested_date, @return_status, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("return_requests data inserted successfully");
  } catch (err) {
    console.error("Error in return_requestsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated return_requestsLoopUpdate API for sp_return_requests
const return_requestsLoopUpdate = async (req, res) => {
  const return_requestsData = req.body.return_requestsData;
  if (!return_requestsData || !return_requestsData.length) {
    return res.status(400).json("Invalid or empty return_requestsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of return_requestsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("return_id", sql.NVarChar, item.return_id)
        .input("order_id", sql.NVarChar, item.order_id)
        .input("order_number", sql.NVarChar, item.order_number)
        .input("customer_name", sql.NVarChar, item.customer_name)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_title", sql.NVarChar, item.product_title)
        .input("return_reason", sql.NVarChar, item.return_reason)
        .input("refund_amount", sql.Decimal(18, 2), item.refund_amount)
        .input("requested_date", sql.DateTime, item.requested_date)
        .input("return_status", sql.NVarChar, item.return_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_return_requests @mode, @return_id, @order_id, @order_number, @customer_name, @product_id, @product_title, @return_reason, @refund_amount, @requested_date, @return_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("return_requests data updated successfully");
  } catch (err) {
    console.error("Error in return_requestsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated return_requestsLoopDelete API for sp_return_requests
const return_requestsLoopDelete = async (req, res) => {
  const return_requestsData = req.body.return_requestsData;
  if (!return_requestsData || !return_requestsData.length) {
    return res.status(400).json("Invalid or empty return_requestsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of return_requestsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("return_id", sql.NVarChar, item.return_id)
        .input("order_id", sql.NVarChar, item.order_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_return_requests @mode, @return_id, @order_id, '', '', @product_id, '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("return_requests data deleted successfully");
  } catch (err) {
    console.error("Error in return_requestsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const offer_campaignsGet = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query( `EXEC sp_offer_campaigns @mode, '', '', '', '', NULL, 0, @company_code, @location_code, '', NULL, '', NULL`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error("Error during offer campaigns search:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

//Code added By Ramya  on 05-12-2026

//Code added By Dinesh Gokul on 05-12-2026
const cartGetAll = async (req, res) => {
  const { user_id, company_code, location_code } = req.body;
  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_cart_items] @mode, 0, @user_id, '', 0, '', '', '', 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error in cartGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cartInsert = async (req, res) => {
  const {
    user_id,
    product_id,
    product_quantity,
    selected_color,
    selected_size,
    selected_storage,
    is_saved_for_later,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_quantity", sql.Int, Number(product_quantity) || 1)
      .input("selected_color", sql.NVarChar, selected_color || "")
      .input("selected_size", sql.NVarChar, selected_size || "")
      .input("selected_storage", sql.NVarChar, selected_storage || "")
      .input("is_saved_for_later", sql.Bit, is_saved_for_later ? 1 : 0)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by || user_id)
      .query(`EXEC [dbo].[sp_cart_items] @mode, 0, @user_id, @product_id, @product_quantity, @selected_color, @selected_size, @selected_storage, @is_saved_for_later, @company_code, @location_code, @created_by, '', '', ''`);

    const cartItemId = result.recordset?.[0]?.cart_item_id || null;
    res.status(200).json({ success: true, cart_item_id: cartItemId, message: "Cart item inserted" });
  } catch (err) {
    console.error("Error in cartInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cartUpdate = async (req, res) => {
  const {
    cart_item_id,
    user_id,
    product_id,
    product_quantity,
    selected_color,
    selected_size,
    selected_storage,
    is_saved_for_later,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("cart_item_id", sql.Int, Number(cart_item_id))
      .input("user_id", sql.NVarChar, user_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("product_quantity", sql.Int, Number(product_quantity) || 1)
      .input("selected_color", sql.NVarChar, selected_color || "")
      .input("selected_size", sql.NVarChar, selected_size || "")
      .input("selected_storage", sql.NVarChar, selected_storage || "")
      .input("is_saved_for_later", sql.Bit, is_saved_for_later ? 1 : 0)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by || user_id)
      .query(`EXEC [dbo].[sp_cart_items] @mode, @cart_item_id, @user_id, @product_id, @product_quantity, @selected_color, @selected_size, @selected_storage, @is_saved_for_later, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "Cart item updated" });
  } catch (err) {
    console.error("Error in cartUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const cartDelete = async (req, res) => {
  const { cart_item_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("cart_item_id", sql.Int, Number(cart_item_id))
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_cart_items] @mode, @cart_item_id, '', '', 0, '', '', '', 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "Cart item deleted" });
  } catch (err) {
    console.error("Error in cartDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const productStorefrontGetAll = async (req, res) => {
  const { company_code, location_code, Item_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SF")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code || "")
      .input("Item_code", sql.NVarChar, Item_code || "")
      .query(`EXEC [dbo].[sp_item_brand_info] @mode, @company_code, @location_code, @Item_code, '', 
        '', 0, '', '', '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', NULL, '', '', '', 0, 0, '', 
        '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', '', NULL, NULL, NULL, NULL`);

    if (result.recordsets && result.recordsets[0]?.length > 0) {
      return res.status(200).json(result.recordsets);
    }
    return res.status(404).json({ message: "Data not found" });
  } catch (err) {
    console.error("productStorefrontGetAll Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const couponsGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_coupons @mode, '', '', 0, 0, 0, 0, NULL, '', '', '', 0, 0, @company_code, @location_code, '', NULL, '', NULL`);

    const rows = (result.recordset || []).filter((r) => {
      const matchCompany = !company_code || String(r.company_code || "").trim() === String(company_code).trim();
      const matchLocation = !location_code || String(r.location_code || "").trim() === String(location_code).trim();
      return matchCompany && matchLocation;
    });

    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error("Error during couponsGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const delivery_carriersGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC sp_delivery_carriers @mode, '', '', '', 0, 0, '', '', @company_code, @location_code, '', NULL, '', NULL`);

    const rows = (result.recordset || []).filter((r) => {
      const matchCompany = !company_code || String(r.company_code || "").trim() === String(company_code).trim();
      const matchLocation = !location_code || String(r.location_code || "").trim() === String(location_code).trim();
      return matchCompany && matchLocation;
    });

    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error("Error during delivery_carriersGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_masterGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_notification_master @mode, '', '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during notification_masterGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const serviceable_pincodesGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC sp_serviceable_pincodes @mode, 0, '', '', '', 0, 0, 0, @company_code, @location_code, '', NULL, '', NULL`);

    const rows = (result.recordset || []).filter((r) => {
      const matchCompany = !company_code || String(r.company_code || "").trim() === String(company_code).trim();
      const matchLocation = !location_code || String(r.location_code || "").trim() === String(location_code).trim();
      return matchCompany && matchLocation;
    });

    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error("Error during serviceable_pincodesGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 05-12-2026
//Code added By SakthiGanesh J on 07-12-2026
const customerdeleteData = async (req, res) => {
  const keyfieldsToDelete = req.body.keyfieldsToDelete;
  const company_code = req.body.company_code || req.headers['company-code'];
  const modified_by = req.body.modified_by || req.headers['modified-by'];

  if (!keyfieldsToDelete || !keyfieldsToDelete.length) {
    return res.status(400).json({ message: "Invalid or empty keyfieldsToDelete array." });
  }

  try {
    const pool = await sql.connect(dbConfig); // matches your other controllers

    for (const deletedRow of keyfieldsToDelete) {
      await pool
        .request()
        .input("keyfield", sql.NVarChar, deletedRow.keyfield)
        .input("customer_code", sql.NVarChar, deletedRow.customer_code)
        .input("company_code", sql.NVarChar, company_code)
        .input("modified_by", sql.NVarChar, modified_by)
        .query(`EXEC sp_customer_details_info 'LED',@customer_code,@company_code,'','','','','','','','','','','','','','','','','',0,'','','','','','','',@keyfield,'','',@modified_by,NULL,NULL,NULL,null,null,null,null,null`);
    }

    res.status(200).json({ success: true, message: "Customer data deleted successfully" });
  } catch (err) {
    console.error("Error in customerdeleteData:", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const setDefaultCustomerAddress = async (req, res) => {
  const { customer_code, company_code, keyfield, modified_by } = req.body;

  if (!customer_code || !company_code || !keyfield) {
    return res.status(400).json({
      success: false,
      message: "customer_code, company_code, and keyfield are required",
    });
  }

  try {
    const pool = await connection.connectToDatabase();

    await pool
      .request()
      .input("mode", sql.NVarChar, "LEDU")
      .input("customer_code", sql.NVarChar, customer_code)
      .input("company_code", sql.NVarChar, company_code)
      .input("keyfield", sql.NVarChar, keyfield)
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(
        `EXEC sp_customer_details_info @mode, @customer_code, @company_code, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 0, '', '', '', '', '', '', 'Yes', @keyfield, '', '', @modified_by, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL`
      );

    res.status(200).json({
      success: true,
      message: "Default address updated successfully",
    });
  } catch (err) {
    console.error("Error in setDefaultCustomerAddress:", err);
    res.status(500).json({
      success: false,
      message: err.message || "Internal Server Error",
    });
  }
};

const getusercompany = async (req, res) => {
  const { user_code } = req.body;
  let pool;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "UCL") // Insert mode
      .input("user_code", sql.NVarChar, user_code)
      .query(
        `EXEC sp_user_company_mapping @mode,'',@user_code,'','','',0,'','','',
                              NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL`);
    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); // 200 OK if data is found
    } else {
      res.status(404).json("Data not found"); // 404 Not Found if no data is found
    }
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};
//Code ended By SakthiGanesh J on 07-12-2026

//Code added By Dinesh Gokul on 07-12-2026
const productBestSellersGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "BS")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_item_brand_info] @mode, @company_code, @location_code, '', '', '', 0, '', '', '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', NULL, '', '', '', 0, 0, '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', '', NULL, NULL, NULL, NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during productBestSellersGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const View_all_product = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "VAP")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_item_brand_info] @mode, @company_code, @location_code, '', '', '', 0, '', '', '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', NULL, '', '', '', 0, 0, '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', '', NULL, NULL, NULL, NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during productBestSellersGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const productNewArrivalsGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "NA")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_item_brand_info] @mode, @company_code, @location_code, '', '', '', 0, '', '', '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', NULL, '', '', '', 0, 0, '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', '', '', '', '', '', '', '', NULL, NULL, NULL, NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during productNewArrivalsGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const user_add_infoUpdate = async (req, res) => {
  const {  user_code,  full_name,  membership_tier,  total_orders,  total_spent,  saved_card_preview,  preferred_theme,  customer_code,  company_code,  location_code,  modified_by,} = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("user_code", sql.NVarChar, user_code || "")
      .input("full_name", sql.NVarChar, full_name || "")
      .input("membership_tier", sql.NVarChar, membership_tier || "Standard")
      .input("total_orders", sql.Int, Number(total_orders) || 0)
      .input("total_spent", sql.Decimal(18, 2), Number(total_spent) || 0)
      .input("saved_card_preview", sql.NVarChar, saved_card_preview || "")
      .input("preferred_theme", sql.NVarChar, preferred_theme || "Light")
      .input("customer_code", sql.NVarChar, customer_code || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || user_code || "")
      .query(`EXEC sp_user_add_info @mode, @user_code, @full_name, '', @membership_tier, @total_orders, @total_spent, @saved_card_preview, @preferred_theme, '', @customer_code, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "user add info updated successfully" });
  } catch (err) {
    console.error("Error during user_add_infoUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const ordersCreate = async (req, res) => {
  const { header, items } = req.body;
  if (!header || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: "Order header and items are required" });
  }

  let transaction;
  try {
    const pool = await sql.connect(dbConfig);
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    // 1. Insert Order Header
    const hdrReq = new sql.Request(transaction);
    const hdrResult = await hdrReq
      .input("mode", sql.NVarChar, "I")
      .input("order_id", sql.NVarChar, header.order_id || "")
      .input("order_number", sql.NVarChar, header.order_number)
      .input("user_id", sql.NVarChar, header.user_id || "")
      .input("order_date", sql.DateTime, header.order_date || new Date().toISOString())
      .input("subtotal_amount", sql.Decimal(18, 2), Number(header.subtotal_amount) || 0)
      .input("product_discount", sql.Decimal(18, 2), Number(header.product_discount) || 0)
      .input("coupon_code", sql.NVarChar, header.coupon_code ? String(header.coupon_code).trim() : null)
      .input("coupon_discount", sql.Decimal(18, 2), Number(header.coupon_discount) || 0)
      .input("shipping_fee", sql.Decimal(18, 2), Number(header.shipping_fee) || 0)
      .input("tax_amount", sql.Decimal(18, 2), Number(header.tax_amount) || 0)
      .input("total_amount", sql.Decimal(18, 2), Number(header.total_amount) || 0)
      .input("delivery_address_id", sql.NVarChar, header.delivery_address_id || "")
      .input("recipient_name", sql.NVarChar, header.recipient_name || "")
      .input("recipient_phone", sql.NVarChar, header.recipient_phone || "")
      .input("delivery_speed", sql.NVarChar, header.delivery_speed || "Standard")
      .input("payment_method", sql.NVarChar, header.payment_method || "")
      .input("payment_status", sql.NVarChar, header.payment_status || "Pending")
      .input("order_status", sql.NVarChar, header.order_status || "Order Placed")
      .input("estimated_delivery", sql.NVarChar, header.estimated_delivery || "")
      .input("company_code", sql.NVarChar, header.company_code)
      .input("location_code", sql.NVarChar, header.location_code)
      .input("created_by", sql.NVarChar, header.created_by || header.user_id || "GUEST")
      .input("created_date", sql.DateTime, new Date().toISOString())
      .query(`EXEC sp_orders_hdr @mode, @order_id, @order_number, @user_id, @order_date, @subtotal_amount, @product_discount, @coupon_code, @coupon_discount, @shipping_fee, @tax_amount, @total_amount, @delivery_address_id, @recipient_name, @recipient_phone, @delivery_speed, @payment_method, @payment_status, @order_status, @estimated_delivery, @company_code, @location_code, @created_by, @created_date, '', ''`);

    const generatedOrderId = String(hdrResult.recordset?.[0]?.order_id || header.order_id || "").trim();
    if (!generatedOrderId) {
      throw new Error("Order ID was not returned by sp_orders_hdr");
    }

    // 2. Insert Order Detail Line Items
    for (const item of items) {
      const dtlReq = new sql.Request(transaction);
      await dtlReq
        .input("mode", sql.NVarChar, "I")
        .input("order_id", sql.NVarChar, generatedOrderId)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("product_title", sql.NVarChar, item.product_title)
        .input("brand_name", sql.NVarChar, item.brand_name || "Standard")
        .input("product_uom", sql.NVarChar, item.product_uom || "PCS")
        .input("product_quantity", sql.Int, Number(item.product_quantity) || 1)
        .input("unit_original_price", sql.Decimal(18, 2), Number(item.unit_original_price) || 0)
        .input("unit_selling_price", sql.Decimal(18, 2), Number(item.unit_selling_price) || 0)
        .input("line_total_amount", sql.Decimal(18, 2), Number(item.line_total_amount) || 0)
        .input("selected_color", sql.NVarChar, item.selected_color || "")
        .input("selected_size", sql.NVarChar, item.selected_size || "")
        .input("selected_storage", sql.NVarChar, item.selected_storage || "")
        .input("company_code", sql.NVarChar, header.company_code)
        .input("location_code", sql.NVarChar, header.location_code)
        .input("created_by", sql.NVarChar, header.created_by || header.user_id || "GUEST")
        .input("created_date", sql.DateTime, new Date().toISOString())
        .query(`EXEC sp_order_details @mode, @order_id, @product_id, @product_title, @brand_name, @product_uom, @product_quantity, @unit_original_price, @unit_selling_price, @line_total_amount, @selected_color, @selected_size, @selected_storage, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }

    await transaction.commit();
    res.status(200).json({
      success: true,
      order_id: generatedOrderId,
      message: "Order placed successfully",
    });
  } catch (err) {
    if (transaction) {
      try { await transaction.rollback(); } catch { /* ignore */ }
    }
    console.error("Error in ordersCreate:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 07-12-2026

//Code added By Dinesh Gokul on 08-12-2026
const ordersCalculateSummary = async (req, res) => {
  const {
    user_id,
    coupon_code,
    delivery_address_id,
    direct_product_id,
    direct_quantity,
    company_code,
    location_code,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "CALC")
      .input("order_id", sql.NVarChar, direct_product_id || "")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("subtotal_amount", sql.Decimal(18, 2), Number(direct_quantity) || 0)
      .input("coupon_code", sql.NVarChar, coupon_code || "")
      .input("delivery_address_id", sql.NVarChar, delivery_address_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_orders_hdr @mode, @order_id, '', @user_id, NULL, @subtotal_amount, 0, @coupon_code, 0, 0, 0, 0, @delivery_address_id, '', '', '', '', '', '', '', @company_code, @location_code, '', NULL, '', NULL`
      );

    const summary = result.recordset?.[0] || null;
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    console.error("Error in ordersCalculateSummary:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const couponsSuggestedGetAll = async (req, res) => {
  const { user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "CS")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, user_id || "")
      .query(`EXEC sp_coupons @mode, '', '', 0, 0, 0, 0, NULL, '', '', '', 1, 1, @company_code, @location_code, @created_by, NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error in couponsSuggestedGetAll:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 08-12-2026

//Code added By Dinesh Gokul on 09-12-2026
const ordersGetAll = async (req, res) => {
  const { company_code, location_code, user_id } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_orders_hdr] @mode, '', '', @user_id, NULL, 0, 0, '', 0, 0, 0, 0, '', '', '', '', '', '', '', '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during ordersGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const ordersUpdateStatus = async (req, res) => {
  const { order_id, order_status, payment_status, company_code, location_code, modified_by } = req.body;

  if (!order_id || !order_status) {
    return res.status(400).json({ success: false, message: "order_id and order_status are required" });
  }

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "US")
      .input("order_id", sql.NVarChar, order_id)
      .input("payment_status", sql.NVarChar, payment_status || "")
      .input("order_status", sql.NVarChar, order_status)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC sp_orders_hdr @mode, @order_id, '', '', NULL, 0, 0, '', 0, 0, 0, 0, '', '', '', '', '', @payment_status, @order_status, '', @company_code, @location_code, '', NULL, @modified_by, NULL`);

    res.status(200).json({ success: true, message: `Order updated to ${order_status}` });
  } catch (err) {
    console.error("Error in ordersUpdateStatus:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const userAddInfoGetAll = async (req, res) => {
  const { user_code, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("user_code", sql.NVarChar, user_code || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_user_add_info] @mode, @user_code, '', '', '', 0, 0, '', '', '', '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error in userAddInfoGetAll:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const announcementBarGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Announcement_Bar] @mode, 0, '', '', '', '', '', '', '', 0, NULL, NULL, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during announcementBarGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const announcementBarInsert = async (req, res) => {
  const {
    announcement_title,
    announcement_message,
    announcement_type,
    coupon_code,
    coupon_description,
    link_text,
    link_route,
    display_order,
    start_date,
    end_date,
    status,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("announcement_id", sql.Int, 0)
      .input("announcement_title", sql.NVarChar, announcement_title || "")
      .input("announcement_message", sql.NVarChar, announcement_message || "")
      .input("announcement_type", sql.NVarChar, announcement_type || "")
      .input("coupon_code", sql.NVarChar, coupon_code || null)
      .input("coupon_description", sql.NVarChar, coupon_description || "")
      .input("link_text", sql.NVarChar, link_text || "")
      .input("link_route", sql.NVarChar, link_route || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("start_date", sql.DateTime, start_date || null)
      .input("end_date", sql.DateTime, end_date || null)
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Announcement_Bar] @mode, @announcement_id, @announcement_title, @announcement_message, @announcement_type, @coupon_code, @coupon_description, @link_text, @link_route, @display_order, @start_date, @end_date, @status, @company_code, @location_code, @created_by, NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Announcement inserted successfully" });
  } catch (err) {
    console.error("Error during announcementBarInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const announcementBarUpdate = async (req, res) => {
  const {
    announcement_id,
    announcement_title,
    announcement_message,
    announcement_type,
    coupon_code,
    coupon_description,
    link_text,
    link_route,
    display_order,
    start_date,
    end_date,
    status,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("announcement_id", sql.Int, Number(announcement_id) || 0)
      .input("announcement_title", sql.NVarChar, announcement_title || "")
      .input("announcement_message", sql.NVarChar, announcement_message || "")
      .input("announcement_type", sql.NVarChar, announcement_type || "")
      .input("coupon_code", sql.NVarChar, coupon_code || "")
      .input("coupon_description", sql.NVarChar, coupon_description || "")
      .input("link_text", sql.NVarChar, link_text || "")
      .input("link_route", sql.NVarChar, link_route || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("start_date", sql.DateTime, start_date || null)
      .input("end_date", sql.DateTime, end_date || null)
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Announcement_Bar] @mode, @announcement_id, @announcement_title, @announcement_message, @announcement_type, @coupon_code, @coupon_description, @link_text, @link_route, @display_order, @start_date, @end_date, @status, @company_code, @location_code, '', NULL, @modified_by, NULL`);

    res.status(200).json({ success: true, message: "Announcement updated successfully" });
  } catch (err) {
    console.error("Error during announcementBarUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const announcementBarDelete = async (req, res) => {
  const { announcement_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("announcement_id", sql.Int, Number(announcement_id) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Announcement_Bar] @mode, @announcement_id, '', '', '', '', '', '', '', 0, NULL, NULL, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Announcement deleted successfully" });
  } catch (err) {
    console.error("Error during announcementBarDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuSectionGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Section] @mode, 0, '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during footerMenuSectionGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuSectionInsert = async (req, res) => {
  const {
    section_title,
    display_order,
    status,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("section_id", sql.Int, 0)
      .input("section_title", sql.NVarChar, section_title || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Section] @mode, @section_id, @section_title, @display_order, @status, @company_code, @location_code, @created_by, NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Footer section inserted successfully" });
  } catch (err) {
    console.error("Error during footerMenuSectionInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuSectionUpdate = async (req, res) => {
  const {
    section_id,
    section_title,
    display_order,
    status,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("section_id", sql.Int, Number(section_id) || 0)
      .input("section_title", sql.NVarChar, section_title || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Section] @mode, @section_id, @section_title, @display_order, @status, @company_code, @location_code, '', NULL, @modified_by, NULL`);

    res.status(200).json({ success: true, message: "Footer section updated successfully" });
  } catch (err) {
    console.error("Error during footerMenuSectionUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuSectionDelete = async (req, res) => {
  const { section_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("section_id", sql.Int, Number(section_id) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Section] @mode, @section_id, '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Footer section deleted successfully" });
  } catch (err) {
    console.error("Error during footerMenuSectionDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuItemGetAll = async (req, res) => {
  const { company_code, location_code, section_id } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("section_id", sql.Int, Number(section_id) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Items] @mode, 0, @section_id, '', '', '', '', '', '', 0, '', '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during footerMenuItemGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuItemInsert = async (req, res) => {
  const {
    section_id,
    item_text,
    navigation_type,
    link_route,
    route_param_key,
    route_param_value,
    external_url,
    display_order,
    highlight_flag,
    status,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("menu_item_id", sql.Int, 0)
      .input("section_id", sql.Int, Number(section_id) || 0)
      .input("item_text", sql.NVarChar, item_text || "")
      .input("navigation_type", sql.NVarChar, navigation_type || "Internal")
      .input("link_route", sql.NVarChar, link_route || "")
      .input("route_param_key", sql.NVarChar, route_param_key || "")
      .input("route_param_value", sql.NVarChar, route_param_value || "")
      .input("external_url", sql.NVarChar, external_url || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("highlight_flag", sql.NVarChar, highlight_flag ? "1" : "0")
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Items] @mode, @menu_item_id, @section_id, @item_text, @navigation_type, @link_route, @route_param_key, @route_param_value, @external_url, @display_order, @highlight_flag, @status, @company_code, @location_code, @created_by, NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Footer menu item inserted successfully" });
  } catch (err) {
    console.error("Error during footerMenuItemInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuItemUpdate = async (req, res) => {
  const {
    menu_item_id,
    section_id,
    item_text,
    navigation_type,
    link_route,
    route_param_key,
    route_param_value,
    external_url,
    display_order,
    highlight_flag,
    status,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("menu_item_id", sql.Int, Number(menu_item_id) || 0)
      .input("section_id", sql.Int, Number(section_id) || 0)
      .input("item_text", sql.NVarChar, item_text || "")
      .input("navigation_type", sql.NVarChar, navigation_type || "Internal")
      .input("link_route", sql.NVarChar, link_route || "")
      .input("route_param_key", sql.NVarChar, route_param_key || "")
      .input("route_param_value", sql.NVarChar, route_param_value || "")
      .input("external_url", sql.NVarChar, external_url || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("highlight_flag", sql.NVarChar, highlight_flag ? "1" : "0")
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Items] @mode, @menu_item_id, @section_id, @item_text, @navigation_type, @link_route, @route_param_key, @route_param_value, @external_url, @display_order, @highlight_flag, @status, @company_code, @location_code, '', NULL, @modified_by, NULL`);

    res.status(200).json({ success: true, message: "Footer menu item updated successfully" });
  } catch (err) {
    console.error("Error during footerMenuItemUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuItemDelete = async (req, res) => {
  const { menu_item_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("menu_item_id", sql.Int, Number(menu_item_id) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Items] @mode, @menu_item_id, 0, '', '', '', '', '', '', 0, '', '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Footer menu item deleted successfully" });
  } catch (err) {
    console.error("Error during footerMenuItemDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerTrustPillarGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Trust_Pillars] @mode, 0, '', '', '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during footerTrustPillarGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerTrustPillarInsert = async (req, res) => {
  const {
    icon_name,
    pillar_title,
    pillar_description,
    display_order,
    status,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("trust_pillar_id", sql.Int, 0)
      .input("icon_name", sql.NVarChar, icon_name || "")
      .input("pillar_title", sql.NVarChar, pillar_title || "")
      .input("pillar_description", sql.NVarChar, pillar_description || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Trust_Pillars] @mode, @trust_pillar_id, @icon_name, @pillar_title, @pillar_description, @display_order, @status, @company_code, @location_code, @created_by, NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Footer trust pillar inserted successfully" });
  } catch (err) {
    console.error("Error during footerTrustPillarInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerTrustPillarUpdate = async (req, res) => {
  const {
    trust_pillar_id,
    icon_name,
    pillar_title,
    pillar_description,
    display_order,
    status,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("trust_pillar_id", sql.Int, Number(trust_pillar_id) || 0)
      .input("icon_name", sql.NVarChar, icon_name || "")
      .input("pillar_title", sql.NVarChar, pillar_title || "")
      .input("pillar_description", sql.NVarChar, pillar_description || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("status", sql.NVarChar, status || "Active")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Trust_Pillars] @mode, @trust_pillar_id, @icon_name, @pillar_title, @pillar_description, @display_order, @status, @company_code, @location_code, '', NULL, @modified_by, NULL`);

    res.status(200).json({ success: true, message: "Footer trust pillar updated successfully" });
  } catch (err) {
    console.error("Error during footerTrustPillarUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerTrustPillarDelete = async (req, res) => {
  const { trust_pillar_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("trust_pillar_id", sql.Int, Number(trust_pillar_id) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Trust_Pillars] @mode, @trust_pillar_id, '', '', '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, message: "Footer trust pillar deleted successfully" });
  } catch (err) {
    console.error("Error during footerTrustPillarDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};  
//Code ended By Dinesh Gokul on 09-12-2026

//Code Added By Pavun on 09-12-2026
const getAuthorizedBrands = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "AB")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_brands @mode,0,'','','',0,0,'',@company_code,@location_code,'','','',''`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error during brands insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const VAGetAll = async (req, res) => {
  const { company_code, location_code  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "VA")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC sp_Ecommerce_Announcement_Bar @mode,'','','','','','','','',0,'','','',@company_code,@location_code,'','','',''`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during ordersGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code Ended By Pavun on 09-12-2026

//Code Added By Pavun On 10-12-2026
const getAnnouncementType = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Ecommerce Announce','','','', '' , 0,'','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getLinkRoute = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Link Route','','','', '' , 0,'','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const validCouponDropdown = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "VC")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_coupons @mode, '', '', 0, 0, 0, 0, NULL, '', '', '', 1, 1, @company_code, @location_code, '', NULL, '', NULL`);

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset); 
    } else {
      res.status(404).json("Data not found"); 
    }
  } catch (err) {
    console.error("Error in couponsSuggestedGetAll:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const searchAnnouncement = async (req, res) => {
  const {
    announcement_message = "",
    status = "",
    company_code,
    location_code,
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "SC")
      .input("announcement_message", sql.NVarChar, String(announcement_message || "").trim())
      .input("status", sql.NVarChar, String(status || "").trim())
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Announcement_Bar] @mode, 0, '', @announcement_message, '', '', '', '', '', 0, NULL, NULL, @status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during searchAnnouncement:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const searchFooterMenuSection = async (req, res) => {
  const { section_title = "", status = "", company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "SC")
      .input("section_title", sql.NVarChar, String(section_title || "").trim())
      .input("status", sql.NVarChar, String(status || "").trim())
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Section] @mode, 0, @section_title, 0, @status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during searchFooterMenuSection:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getFooterMenuSection = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "FS")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Section] @mode, 0, '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during footerMenuSectionGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNavigationType = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Navigation Type','','','', '' , 0,'','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const searchFooterMenuItem = async (req, res) => {
  const {
    company_code,
    location_code,
    item_text = "",
    section_id = 0,
    status = "",
  } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "SC")
      .input("section_id", sql.Int, Number(section_id) || 0)
      .input("item_text", sql.NVarChar, String(item_text || "").trim())
      .input("status", sql.NVarChar, String(status || "").trim())
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Items] @mode, 0, @section_id, @item_text, '', '', '', '', '', 0, '', @status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during searchFooterMenuItem:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerMenuItem = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "VMI")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Menu_Items] @mode, 0, 0, '', '', '', '', '', '', 0, '', '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during footerMenuItemGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getIconName = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Icon Name','','','', '' , 0,'','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getFooterTrustPillar = async (req, res) => {
  const { pillar_description = "", status = "", company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "SC")
      .input("pillar_description", sql.NVarChar, String(pillar_description || "").trim())
      .input("status", sql.NVarChar, String(status || "").trim())
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Trust_Pillars] @mode, 0, '', '', @pillar_description, 0, @status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during getFooterTrustPillar:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const footerTrustPillar = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "FTP")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC [dbo].[sp_Ecommerce_Footer_Trust_Pillars] @mode, 0, '', '', '', 0, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during footerTrustPillarGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const inventoryItemStock = async (req, res) => {
  const { company_code, location_code, stock_level = "", search_text = "" } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "INV")
      .input("item_code", sql.NVarChar, String(search_text || "").trim())
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, String(stock_level || "").trim())
      .query(`EXEC sp_inventory_summary @mode,0,'','',@item_code,'','',0,0,0,0,@company_code,@location_code,'','',@modified_by,''`);

    res.status(200).json(result.recordset || []);
  } catch (err) {
    console.error("Error in inventoryItemStock:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};
//Code Ended By Pavun On 10-12-2026

//Code Added By SakthiGanesh J on 10-12-2026
const product_reviewsInsert = async (req, res) => {
  const {  product_id, user_id, reviewer_name, reviewer_avatar, rating_score, review_date_display, review_title, review_comment, verified_purchase, helpful_count, moderation_status, admin_reply, company_code, location_code, created_by, created_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("product_id", sql.NVarChar, product_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("reviewer_name", sql.NVarChar, reviewer_name)
      .input("reviewer_avatar", sql.NVarChar, reviewer_avatar)
      .input("rating_score", sql.Int, rating_score)
      .input("review_date_display", sql.DateTime, review_date_display)
      .input("review_title", sql.NVarChar, review_title)
      .input("review_comment", sql.NVarChar, review_comment)
      .input("verified_purchase", sql.Bit, verified_purchase)
      .input("helpful_count", sql.Int, helpful_count)
      .input("moderation_status", sql.NVarChar, moderation_status)
      .input("admin_reply", sql.NVarChar, admin_reply)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .input("created_date", sql.DateTime, created_date)
      .query(`EXEC sp_product_reviews @mode, '', @product_id, @user_id, @reviewer_name, @reviewer_avatar, @rating_score, @review_date_display, @review_title, @review_comment, @verified_purchase, @helpful_count, @moderation_status, @admin_reply, @company_code, @location_code, @created_by, @created_date, '', ''`);

    res.status(200).json({ success: true, message: "product reviews inserted successfully" });
  } catch (err) {
    console.error("Error during product reviews insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsUpdate = async (req, res) => {
  const { review_id, product_id, user_id, reviewer_name, reviewer_avatar, rating_score, review_date_display, review_title, review_comment, verified_purchase, helpful_count, moderation_status, admin_reply, company_code, location_code, modified_by, modified_date } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("review_id", sql.NVarChar, review_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("reviewer_name", sql.NVarChar, reviewer_name)
      .input("reviewer_avatar", sql.NVarChar, reviewer_avatar)
      .input("rating_score", sql.Int, rating_score)
      .input("review_date_display", sql.DateTime, review_date_display)
      .input("review_title", sql.NVarChar, review_title)
      .input("review_comment", sql.NVarChar, review_comment)
      .input("verified_purchase", sql.Bit, verified_purchase)
      .input("helpful_count", sql.Int, helpful_count)
      .input("moderation_status", sql.NVarChar, moderation_status)
      .input("admin_reply", sql.NVarChar, admin_reply)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("modified_date", sql.DateTime, modified_date)
      .query(`EXEC sp_product_reviews @mode, @review_id, @product_id, @user_id, @reviewer_name, @reviewer_avatar, @rating_score, @review_date_display, @review_title, @review_comment, @verified_purchase, @helpful_count, @moderation_status, @admin_reply, @company_code, @location_code, '', '', @modified_by, @modified_date`);

    res.status(200).json({ success: true, message: "product reviews updated successfully" });
  } catch (err) {
    console.error("Error during product reviews update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsDelete = async (req, res) => {
  const { review_id, product_id, user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("review_id", sql.NVarChar, review_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_reviews @mode, @review_id, @product_id, @user_id, '', '', 0, '', '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "product reviews deleted successfully" });
  } catch (err) {
    console.error("Error during product reviews delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsLoopInsert = async (req, res) => {
  const product_reviewsData = req.body.product_reviewsData;
  if (!product_reviewsData || !product_reviewsData.length) {
    return res.status(400).json("Invalid or empty product_reviewsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_reviewsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("review_id", sql.NVarChar, item.review_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("reviewer_name", sql.NVarChar, item.reviewer_name)
        .input("reviewer_avatar", sql.NVarChar, item.reviewer_avatar)
        .input("rating_score", sql.Int, item.rating_score)
        .input("review_date_display", sql.DateTime, item.review_date_display)
        .input("review_title", sql.NVarChar, item.review_title)
        .input("review_comment", sql.NVarChar, item.review_comment)
        .input("verified_purchase", sql.Bit, item.verified_purchase)
        .input("helpful_count", sql.Int, item.helpful_count)
        .input("moderation_status", sql.NVarChar, item.moderation_status)
        .input("admin_reply", sql.NVarChar, item.admin_reply)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_reviews @mode, @review_id, @product_id, @user_id, @reviewer_name, @reviewer_avatar, @rating_score, @review_date_display, @review_title, @review_comment, @verified_purchase, @helpful_count, @moderation_status, @admin_reply, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_reviews data inserted successfully");
  } catch (err) {
    console.error("Error in product_reviewsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsLoopUpdate = async (req, res) => {
  const product_reviewsData = req.body.product_reviewsData;
  if (!product_reviewsData || !product_reviewsData.length) {
    return res.status(400).json("Invalid or empty product_reviewsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_reviewsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("review_id", sql.NVarChar, item.review_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("reviewer_name", sql.NVarChar, item.reviewer_name)
        .input("reviewer_avatar", sql.NVarChar, item.reviewer_avatar)
        .input("rating_score", sql.Int, item.rating_score)
        .input("review_date_display", sql.DateTime, item.review_date_display)
        .input("review_title", sql.NVarChar, item.review_title)
        .input("review_comment", sql.NVarChar, item.review_comment)
        .input("verified_purchase", sql.Bit, item.verified_purchase)
        .input("helpful_count", sql.Int, item.helpful_count)
        .input("moderation_status", sql.NVarChar, item.moderation_status)
        .input("admin_reply", sql.NVarChar, item.admin_reply)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_reviews @mode, @review_id, @product_id, @user_id, @reviewer_name, @reviewer_avatar, @rating_score, @review_date_display, @review_title, @review_comment, @verified_purchase, @helpful_count, @moderation_status, @admin_reply, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_reviews data updated successfully");
  } catch (err) {
    console.error("Error in product_reviewsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsLoopDelete = async (req, res) => {
  const product_reviewsData = req.body.product_reviewsData;
  if (!product_reviewsData || !product_reviewsData.length) {
    return res.status(400).json("Invalid or empty product_reviewsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_reviewsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("review_id", sql.NVarChar, item.review_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("user_id", sql.NVarChar, item.user_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_reviews @mode, @review_id, @product_id, @user_id, '', '', 0, '', '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_reviews data deleted successfully");
  } catch (err) {
    console.error("Error in product_reviewsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code Ended By SakthiGanesh J on 10-12-2026

//Code added By Dinesh Gokul on 10-12-2026
const order_tracking_stepsGetAll = async (req, res) => {
  const { order_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("order_id", sql.NVarChar, order_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_order_tracking_steps] @mode, 0, @order_id, '', '', '', '', 0, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during order_tracking_stepsGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getOrderStatus = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Order Status','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const ordersSearch = async (req, res) => {
  const { search_text, order_status, company_code, location_code, user_id } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "S")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("recipient_name", sql.NVarChar, search_text || "")
      .input(
        "order_status",
        sql.NVarChar,
        order_status && order_status !== "All" ? order_status : ""
      )
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_orders_hdr] @mode, '', '', @user_id, NULL, 0, 0, '', 0, 0, 0, 0, '', @recipient_name, '', '', '', '', @order_status, '', @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during ordersSearch:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const return_requestsGetAll = async (req, res) => {
  const { order_id, created_by, return_status, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("order_id", sql.NVarChar, order_id || "")
      .input(
        "return_status",
        sql.NVarChar,
        return_status && return_status !== "All" ? return_status : ""
      )
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .query(`EXEC [dbo].[sp_return_requests] @mode, '', @order_id, '', '', '', '', '', 0, NULL, @return_status, @company_code, @location_code, @created_by, NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during return_requestsGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getReturnReasons = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Return Reason','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getReturnReasons:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const return_requestsSearch = async (req, res) => {
  const { search_text, return_status, request_type, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "S")
      .input("customer_name", sql.NVarChar, search_text || "")
      .input(
        "return_reason",
        sql.NVarChar,
        request_type && request_type !== "All" ? request_type : ""
      )
      .input(
        "return_status",
        sql.NVarChar,
        return_status && return_status !== "All" ? return_status : ""
      )
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_return_requests] @mode, '', '', '', @customer_name, '', '', @return_reason, 0, NULL, @return_status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during return_requestsSearch:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 10-12-2026
//Code Added By SakthiGanesh J on 10-12-2026
const product_reviewsGetByProduct = async (req, res) => {
  const { product_id, user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "P")
      .input("product_id", sql.NVarChar, product_id || "")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_product_reviews @mode, '', @product_id, @user_id, '', '', 0, NULL, '', '', 0, 0, '', '', @company_code, @location_code, '', NULL, '', NULL`
      );

    const reviews = result.recordsets?.[0] || [];
    const eligibility = result.recordsets?.[1]?.[0] || {
      has_ordered: false,
      has_reviewed: false,
      can_review: false,
    };

    res.status(200).json({
      success: true,
      reviews,
      eligibility,
    });
  } catch (err) {
    console.error("Error during product_reviewsGetByProduct:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By SakthiGanesh J on 10-12-2026
//Code Added By SakthiGanesh J on 11-12-2026
const product_reviewsGetAll = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_product_reviews @mode, '', '', '', '', '', 0, NULL, '', '', 0, 0, '', '', @company_code, @location_code, '', NULL, '', NULL`
      );

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during product_reviewsGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsRatingSummary = async (req, res) => {
  const { product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "R")
      .input("product_id", sql.NVarChar, product_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_product_reviews @mode, '', @product_id, '', '', '', 0, NULL, '', '', 0, 0, '', '', @company_code, @location_code, '', NULL, '', NULL`
      );

    res.status(200).json({
      success: true,
      data: result.recordset?.[0] || null,
    });
  } catch (err) {
    console.error("Error during product_reviewsRatingSummary:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getProductListingCategories = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "PLF")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_Item_Category_Master @mode,'','','','','','','',0,0,0,0,'','','','','',@company_code,@location_code,0,'','','','',''`
      );

    return res.status(200).json({
      success: true,
      data: result.recordset || [],
    });
  } catch (err) {
    console.error("getProductListingCategories Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getProductsByBrand = async (req, res) => {
  const { brand_id, company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "BP")
      .input("brand_id", sql.Int, Number(brand_id) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_brands @mode, @brand_id, '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`
      );

    return res.status(200).json({
      success: true,
      data: result.recordset || [],
    });
  } catch (err) {
    console.error("getProductsByBrand Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_reviewsRatingFilter = async (req, res) => {
  const { min_rating, company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "RF")
      .input("min_rating", sql.NVarChar, String(min_rating || 0))
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_product_reviews @mode, '', '', '', '', '', 0, NULL, @min_rating, '', 0, 0, '', '', @company_code, @location_code, '', NULL, '', NULL`
      );

    return res.status(200).json({
      success: true,
      data: result.recordset || [],
    });
  } catch (err) {
    console.error("product_reviewsRatingFilter Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getInventoryToggleFilter = async (req, res) => {
  const { only_in_stock, only_free_delivery, company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "TF")
      .input("only_in_stock", sql.Decimal(18, 2), only_in_stock ? 1 : 0)
      .input("only_free_delivery", sql.Decimal(18, 2), only_free_delivery ? 1 : 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_inventory_summary @mode, 0, '', '', '', '', '', 0, @only_in_stock, @only_free_delivery, 0, @company_code, @location_code, '', NULL, '', NULL`
      );

    return res.status(200).json({
      success: true,
      data: result.recordset || [],
    });
  } catch (err) {
    console.error("getInventoryToggleFilter Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getProductPriceFilter = async (req, res) => {
  const { max_price, company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "PF")
      .input("max_price", sql.Decimal(18, 2), Number(max_price) || 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_inventory_summary @mode, 0, '', '', '', '', '', 0, 0, 0, @max_price, @company_code, @location_code, '', NULL, '', NULL`
      );

    return res.status(200).json({
      success: true,
      data: result.recordset || [],
    });
  } catch (err) {
    console.error("getProductPriceFilter Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getProductsByCategory = async (req, res) => {
  const { category_code, company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "PC")
      .input("Item_Category_Code", sql.NVarChar, category_code || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC sp_Item_Category_Master @mode,'',@Item_Category_Code,'','','','','',0,0,0,0,'','','','','',@company_code,@location_code,0,'','','','',''`
      );

    return res.status(200).json({
      success: true,
      data: result.recordset || [],
    });
  } catch (err) {
    console.error("getProductsByCategory Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const EcommerceCustomer = async (req, res) => {
  const {company_code, location_code,created_by, modified_by } = req.body;
 
  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "EC")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC sp_customer_details_info @mode, '', @company_code, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 0, '', '', '', '', '', '', '', '', @location_code, @created_by, @modified_by, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL`);
    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during EcommerceCustomer:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const updateECMembershipTier  = async (req, res) => {
  const {
    membership_tier,
    customer_code,
    company_code,
    location_code,
    created_by,
    modified_by
  } = req.body;
 
  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "ECMT")
      .input("membership_tier", sql.NVarChar, membership_tier || "")
      .input("customer_code", sql.NVarChar, customer_code || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(`EXEC [dbo].[sp_user_add_info] @mode,'','','',@membership_tier ,0,0,'','','',@customer_code ,@company_code,@location_code,@created_by , '',@modified_by ,''`);
 
    res.status(200).json({ success: true, message: "Customer membership tier updated successfully" });
  } catch (err) {
    console.error("Error during updateECMembershipTier:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const searchEcommerceCustomer = async (req, res) => {
  const { search_text, company_code, location_code, created_by, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "ECS")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("customer_name", sql.NVarChar, search_text || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "")
      .input("modified_by", sql.NVarChar, modified_by || "")
      .query(
        `EXEC sp_customer_details_info @mode, '', @company_code, @customer_name, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 0, '', '', '', '', '', '', '', '', @location_code, @created_by, @modified_by, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL`
      );

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during searchEcommerceCustomer:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getUserTrendingSearches = async (req, res) => {
  const { company_code, location_code } = req.body;
 
  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "TS")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_user_recent_searches @mode, 0, '', '', '', @company_code, @location_code, '', '', '', ''`);
 
    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during getUserTrendingSearches:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By SakthiGanesh J on 11-12-2026

//Code added By Dinesh Gokul on 11-12-2026
const getReturnStatus = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Return Status','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getReturnStatus:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const payment_transactionsGetAll = async (req, res) => {
  const { order_id, transaction_status, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("order_id", sql.NVarChar, order_id || "")
      .input(
        "transaction_status",
        sql.NVarChar,
        transaction_status && transaction_status !== "All" ? transaction_status : ""
      )
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_payment_transactions] @mode, '', '', @order_id, '', '', '', '', 0, NULL, @transaction_status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during payment_transactionsGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const payment_transactionsSearch = async (req, res) => {
  const { search_text, transaction_status, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "S")
      .input("customer_name", sql.NVarChar, search_text || "")
      .input(
        "transaction_status",
        sql.NVarChar,
        transaction_status && transaction_status !== "All" ? transaction_status : ""
      )
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(`EXEC [dbo].[sp_payment_transactions] @mode, '', '', '', '', '', @customer_name, '', 0, NULL, @transaction_status, @company_code, @location_code, '', NULL, '', NULL`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during payment_transactionsSearch:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotificationTypes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notification Type','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotificationTypes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_transactionGetAll = async (req, res) => {
  const { user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "A")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        `EXEC [dbo].[sp_notification_transaction] @mode, '', '', @user_id, '', '', '', '', '', '', 0, NULL, @company_code, @location_code, '', NULL, '', NULL`
      );

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error in notification_transactionGetAll:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_transactionMarkRead = async (req, res) => {
  const { notification_transaction_id, user_id, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "MR")
      .input("notification_transaction_id", sql.NVarChar, notification_transaction_id || "")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || user_id || "")
      .query(
        `EXEC [dbo].[sp_notification_transaction] @mode, @notification_transaction_id, '', @user_id, '', '', '', '', '', '', 1, NULL, @company_code, @location_code, '', NULL, @modified_by, NULL`
      );

    res.status(200).json({ success: true, message: "Notification marked as read" });
  } catch (err) {
    console.error("Error in notification_transactionMarkRead:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const notification_transactionMarkAllRead = async (req, res) => {
  const { user_id, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool
      .request()
      .input("mode", sql.NVarChar, "MRA")
      .input("user_id", sql.NVarChar, user_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || user_id || "")
      .query(
        `EXEC [dbo].[sp_notification_transaction] @mode, '', '', @user_id, '', '', '', '', '', '', 1, NULL, @company_code, @location_code, '', NULL, @modified_by, NULL`
      );

    res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (err) {
    console.error("Error in notification_transactionMarkAllRead:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 11-12-2026

//Code added By Dinesh Gokul on 12-12-2026
const getNotifyOrderCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Order','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyOrderCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotifyShippingCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Shipping','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyShippingCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotifyPaymentCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Payment','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyPaymentCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotifyReturnCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Return','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyReturnCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotifyOfferCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Offer','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyOfferCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotifyPriceDropCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Price Drop','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyPriceDropCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getNotifyStockCodes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Notify Stock','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getNotifyStockCodes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul on 12-12-2026

//Code Added By Pavun On 12-12-2026 
// In-memory OTP store (no SQL table needed)
const otpStore = new Map();

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_ATTEMPTS = 5;

function normalizePhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

// Generate 4-digit OTP (1000 - 9999)
function generate4DigitOtp() {
  return String(crypto.randomInt(1000, 10000));
}

function hashOtp(phone, otp) {
  const salt = process.env.OTP_SECRET_SALT || "yjk_otp_secret_key";
  return crypto.createHmac("sha256", salt).update(`${phone}:${otp}`).digest("hex");
}

// Verify phone via SP [dbo].[sp_user_add_info] @mode = 'VP' (without company_code)
async function findUserByVerifyPhone(phoneInput) {
  const pool = await sql.connect(dbConfig);
  const result = await pool
    .request()
    .input("mode", sql.NVarChar, "VP")
    .input("phone_number", sql.NVarChar, phoneInput)
    .query(
      `EXEC [dbo].[sp_user_add_info] @mode,'','',@phone_number,'',0,0,'','','','','','','','','',''`
    );
  return result.recordset?.[0] || null;
}

// Send plain WhatsApp text message (no template)
async function sendWhatsAppPlainOtp(toPhone, otpCode) {
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: toPhone,
      type: "text",
      text: {
        preview_url: false,
        body: `Your login OTP is *${otpCode}*. Valid for 5 minutes. Do not share this code with anyone.`,
      },
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "Failed to send WhatsApp message");
  }
  return data;
}

// Controller 1: Verify phone number & send 4-digit WhatsApp OTP
const sendWhatsappOtp = async (req, res) => {
  const rawPhone = String(req.body.phone || req.body.phone_number || "").trim();
  const normalizedPhone = normalizePhone(rawPhone);

  if (!normalizedPhone || normalizedPhone.length < 10) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid mobile number.",
    });
  }

  try {
    const now = Date.now();
    const existing = otpStore.get(normalizedPhone);

    if (existing && existing.cooldownUntil && now < existing.cooldownUntil) {
      const waitSec = Math.ceil((existing.cooldownUntil - now) / 1000);
      return res.status(429).json({
        success: false,
        message: `Please wait ${waitSec}s before requesting another OTP.`,
      });
    }

    // 1. Verify phone number in DB via SP @mode = 'VP'
    const dbUser = await findUserByVerifyPhone(rawPhone);
    if (!dbUser) {
      return res.status(404).json({
        success: false,
        message: "Mobile number is not registered.",
      });
    }

    // 2. Generate 4-digit OTP & send plain WhatsApp message (no template)
    const otpCode = generate4DigitOtp();
    const otpHash = hashOtp(normalizedPhone, otpCode);

    await sendWhatsAppPlainOtp(normalizedPhone, otpCode);

    // 3. Store in Node memory
    otpStore.set(normalizedPhone, {
      otpHash,
      expiresAt: now + OTP_TTL_MS,
      cooldownUntil: now + COOLDOWN_MS,
      attempts: 0,
      dbUser,
    });

    return res.status(200).json({
      success: true,
      message: "4-digit OTP sent to your WhatsApp.",
    });
  } catch (err) {
    console.error("Error in sendWhatsappOtp:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Internal Server Error",
    });
  }
};

// Controller 2: Verify 4-digit OTP & return user
const verifyWhatsappOtp = async (req, res) => {
  const rawPhone = String(req.body.phone || req.body.phone_number || "").trim();
  const normalizedPhone = normalizePhone(rawPhone);
  const cleanOtp = String(req.body.otp || "").trim();

  if (!normalizedPhone || !cleanOtp) {
    return res.status(400).json({
      success: false,
      message: "Mobile number and OTP are required.",
    });
  }

  try {
    const now = Date.now();
    const entry = otpStore.get(normalizedPhone);

    if (!entry) {
      return res.status(400).json({
        success: false,
        message: "OTP not found or expired. Please request a new OTP.",
      });
    }

    if (now > entry.expiresAt) {
      otpStore.delete(normalizedPhone);
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new OTP.",
      });
    }

    if (entry.attempts >= MAX_ATTEMPTS) {
      otpStore.delete(normalizedPhone);
      return res.status(429).json({
        success: false,
        message: "Too many invalid attempts. Please request a new OTP.",
      });
    }

    const expectedHash = hashOtp(normalizedPhone, cleanOtp);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(entry.otpHash, "hex"),
      Buffer.from(expectedHash, "hex")
    );

    if (!isMatch) {
      entry.attempts += 1;
      otpStore.set(normalizedPhone, entry);
      return res.status(400).json({
        success: false,
        message: "Invalid OTP. Please try again.",
      });
    }

    otpStore.delete(normalizedPhone);

    const row = (await findUserByVerifyPhone(rawPhone)) || entry.dbUser;

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      user: {
        id: row.user_code,
        name: row.full_name || "Customer",
        email: "",
        phone: row.phone_number || rawPhone,
        avatar: "",
        memberSince: row.user_code,
        tier: row.membership_tier || "Standard",
        role: "customer",
        totalOrders: Number(row.total_orders) || 0,
        totalSpent: Number(row.total_spent) || 0,
        status: "Active",
      },
    });
  } catch (err) {
    console.error("Error in verifyWhatsappOtp:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Internal Server Error",
    });
  }
};
//Code Added By Pavun On 12-12-2026 

//Code added By Dinesh Gokul On 14-12-2026 
const getPaymentStatuses = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Payment Status','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getPaymentStatuses:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getReturnTypes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Return Type','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getReturnTypes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getDashboardKpiCards = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query("EXEC sp_orders_hdr 'EDC','','','',NULL,0,0,'',0,0,0,0,'','','','','','','','',@company_code,@location_code,'',NULL,'',NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getDashboardKpiCards:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getDashboardMonthlyRevenue = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query("EXEC sp_orders_hdr 'EMR','','','',NULL,0,0,'',0,0,0,0,'','','','','','','','',@company_code,@location_code,'',NULL,'',NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getDashboardMonthlyRevenue:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getDashboardPaymentDistribution = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query("EXEC sp_orders_hdr 'EPMD','','','',NULL,0,0,'',0,0,0,0,'','','','','','','','',@company_code,@location_code,'',NULL,'',NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getDashboardPaymentDistribution:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getDashboardTopSellingProducts = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query("EXEC sp_orders_hdr 'ETSP','','','',NULL,0,0,'',0,0,0,0,'','','','','','','','',@company_code,@location_code,'',NULL,'',NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getDashboardTopSellingProducts:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getDashboardRecentOrders = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query("EXEC sp_orders_hdr 'ERO','','','',NULL,0,0,'',0,0,0,0,'','','','','','','','',@company_code,@location_code,'',NULL,'',NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getDashboardRecentOrders:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getStockLevels = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query("EXEC sp_attribute_Info 'F',@company_code,'Stock Level','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL");

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getStockLevels:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const updateUserTheme = async (req, res) => {
  const { user_code, preferred_theme, company_code, location_code, modified_by } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    await pool
      .request()
      .input("mode", sql.NVarChar, "UT")
      .input("user_code", sql.NVarChar, user_code || "")
      .input("preferred_theme", sql.NVarChar, preferred_theme || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || user_code || "")
      .query(
        "EXEC sp_user_add_info @mode, @user_code, '', '', '', 0, 0, '', @preferred_theme, '', '', @company_code, @location_code, '', NULL, @modified_by, NULL"
      );

    res.status(200).json({ success: true, message: "Theme preference updated successfully" });
  } catch (err) {
    console.error("Error in updateUserTheme:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const getFaqCategories = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'FAQ Category','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getFaqCategories:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getAllFaqs = async (req, res) => {
  const { company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        "EXEC sp_faqs 'A','','','','',0,0,@company_code,@location_code,'',NULL,'',NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getAllFaqs:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const insertFaq = async (req, res) => {
  const {
    faq_category,
    question_text,
    answer_text,
    display_order,
    is_active,
    company_code,
    location_code,
    created_by,
  } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("faq_category", sql.NVarChar, faq_category || "")
      .input("question_text", sql.NVarChar, question_text || "")
      .input("answer_text", sql.NVarChar, answer_text || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("is_active", sql.Bit, is_active ? 1 : 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("created_by", sql.NVarChar, created_by || "ADMIN")
      .query(
        "EXEC sp_faqs 'I','',@faq_category,@question_text,@answer_text,@display_order,@is_active,@company_code,@location_code,@created_by,NULL,'',NULL"
      );

    res.status(200).json({
      success: true,
      message: "FAQ created successfully",
      faq_id: result.recordset?.[0]?.faq_id || "",
    });
  } catch (err) {
    console.error("Error in insertFaq:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const updateFaq = async (req, res) => {
  const {
    faq_id,
    faq_category,
    question_text,
    answer_text,
    display_order,
    is_active,
    company_code,
    location_code,
    modified_by,
  } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    await pool
      .request()
      .input("faq_id", sql.NVarChar, faq_id || "")
      .input("faq_category", sql.NVarChar, faq_category || "")
      .input("question_text", sql.NVarChar, question_text || "")
      .input("answer_text", sql.NVarChar, answer_text || "")
      .input("display_order", sql.Int, Number(display_order) || 1)
      .input("is_active", sql.Bit, is_active ? 1 : 0)
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .input("modified_by", sql.NVarChar, modified_by || "ADMIN")
      .query(
        "EXEC sp_faqs 'U',@faq_id,@faq_category,@question_text,@answer_text,@display_order,@is_active,@company_code,@location_code,'',NULL,@modified_by,NULL"
      );

    res.status(200).json({ success: true, message: "FAQ updated successfully" });
  } catch (err) {
    console.error("Error in updateFaq:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const deleteFaq = async (req, res) => {
  const { faq_id, company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    await pool
      .request()
      .input("faq_id", sql.NVarChar, faq_id || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        "EXEC sp_faqs 'D',@faq_id,'','','',0,0,@company_code,@location_code,'',NULL,'',NULL"
      );

    res.status(200).json({ success: true, message: "FAQ deleted successfully" });
  } catch (err) {
    console.error("Error in deleteFaq:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const searchFaqs = async (req, res) => {
  const { search_text, faq_category, company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("faq_category", sql.NVarChar, faq_category || "")
      .input("search_text", sql.NVarChar, search_text || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        "EXEC sp_faqs 'S','',@faq_category,@search_text,'',0,0,@company_code,@location_code,'',NULL,'',NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in searchFaqs:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const searchStorefrontFaqs = async (req, res) => {
  const { search_text, faq_category, company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("faq_category", sql.NVarChar, faq_category || "")
      .input("search_text", sql.NVarChar, search_text || "")
      .input("company_code", sql.NVarChar, company_code || "")
      .input("location_code", sql.NVarChar, location_code || "")
      .query(
        "EXEC sp_faqs 'SF','',@faq_category,@search_text,'',0,1,@company_code,@location_code,'',NULL,'',NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in searchStorefrontFaqs:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getCodeGeneration = async (req, res) => {
  const { company_code, Screen_Type } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code || "")
      .input("Screen_Type", sql.NVarChar, Screen_Type || "")
      .query(
        "DECLARE @out VARCHAR(100); EXEC sp_numberseries 'CG',@company_code,@Screen_Type,NULL,NULL,0,0,0,'','','Active','','','','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,@out OUTPUT"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getCodeGeneration:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul On 14-12-2026 
//Code Added By SakthiGanesh J On 14-12-2026 
const getState = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'state','','',' ', ' ' ,0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getEcommerceInventoryCards = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "ECI")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(
        `EXEC sp_inventory_summary @mode, 0, '', '', '', '', '', 0, 0, 0, 0, @company_code, @location_code, '', NULL, '', NULL`
      );

    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error("Error fetching ecommerce inventory cards:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By SakthiGanesh J On 14-12-2026 

//Code added By Dinesh Gokul On 15-12-2026 
const getDiscountTypes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Discount Type','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getDiscountTypes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getLoyaltyTiers = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Loyalty Tier','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getLoyaltyTiers:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getCampaignTypes = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'Campaign Type','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error in getCampaignTypes:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
//Code ended By Dinesh Gokul On 15-12-2026 
//Code Added By SakthiGanesh J On 22-12-2026 
const getwarehousedrop = async (req, res) => {
  try {
    await connection.connectToDatabase();

    // Create a new SQL request
    const request = new sql.Request();

    // Add input parameter
    request.input("company_code", sql.NVarChar, req.body.company_code); // Assuming 'company_code' is sent in the request body

    // Execute the stored procedure
    const result = await request.query(
      "EXEC [sp_warehouse_info] 'FW', @company_code, '', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL"
    );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getInventoryTransaction = async (req, res) => {
  const { company_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("company_code", sql.NVarChar, company_code)
      .query(
        "EXEC sp_attribute_Info 'F',@company_code,'InventoryTransacti','','','', '',0,'','', NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL"
      );

    res.json(result.recordset);
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const addInventoryReceiptsheader = async (req, res) => {
  const { company_code, location_code, ReceiptID, DateReceived, Receipt_Type, created_by, modified_by,
    tempstr1, tempstr2, tempstr3, tempstr4, datetime1, datetime2, datetime3, datetime4,

  } = req.body;
  let pool;
  try {
    pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "I") // Insert mode
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("ReceiptID", sql.NVarChar, ReceiptID)
      .input("DateReceived", sql.NVarChar, DateReceived)
      .input("Receipt_Type", sql.NVarChar, Receipt_Type)
      .input("created_by", sql.NVarChar, created_by)
      .input("modified_by", sql.NVarChar, modified_by)
      .input("tempstr1", sql.NVarChar, tempstr1)
      .input("tempstr2", sql.NVarChar, tempstr2)
      .input("tempstr3", sql.NVarChar, tempstr3)
      .input("tempstr4", sql.NVarChar, tempstr4)
      .input("datetime1", sql.NVarChar, datetime1)
      .input("datetime2", sql.NVarChar, datetime2)
      .input("datetime3", sql.NVarChar, datetime3)
      .input("datetime4", sql.NVarChar, datetime4)
      .query(`EXEC sp_InventoryReceipts_hdr @mode,@company_code,@location_code,@ReceiptID,@DateReceived,@Receipt_Type,
          @created_by, @modified_by, NULL, NULL, NULL, NULL, NULL, NULL,NULL,NULL`);
    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const addInventoryReceiptsDetails = async (req, res) => {
  const {
    company_code, location_code, ReceiptID, DateReceived, Warehouse, Supplier, PurchaseOrderID, ItemSNo, ItemCode, ItemName, Serial_No, QuantityReceived, Condition, ReceivedBy, ApprovalStatus, Notes,
    Item_BaseUOM,created_by, modified_by, tempstr1, tempstr2, tempstr3, tempstr4, datetime1, datetime2, datetime3, datetime4 } = req.body;
  let pool;
  try {
    pool = await sql.connect(dbConfig);
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "I") // Insert mode
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("ReceiptID", sql.NVarChar, ReceiptID)
      .input("DateReceived", sql.Date, DateReceived)
      .input("Warehouse", sql.VarChar, Warehouse)
      .input("Supplier", sql.VarChar, Supplier)
      .input("PurchaseOrderID", sql.NVarChar, PurchaseOrderID)
      .input("ItemSNo", sql.BigInt, ItemSNo)
      .input("ItemCode", sql.VarChar, ItemCode)
      .input("ItemName", sql.VarChar, ItemName)
      .input("Serial_No", sql.VarChar, Serial_No)
      .input("QuantityReceived", sql.Int, QuantityReceived)
      .input("Condition", sql.VarChar, Condition)
      .input("ReceivedBy", sql.VarChar, ReceivedBy)
      .input("ApprovalStatus", sql.VarChar, ApprovalStatus)
      .input("Notes", sql.Text, Notes)
      .input("Item_BaseUOM", sql.Text, Item_BaseUOM)
      .input("created_by", sql.VarChar, created_by)
      .input("modified_by", sql.VarChar, modified_by)
      .input("tempstr1", sql.VarChar, tempstr1)
      .input("tempstr2", sql.VarChar, tempstr2)
      .input("tempstr3", sql.VarChar, tempstr3)
      .input("tempstr4", sql.VarChar, tempstr4)
      .input("datetime1", sql.VarChar, datetime1)
      .input("datetime2", sql.VarChar, datetime2)
      .input("datetime3", sql.VarChar, datetime3)
      .input("datetime4", sql.VarChar, datetime4)
      .query(`EXEC sp_InventoryReceipts_Details @mode,@company_code,@location_code,@ReceiptID,@DateReceived,@Warehouse,@Supplier,@PurchaseOrderID,@ItemSNo,@ItemCode,@ItemName,@Serial_No,@QuantityReceived,
        @Condition,@ReceivedBy,@ApprovalStatus,@Notes,@Item_BaseUOM,@created_by,@modified_by,@tempstr1,@tempstr2,@tempstr3,@tempstr4,@datetime1,@datetime2,@datetime3,@datetime4`);
    res.json({ success: true, message: "Data inserted successfully" });
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const inventoryReceiptsDelete = async (req, res) => {
  const { ReceiptID, company_code, location_code } = req.body;
  try {
    const pool = await connection.connectToDatabase();
    await pool.request()
      .input("ReceiptID", ReceiptID)
      .input("company_code", company_code)
      .input("location_code", location_code)
      .query(`EXEC sp_InventoryReceipts_hdr 'D',@company_code,@location_code,@ReceiptID,'','','','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL`)
    res.status(200).json("InventoryReceipts deleted successfully");
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const deleteInventoryReceiptsDetails = async (req, res) => {
  const { ReceiptID, location_code, company_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    await pool.request()
      .input("ReceiptID", ReceiptID)
      .input("company_code", company_code)
      .input("location_code", location_code)
      .query(`EXEC sp_InventoryReceipts_Details 'D',@company_code,@location_code,@ReceiptID,'','','','',0,'','','',0,'','','','','','','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL`);
    res.status(200).json("Inventory Receipt Detail deleted successfully");
  } catch (err) {
    console.error("Error", err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const InventoryReceiptSearchData = async (req, res) => {
  const { company_code, location_code, ReceiptID, DateReceived, Receipt_Type } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "SC")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("ReceiptID", sql.NVarChar, ReceiptID)
      .input("DateReceived", sql.NVarChar, DateReceived)
      .input("Receipt_Type", sql.NVarChar, Receipt_Type)
      .query(`EXEC sp_InventoryReceipts_hdr @mode,@company_code,@location_code,@ReceiptID,@DateReceived,@Receipt_Type,'','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL`);
    if (result.recordset.length > 0) {
      res.status(200).json(result.recordset);
    } else {
      res.status(404).json("Data not found");
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
};

const getInventoryReceiptList = async (req, res) => {
  const { company_code, location_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "L")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(
        `EXEC sp_InventoryReceipts_hdr @mode,@company_code,@location_code,'','','','','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL`
      );

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error in getInventoryReceiptList:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};

const getInventoryReceiptView = async (req, res) => {
  const { company_code, location_code, ReceiptID } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "V")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("ReceiptID", sql.NVarChar, ReceiptID)
      .query(
        `EXEC sp_InventoryReceipts_Details @mode,@company_code,@location_code,@ReceiptID,'','','','',0,'','','',0,'','','','','','','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL`
      );

    const header = result.recordsets?.[0]?.[0] || null;
    const items = result.recordsets?.[1] || [];

    if (!header) {
      return res.status(404).json({ success: false, message: "Receipt not found" });
    }

    res.status(200).json({ success: true, header, items });
  } catch (err) {
    console.error("Error in getInventoryReceiptView:", err);
    res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
  }
};
//Code ended By SakthiGanesh J On 22-12-2026 

module.exports = {
  getCategoriesMaster,
  loginWithEmail,
  refreshTokenHandler,
  logoutUser,
  forgetPassword,
  verifyOtp,
  Passwords,
  brandsInsert,
  brandsUpdate,
  brandsDelete,
  brandsLoopInsert,
  brandsLoopUpdate,
  brandsLoopDelete,
  product_galleryInsert,
  product_galleryUpdate,
  product_galleryDelete,
  product_galleryLoopInsert,
  product_galleryLoopUpdate,
  product_galleryLoopDelete,
  item_add_infoInsert,
  item_add_infoUpdate,
  item_add_infoDelete,
  item_add_infoLoopInsert,
  item_add_infoLoopUpdate,
  item_add_infoLoopDelete,
  userRegister,
  product_highlightsInsert, 
  product_highlightsUpdate, 
  product_highlightsDelete,
  product_highlightsLoopInsert, 
  product_highlightsLoopUpdate, 
  product_highlightsLoopDelete,
  product_specificationsInsert, 
  product_specificationsUpdate, 
  product_specificationsDelete,
  product_specificationsLoopInsert, 
  product_specificationsLoopUpdate, 
  product_specificationsLoopDelete,
  product_colorsInsert, 
  product_colorsUpdate, 
  product_colorsDelete,
  product_colorsLoopInsert, 
  product_colorsLoopUpdate, 
  product_colorsLoopDelete,
  product_variantsInsert, 
  product_variantsUpdate, 
  product_variantsDelete,
  product_variantsLoopInsert, 
  product_variantsLoopUpdate, 
  product_variantsLoopDelete,
  cart_itemsInsert, 
  cart_itemsUpdate, 
  cart_itemsDelete,
  cart_itemsLoopInsert, 
  cart_itemsLoopUpdate, 
  cart_itemsLoopDelete,
  compare_itemsInsert, 
  compare_itemsUpdate, 
  compare_itemsDelete,
  compare_itemsLoopInsert, 
  compare_itemsLoopUpdate, 
  compare_itemsLoopDelete,
  user_recent_searchesInsert,
  user_recent_searchesUpdate,
  user_recent_searchesDelete,
  getUserRecentSearches,
  subcategoriesInsert, 
  subcategoriesUpdate, 
  subcategoriesDelete,
  subcategoriesLoopInsert, 
  subcategoriesLoopUpdate, 
  subcategoriesLoopDelete,
  categoryInsert,
  categoryUpdate,
  categoryDelete,
  categoryGetAll,
  getCountry,
  searchBrands,
  categorySearch,
  userCustomerCreateLink,
  getUserCustomerDetails,
  getCategoriesCodeName,
  getStatus,
  getuom,
  getourbrand,
  getItemGroupCode,
  searchSubcategories,
  getSubCategoriesCodeName,
  getBrandName,
  gettaxitemsales,
  getotherpurtax,
  getothersalestax,
  gettaxitempur,
  productInsert,
  productUpdate,
  productDelete,
  searchProductGallery,
  searchProductSpecifications,
  getItemCode,
  searchProductHighlights,
  searchProductVariants,
  getMeasurementType,
  searchProductColors,
  productWishlistInsert,
  productWishlistDelete,
  orders_hdrInsert, 
  orders_hdrUpdate,
  orders_hdrDelete,
  orders_hdrLoopInsert, 
  orders_hdrLoopUpdate, 
  orders_hdrLoopDelete,
  order_detailsInsert, 
  order_detailsUpdate, 
  order_detailsDelete,
  order_detailsLoopInsert, 
  order_detailsLoopUpdate, 
  order_detailsLoopDelete,
  order_tracking_stepsInsert, 
  order_tracking_stepsUpdate, 
  order_tracking_stepsDelete,
  order_tracking_stepsLoopInsert, 
  order_tracking_stepsLoopUpdate, 
  order_tracking_stepsLoopDelete,
  delivery_carriersInsert, 
  delivery_carriersUpdate, 
  delivery_carriersDelete,
  delivery_carriersLoopInsert, 
  delivery_carriersLoopUpdate, 
  delivery_carriersLoopDelete,
  serviceable_pincodesInsert, 
  serviceable_pincodesUpdate, 
  serviceable_pincodesDelete,
  serviceable_pincodesLoopInsert, 
  serviceable_pincodesLoopUpdate, 
  serviceable_pincodesLoopDelete,
  hero_bannersInsert, 
  hero_bannersUpdate, 
  hero_bannersDelete,
  hero_bannersLoopInsert, 
  hero_bannersLoopUpdate, 
  hero_bannersLoopDelete,
  store_settingsInsert, 
  store_settingsUpdate, 
  store_settingsDelete,
  store_settingsLoopInsert, 
  store_settingsLoopUpdate, 
  store_settingsLoopDelete,
  getHeroBanners,
  getProductWishlist,
  notification_masterInsert, 
  notification_masterUpdate, 
  notification_masterDelete,
  notification_transactionInsert, 
  notification_transactionUpdate, 
  notification_transactionDelete,
  offer_campaignsInsert, 
  offer_campaignsUpdate, 
  offer_campaignsDelete,
  offer_campaignsLoopInsert, 
  offer_campaignsLoopUpdate, 
  offer_campaignsLoopDelete,
  couponsInsert, 
  couponsUpdate, 
  couponsDelete,
  couponsLoopInsert, 
  couponsLoopUpdate, 
  couponsLoopDelete,
  payment_transactionsInsert, 
  payment_transactionsUpdate, 
  payment_transactionsDelete,
  return_requestsInsert, 
  return_requestsUpdate, 
  return_requestsDelete,
  return_requestsLoopInsert,
  return_requestsLoopUpdate,
  return_requestsLoopDelete,
  offer_campaignsGet,
  store_settingsGet,
  productSearch,
  searchProductColors,
  cartGetAll,
  cartInsert,
  cartUpdate,
  cartDelete,
  productStorefrontGetAll,
  couponsGetAll,
  delivery_carriersGetAll,
  notification_masterGetAll,
  serviceable_pincodesGetAll,
  customerdeleteData,
  setDefaultCustomerAddress,
  getusercompany,
  productBestSellersGetAll,
  productNewArrivalsGetAll,
  user_add_infoUpdate,
  ordersCreate,
  ordersCalculateSummary,
  couponsSuggestedGetAll,
  ordersGetAll,
  ordersUpdateStatus,
  userAddInfoGetAll,
  announcementBarGetAll,
  announcementBarInsert,
  announcementBarUpdate,
  announcementBarDelete,
  footerMenuSectionGetAll,
  footerMenuSectionInsert,
  footerMenuSectionUpdate,
  footerMenuSectionDelete,
  footerMenuItemGetAll,
  footerMenuItemInsert,
  footerMenuItemUpdate,
  footerMenuItemDelete,
  footerTrustPillarGetAll,
  footerTrustPillarInsert,
  footerTrustPillarUpdate,
  footerTrustPillarDelete,
  getAuthorizedBrands,
  VAGetAll,
  getAnnouncementType,
  getLinkRoute,
  validCouponDropdown,
  searchAnnouncement,
  searchFooterMenuSection,
  getFooterMenuSection,
  getNavigationType,
  searchFooterMenuItem,
  footerMenuItem,
  getIconName,
  getFooterTrustPillar,
  footerTrustPillar,
  product_reviewsInsert, 
  product_reviewsUpdate, 
  product_reviewsDelete,
  product_reviewsLoopInsert, 
  product_reviewsLoopUpdate, 
  product_reviewsLoopDelete,
  getReturnReasons,
  return_requestsSearch,
  product_reviewsGetByProduct,
  inventoryItemStock,
  order_tracking_stepsGetAll,
  getOrderStatus,
  ordersSearch,
  return_requestsGetAll,
  product_reviewsGetAll,
  product_reviewsRatingSummary,
  getProductListingCategories,
  getProductsByBrand,
  product_reviewsRatingFilter,
  getInventoryToggleFilter,
  getProductPriceFilter,
  getProductsByCategory,
  EcommerceCustomer,
  updateECMembershipTier,
  searchEcommerceCustomer,
  getUserTrendingSearches,
  getReturnStatus,
  payment_transactionsGetAll,
  payment_transactionsSearch,
  getNotificationTypes,
  sendWhatsappOtp,
  verifyWhatsappOtp,
  notification_transactionGetAll,
  notification_transactionMarkRead,
  notification_transactionMarkAllRead,
  getNotifyOrderCodes,
  getNotifyShippingCodes,
  getNotifyPaymentCodes,
  getNotifyReturnCodes,
  getNotifyOfferCodes,
  getNotifyPriceDropCodes,
  getNotifyStockCodes,
  getState,
  getEcommerceInventoryCards,
  getPaymentStatuses,
  getReturnTypes,
  getDashboardKpiCards,
  getDashboardMonthlyRevenue,
  getDashboardPaymentDistribution,
  getDashboardTopSellingProducts,
  getDashboardRecentOrders,
  getStockLevels,
  updateUserTheme,
  getFaqCategories,
  getAllFaqs,
  insertFaq,
  updateFaq,
  deleteFaq,
  searchFaqs,
  searchStorefrontFaqs,
  getCodeGeneration,
  getDiscountTypes,
  getLoyaltyTiers,
  getCampaignTypes,
  View_all_product,
  getwarehousedrop,
  getInventoryTransaction,
  addInventoryReceiptsheader,
  addInventoryReceiptsDetails,
  inventoryReceiptsDelete,
  deleteInventoryReceiptsDetails,
  InventoryReceiptSearchData,
  getInventoryReceiptList,
  getInventoryReceiptView

};