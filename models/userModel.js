const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

// Ensure data directory and file exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]', 'utf-8');

const readUsers = () => JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
const writeUsers = (users) => fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');

const User = {
  findOne(query) {
    const [key, val] = Object.entries(query)[0];
    return readUsers().find((u) => u[key] === val) || null;
  },

  findById(id) {
    return readUsers().find((u) => u.id === id) || null;
  },

  create({ email, password, credits = 20 }) {
    const users = readUsers();
    if (users.find((u) => u.email === email)) return null; // duplicate guard
    const user = {
      id: crypto.randomUUID(),
      email,
      password,
      credits,
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    writeUsers(users);
    return user;
  },

  updateCredits(id, credits) {
    const users = readUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    users[idx].credits = credits;
    writeUsers(users);
    return users[idx];
  },
};

module.exports = User;
