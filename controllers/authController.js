import sgMail from "@sendgrid/mail";
import User from "../models/User.js";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";

dotenv.config();

// Set SendGrid API key
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

// OTP generator
const generateOTP = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

// ==============================
// 🔹 SEND OTP (Signup + Login)
// ==============================
export const sendOtp = async (req, res) => {
  try {
    const { email, name } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    let user = await User.findOne({ email });

    // ==============================
    // 🔹 SIGNUP FLOW (name provided)
    // ==============================
    if (name) {
      if (user) {
        return res.status(400).json({
          message: "Account already exists. Please login.",
        });
      }

      user = new User({
        name,
        email,
      });
    }

    // ==============================
    // 🔹 LOGIN FLOW (no name provided)
    // ==============================
    if (!name) {
      if (!user) {
        return res.status(400).json({
          message: "Account not found. Please create account first.",
        });
      }
    }

    // Generate OTP
    const otp = generateOTP();

    user.otp = otp;
    user.otpExpiry = Date.now() + 5 * 60 * 1000; // 5 minutes

  

  const msg = {
  from: `"Career Buddy AI" <${process.env.EMAIL_USER}>`,
  to: email,
  subject: "Your Secure Login OTP - Career Buddy",
  html: `
  <div style="font-family: Arial, sans-serif; background:#f4f6f8; padding:40px;">
    <div style="max-width:600px; margin:auto; background:white; padding:30px; border-radius:10px; box-shadow:0 5px 20px rgba(0,0,0,0.1);">
      
      <h2 style="color:#4f46e5; text-align:center;">Career Buddy AI</h2>
      
      <p style="font-size:16px; color:#333;">
        Hello ${name || "User"},
      </p>

      <p style="font-size:16px; color:#555;">
        Your One-Time Password (OTP) for secure authentication is:
      </p>

      <div style="text-align:center; margin:30px 0;">
        <span style="font-size:32px; letter-spacing:5px; font-weight:bold; color:#111;">
          ${otp}
        </span>
      </div>

      <p style="font-size:14px; color:#777;">
        This OTP will expire in <strong>5 minutes</strong>.
      </p>

      <hr style="margin:30px 0;" />

      <p style="font-size:12px; color:#999; text-align:center;">
        If you did not request this code, please ignore this email.
        <br/>
        © ${new Date().getFullYear()} Career Buddy AI. All rights reserved.
      </p>

    </div>
  </div>
  `,
};

   try {
     // Send email (do not block API)
  sgMail.send(msg).catch((error) => {
  console.error("SendGrid Error:", error);
});

// Save OTP in database
await user.save();

return res.json({ message: "OTP sent successfully" });

    } catch (mailError) {
      console.error("SendGrid Error:", mailError);
      return res.status(500).json({ message: "Failed to send OTP" });
    }

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// ==============================
// 🔹 VERIFY OTP
// ==============================
export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    if (user.otp !== otp) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    if (user.otpExpiry < Date.now()) {
      return res.status(400).json({ message: "OTP expired" });
    }

    // Clear OTP after verification
    user.otp = null;
    user.otpExpiry = null;
    await user.save();

    // Create JWT
    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        name: user.name,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "OTP verification failed" });
  }
};