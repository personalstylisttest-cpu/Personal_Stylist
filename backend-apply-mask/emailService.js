const nodemailer = require('nodemailer');
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// POST /send-welcome-email
app.post('/send-welcome-email', async (req, res) => {
  const { to } = req.body;
  if (!to) {
    return res.status(400).json({ success: false, error: 'Missing recipient email' });
  }

  // Use your Gmail app password here
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'personalstylisttest@gmail.com',
      pass: 'vnsv kzvd uadm thye' // <-- Provided Gmail app password
    }
  });

  const mailOptions = {
    from: 'personalstylisttest@gmail.com',
    to,
    subject: 'Welcome to Personal Stylist!',
    text: `Hi,

  Welcome to Drape.

  You’re now part of a platform that helps you dress better using what you already own, and tells you exactly what to add next, when it actually makes sense.

  Over time, Drape will:
  - Learn your style from your wardrobe
  - Suggest outfits for your day, your weather, and your life
  - Help you shop smarter, not more

  You don’t need to upload everything at once. Start slow. Add pieces as you go. The more Drape understands your wardrobe, the better it works for you.

  We’re just getting started, and you’re early.

  See you inside,
  Team Drape`
  };

  try {
    await transporter.sendMail(mailOptions);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Only start this server if run directly (not imported)
if (require.main === module) {
  const PORT = process.env.EMAIL_PORT || 4001;
  app.listen(PORT, () => {
  });
}

module.exports = app;
