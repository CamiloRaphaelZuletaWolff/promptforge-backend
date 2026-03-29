const crypto = require('crypto');
const { GoogleGenAI } = require('@google/genai');
const User = require('../models/userModel');
const { saveGeneration } = require('../db');
const { uploadImage } = require('../services/s3Service');

// Allowlist of aspect ratios supported by the Gemini image API
const VALID_ASPECT_RATIOS = new Set(['16:9', '1:1', '9:16', '4:3', '3:4']);

const ai = new GoogleGenAI({ apiKey: "AIzaSyD7U9thOb8qTNKvr5-nEJLGoYVYAVSiHFo" });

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
  const aspectRatio = VALID_ASPECT_RATIOS.has(req.body.aspectRatio)
    ? req.body.aspectRatio
    : '16:9';
  const userId = req.userId;

  if (!prompt) {
    return res.status(400).json({ error: 'El texto (prompt) es requerido' });
  }
  if (prompt.length > 1000) {
    return res.status(400).json({ error: 'El prompt no puede superar los 1000 caracteres' });
  }

  // ── Credit check ─────────────────────────────────────────────────────────
  const credits = await User.getCredits(userId);
  if (credits === null) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }
  if (credits < 1) {
    return res.status(402).json({ error: 'Créditos insuficientes. Adquiere más créditos para continuar.' });
  }

  const imageId = crypto.randomUUID();
  const s3Key = `images/${imageId}.png`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: buildPrompt(prompt),
      config: {
        imageSize: '2K',
        responseModalities: ['IMAGE'],
        aspectRatio,
      },
    });

    const parts = response.candidates?.[0]?.content?.parts;
    const imagePart = parts?.find((p) => p.inlineData);

    if (!imagePart) {
      return res.status(500).json({ error: 'La IA no devolvió ninguna imagen' });
    }

    const imageBuffer = Buffer.from(imagePart.inlineData.data, 'base64');

    // ── Upload to S3 (replaces local disk write) ──────────────────────────
    const imageUrl = await uploadImage(imageBuffer, s3Key);

    // ── Deduct credit atomically (WHERE credits >= 1 prevents race condition)
    const deducted = await User.deductCredits(userId);
    if (!deducted) {
      // Credits ran out between initial check and deduction — no rollback needed (nothing on disk)
      return res.status(402).json({ error: 'Créditos insuficientes. Adquiere más créditos para continuar.' });
    }

    await saveGeneration({ id: imageId, userId, prompt, imageUrl });

    const remainingCredits = await User.getCredits(userId);
    return res.json({ image_url: imageUrl, credits_remaining: remainingCredits });

  } catch (error) {
    console.error('[generateImage]', error?.message || error);
    return res.status(500).json({ error: 'Error al generar la imagen. Inténtalo de nuevo.' });
  }
};