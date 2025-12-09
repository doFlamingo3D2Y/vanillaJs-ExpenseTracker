import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema({
    description: String,
    amount: Number,
    date: String,
});

export const Expense = mongoose.model("Expense", expenseSchema);
