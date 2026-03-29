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
    return getUserByEmail(email); // Promise
  },

  findById(id) {
    return getUserById(id); // Promise
  },

  async create({ email, password, credits = 20 }) {
    if (await getUserByEmail(email)) return null; // duplicate guard
    const id = crypto.randomUUID();
    await dbCreateUser({ id, email, password, credits });
    return getUserById(id);
  },

  getCredits(userId) {
    return getUserCredits(userId); // Promise
  },

  // Returns Promise<boolean> — true if deduction succeeded
  deductCredits(userId, amount = 1) {
    return deductCredits(userId, amount);
  },
};

module.exports = User;
