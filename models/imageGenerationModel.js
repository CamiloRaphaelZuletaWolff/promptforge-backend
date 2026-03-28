const crypto = require('crypto');
const { saveGeneration, getGenerationsByUser } = require('../db');

const ImageGeneration = {
  save({ userId, prompt, imageUrl }) {
    const id = crypto.randomUUID();
    saveGeneration({ id, userId, prompt, imageUrl });
    return id;
  },

  getByUser(userId, limit = 20) {
    return getGenerationsByUser(userId, limit);
  },
};

module.exports = ImageGeneration;
