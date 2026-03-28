const express = require('express');
const router = express.Router();
const imageGeneratorController = require('../controllers/imageGeneratorController');
const { authenticate } = require('../middleware/auth');

const validatePrompt = (req, res, next) => {
  if (typeof req.body.prompt !== 'string') {
    return res.status(400).json({ error: 'El prompt debe ser un texto' });
  }
  next();
};

router.post('/generador-imagen', authenticate, validatePrompt, imageGeneratorController.generateImage);

module.exports = router;

