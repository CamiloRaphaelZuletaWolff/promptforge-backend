const crypto = require('crypto');
const {
  getUserById,
  getUserByEmail,
  createUser: dbCreateUser,
  getUserCredits,
  deductCredits,
} = require('../db');

const User = {
  findOne({ email }) {
    return getUserByEmail(email);
  },

  findById(id) {
    return getUserById(id);
  },

  create({ email, password, credits = 20 }) {
    if (getUserByEmail(email)) return null; // duplicate guard
    const id = crypto.randomUUID();
    dbCreateUser({ id, email, password, credits });
    return getUserById(id);
  },

  getCredits(userId) {
    return getUserCredits(userId);
  },

  deductCredits(userId, amount = 1) {
    const result = deductCredits(userId, amount);
    // changes === 0 means the user didn't have enough credits
    return result.changes > 0;
  },
};

module.exports = User;
