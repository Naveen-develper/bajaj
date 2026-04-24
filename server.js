const express = require('express');
const cors = require('cors');
const path = require('path');
const { analyzeHierarchies } = require('./lib/graph-engine');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// UPDATE THESE with your actual details
const MY_INFO = {
  userId: 'naveensampath_24042004',
  emailId: 'naveen@srm.edu.in',
  rollNumber: 'RA2211003011234'
};

app.post('/bfhl', (req, res) => {
  try {
    let { data } = req.body;
    if (!data) return res.status(400).json({ error: 'Missing "data" in request body' });
    res.json(analyzeHierarchies(data, MY_INFO));
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ error: err.message });
  }
});

app.get('{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
