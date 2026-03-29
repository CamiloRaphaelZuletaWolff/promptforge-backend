const crypto = require('crypto');
const { saveGeneration, getGenerationsByUser } = require('../db');

const ImageGeneration = {
  async save({ userId, prompt, imageUrl }) {
    const id = crypto.randomUUID();
    await saveGeneration({ id, userId, prompt, imageUrl });
    return id;
  },

  getByUser(userId, limit = 20) {
    return getGenerationsByUser(userId, limit); // Promise
  },
};

module.exports = ImageGeneration;
