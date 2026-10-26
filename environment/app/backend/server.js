const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory data store. Kept intentionally simple since the app only
// needs to survive a single server process lifetime for this exercise.
let boxes = [];
let nextBoxId = 1;
let nextItemId = 1;

function findBox(id) {
  return boxes.find((b) => b.id === id) || null;
}

function enrichBox(box) {
  let currentWeight = 0;
  let totalValue = 0;
  box.items.forEach((item) => {
    currentWeight += item.weight;
    if (!item.removed) {
      totalValue += Math.floor(item.price * 100) / 100;
    }
  });
  return {
    ...box,
    currentWeight: Math.round(currentWeight * 100) / 100,
    totalValue: Math.round(totalValue * 100) / 100,
    items: box.items.filter((i) => !i.removed)
  };
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/boxes', (req, res) => {
  res.json(boxes.map(enrichBox));
});

app.post('/api/boxes', (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const weightLimit = Number(req.body.weightLimit);
  if (!name || !Number.isFinite(weightLimit) || weightLimit <= 0) {
    return res.status(400).json({ error: 'name and a positive weight limit are required' });
  }
  const newBox = { id: nextBoxId++, name, weightLimit, items: [] };
  boxes.push(newBox);
  res.status(201).json(enrichBox(newBox));
});

app.delete('/api/boxes/:id', (req, res) => {
  const id = req.params.id;
  const index = boxes.findIndex((b) => b.id === id);
  if (index === -1) {
    return res.status(404).json({ error: `no box with id ${id}` });
  }
  boxes.splice(index, 1);
  res.status(200).json({ deleted: true, id });
});

app.post('/api/boxes/:id/items', (req, res) => {
  const id = Number(req.params.id);
  const box = findBox(id);
  if (!box) {
    return res.status(404).json({ error: `no box with id ${id}` });
  }
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const weight = Number(req.body.weight);
  const price = Number(req.body.price);
  if (!name || !Number.isFinite(weight) || weight <= 0 || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ error: 'name, a positive weight, and a non-negative price are required' });
  }

  const currentWeight = box.items.filter((i) => !i.removed).reduce((sum, i) => sum + i.weight, 0);
  if (currentWeight + weight >= box.weightLimit) {
    return res.status(400).json({ error: 'this item would exceed the box weight limit' });
  }

  const newItem = { id: nextItemId++, name, weight, price, removed: false };
  box.items.push(newItem);
  res.status(201).json(enrichBox(box));
});

app.delete('/api/boxes/:boxId/items/:itemId', (req, res) => {
  const boxId = Number(req.params.boxId);
  const itemId = Number(req.params.itemId);
  const box = findBox(boxId);
  if (!box) {
    return res.status(404).json({ error: `no box with id ${boxId}` });
  }
  const item = box.items.find((i) => i.id === itemId);
  if (!item) {
    return res.status(404).json({ error: `no item with id ${itemId}` });
  }
  item.removed = true;
  res.status(200).json(enrichBox(box));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Packerr backend listening on port ${PORT}`);
});

module.exports = app;
