import express from "express";
import Expense from "./models/Expense.js";

const router = express.Router();

// GET all expenses
router.get("/expenses", async (req, res) => {
  const data = await Expense.find().sort({ createdAt: -1 });
  res.json(data);
});

// ADD expense
router.post("/add", async (req, res) => {
  const exp = new Expense(req.body);
  await exp.save();
  res.json(exp);
});

// DELETE expense
router.delete("/delete/:id", async (req, res) => {
  await Expense.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

// CLEAR all
router.delete("/clear", async (req, res) => {
  await Expense.deleteMany({});
  res.json({ success: true });
});

// EDIT expense
router.put("/edit/:id", async (req, res) => {
  const updated = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(updated);
});

export default router;
