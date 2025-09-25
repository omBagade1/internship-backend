const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const DATA_PATH = path.join(__dirname, 'internships.json');
let internships = [];
try {
  internships = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
} catch (e) {
  console.error('Failed to load internships.json', e);
  process.exit(1);
}

function normalizeArray(arr) {
  return arr.map(s => s.trim().toLowerCase()).filter(Boolean);
}

app.get('/', (req, res) => {
  res.send('API is running');
});

app.post('/recommend', (req, res) => {
  try {
    const { education, skills, location } = req.body;

    // Normalize student skills
    let studentSkills = [];
    if (Array.isArray(skills)) studentSkills = skills;
    else if (typeof skills === 'string') {
      studentSkills = skills.split(',').map(s => s.trim());
    }
    studentSkills = normalizeArray(studentSkills);

    const studentLocation = (location || '').trim().toLowerCase();

    const scored = internships.map(intern => {
      const internSkills = normalizeArray(intern.skills || []);
      let score = 0;

      // Skill matching
      const matchingSkills = internSkills.filter(s => studentSkills.includes(s));
      score += matchingSkills.length * 10;

      // Location matching (fuzzy)
      if (
        studentLocation &&
        intern.location &&
        intern.location.toLowerCase().includes(studentLocation)
      ) {
        score += 20;
      }

      // Education matching (optional)
      if (
        education &&
        intern.education &&
        intern.education.toLowerCase() === education.toLowerCase()
      ) {
        score += 15;
      }

      const maxPossible = internSkills.length * 10 + 35; // skills + location + education
      const matchPercent =
        maxPossible > 0 ? Math.round((score / maxPossible) * 100) : 0;

      return { ...intern, score, matchPercent, matchingSkills };
    });

    // Sort with tie-breaker randomness
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.matchPercent !== a.matchPercent)
        return b.matchPercent - a.matchPercent;
      return Math.random() - 0.5;
    });

    // Pick random 5 from top 15 for variety
    const topCandidates = scored.slice(0, 15);
    const recommendations = topCandidates
      .sort(() => Math.random() - 0.5)
      .slice(0, 5);

    res.json({ recommendations });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
