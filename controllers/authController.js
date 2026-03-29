const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const safeUser = (user) => ({ id: user.id, email: user.email, credits: user.credits });

exports.register = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son requeridos' });
  }
  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Formato de email inválido' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'La contraseña debe tener mínimo 8 caracteres' });
  }

  if (await User.findOne({ email })) {
    return res.status(409).json({ error: 'El email ya está registrado' });
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ email, password: hashedPassword, credits: 20 });

  const token = signToken(user.id);
  return res.status(201).json({ token, user: safeUser(user) });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son requeridos' });
  }

  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    // Mismo mensaje para no revelar si el email existe
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const token = signToken(user.id);
  return res.json({ token, user: safeUser(user) });
};

exports.me = async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  return res.json({ user: safeUser(user) });
};

exports.getMe = exports.me;
