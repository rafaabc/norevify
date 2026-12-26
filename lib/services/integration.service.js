'use strict';

const userModel = require('../models/user.model');
const expensesService = require('./expenses.service');

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function makeError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getMonthlyTotal(month) {
  // getSummary without a month silently returns the whole year, so validate here.
  if (!MONTH_PATTERN.test(month ?? '')) throw makeError(400, 'month must be in YYYY-MM format');
  if (month > new Date().toISOString().slice(0, 7))
    throw makeError(400, 'month cannot be in the future');

  // The user is fixed server-side (never from the request). Check it exists before
  // querying: a wrong id must fail loudly, not report a total of 0.
  const userId = process.env.INTEGRATION_USER_ID;
  const user = userId ? await userModel.findById(userId) : null;
  if (!user) throw new Error('INTEGRATION_USER_ID does not match a user');

  const [year, monthNumber] = month.split('-');
  const { total } = await expensesService.getSummary(userId, { year, month: monthNumber });

  return { month, total, currency: user.currency };
}

module.exports = { getMonthlyTotal };
