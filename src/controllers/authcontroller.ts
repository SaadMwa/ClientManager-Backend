import type { Response, Request } from "express";
import bcrypt from "bcrypt";
import User from "../models/user.js";
import { generateTokens } from "../utilities/generatetokens.js";

const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" as const : "lax" as const,
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

export const testAuthFunction = async (_req: Request, res: Response) => {
  res.json({
    message: "Auth controller function is working",
    timestamp: new Date().toISOString(),
  });
};

export const registerUser = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters long" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const newUser = await User.create({ name, email, password: hashedPassword });
    const userWithoutPassword = await User.findById(newUser._id).select("-password");

    return res
      .status(201)
      .json({ message: "User registered successfully", user: userWithoutPassword });
  } catch (error: any) {
    console.error("Registration error", error);
    if (error?.code === 11000) {
      return res.status(400).json({ message: "User already exists" });
    }
    if (error?.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const LoginUser = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = generateTokens(user._id.toString());
    if (!token) {
      return res.status(500).json({ message: "Token generation failed" });
    }

    res.cookie("token", token, getAuthCookieOptions());

    const userWithoutPassword = await User.findById(user._id).select("-password");
    return res.status(200).json({
      message: "Logged in successfully",
      user: userWithoutPassword,
    });
  } catch (error) {
    console.error("Login error", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getMe = async (req: any, res: any) => {
  try {
    const user = await User.findById(req.user?.id).select("id email name");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const updateProfile = async (req: Request, res: Response) => {
  const name = req.body?.name;
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ message: "Name must be between 2 and 80 characters" });
  }
  if (!req.user?.id) return res.status(401).json({ message: "Not authorized" });

  try {
    const user = await User.findOneAndUpdate(
      { _id: req.user.id },
      { $set: { name: name.trim() } },
      { new: true, runValidators: true }
    ).select("id name email");

    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json({ id: user.id, name: user.name, email: user.email });
  } catch (error) {
    console.error("Profile update error", error);
    return res.status(500).json({ message: "Profile update failed" });
  }
};

export const changePassword = async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== "string" || !currentPassword) {
    return res.status(400).json({ message: "Current password is required" });
  }
  if (
    typeof newPassword !== "string" ||
    newPassword.length < 6 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  ) {
    return res.status(400).json({ message: "New password must be at least 6 characters and no more than 72 bytes" });
  }
  if (!req.user?.id) return res.status(401).json({ message: "Not authorized" });

  try {
    const user = await User.findById(req.user.id).select("+password");
    if (!user) return res.status(404).json({ message: "User not found" });

    const currentMatches = await bcrypt.compare(currentPassword, user.password);
    if (!currentMatches) return res.status(400).json({ message: "Current password is incorrect" });

    const samePassword = await bcrypt.compare(newPassword, user.password);
    if (samePassword) return res.status(400).json({ message: "Choose a different new password" });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Password change error", error);
    return res.status(500).json({ message: "Password change failed" });
  }
};

export const logout = async (_req: Request, res: Response) => {
  try {
    const { maxAge: _maxAge, ...clearCookieOptions } = getAuthCookieOptions();
    res.clearCookie("token", clearCookieOptions);
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Logout failed" });
  }
};
