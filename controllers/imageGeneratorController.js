const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { GoogleGenAI } = require('@google/genai');
const User = require('../models/userModel');
const { saveGeneration } = require('../db');

const IMAGE_DIR = path.join(process.cwd(), 'public', 'images');

// Ensure public/images directory exists at startup
if (!fs.existsSync(IMAGE_DIR)) fs.mkdirSync(IMAGE_DIR, { recursive: true });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const buildPrompt = (userPrompt) =>
  `You are an expert graphic designer creating premium thumbnails for a professional online learning platform.
Create a highly engaging, modern, and clean illustration that visually represents the following course description and title:

${userPrompt}

Follow these strict style guidelines:
- Style: Modern 3D isometric illustration (or flat modern vector art).
- Vibe: Professional, inspiring, and corporate yet accessible.
- Lighting: Soft studio lighting with clean shadows.
- Background: Minimalist and uncluttered solid color or smooth gradient background.
- Composition: Centered main subject with breathing room (negative space) around the edges.
- CRITICAL RULE: DO NOT include any text, letters, numbers, or words in the image.`;

exports.generateImage = async (req, res) => {
  const prompt = (req.body.prompt || '').trim();
  const userId = req.userId;

  if (!prompt) {
    return res.status(400).json({ error: 'El texto (prompt) es requerido' });
  }
  if (prompt.length > 1000) {
    return res.status(400).json({ error: 'El prompt no puede superar los 1000 caracteres' });
  }

  // ── Credit check ─────────────────────────────────────────────────────────
  const credits = User.getCredits(userId);
  if (credits === null) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }
  if (credits < 1) {
    return res.status(402).json({ error: 'Créditos insuficientes. Adquiere más créditos para continuar.' });
  }

  const imageId = crypto.randomUUID();
  const filename = `${imageId}.png`;
  const imagePath = path.join(IMAGE_DIR, filename);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: buildPrompt(prompt),
      config: {
        imageSize: '2K',
        responseModalities: ['IMAGE'],
        aspectRatio: '16:9',
      },
    });

    const parts = response.candidates?.[0]?.content?.parts;
    const imagePart = parts?.find((p) => p.inlineData);

    if (!imagePart) {
      return res.status(500).json({ error: 'La IA no devolvió ninguna imagen' });
    }

    const imageBuffer = Buffer.from(imagePart.inlineData.data, 'base64');
    fs.writeFileSync(imagePath, imageBuffer);

    const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    const imageUrl = `${baseUrl}/public/images/${filename}`;

    // ── Deduct credit + persist generation record (atomic-ish) ─────────────
    const deducted = User.deductCredits(userId);
    if (!deducted) {
      // Race condition: credits ran out between check and deduction
      fs.unlinkSync(imagePath);
      return res.status(402).json({ error: 'Créditos insuficientes. Adquiere más créditos para continuar.' });
    }

    saveGeneration({ id: imageId, userId, prompt, imageUrl });

    const remainingCredits = User.getCredits(userId);
    return res.json({ image_url: imageUrl, credits_remaining: remainingCredits });

  } catch (error) {
    console.error('[generateImage]', error?.message || error);
    if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    return res.status(500).json({ error: 'Error al generar la imagen. Inténtalo de nuevo.' });
  }
};