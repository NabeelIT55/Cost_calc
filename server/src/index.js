import express from 'express';
import cors from 'cors';
import { query } from './db.js';

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/costs', async (_req, res) => {
  const result = await query('SELECT * FROM costs ORDER BY updated_at DESC');
  res.json(result.rows);
});

app.post('/api/costs', async (req, res) => {
  const { name, amount, currency = 'USD', notes = '' } = req.body;
  const inserted = await query(
    `INSERT INTO costs (name, amount, currency, notes)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [name, amount, currency, notes]
  );

  await query(
    `INSERT INTO cost_history (cost_id, name, amount, currency, notes, change_type)
     VALUES ($1, $2, $3, $4, $5, 'created')`,
    [inserted.rows[0].id, name, amount, currency, notes]
  );

  res.status(201).json(inserted.rows[0]);
});

app.put('/api/costs/:id', async (req, res) => {
  const { id } = req.params;
  const { name, amount, currency = 'USD', notes = '' } = req.body;
  const updated = await query(
    `UPDATE costs
       SET name = $1,
           amount = $2,
           currency = $3,
           notes = $4,
           updated_at = NOW()
     WHERE id = $5
     RETURNING *`,
    [name, amount, currency, notes, id]
  );

  if (!updated.rowCount) {
    return res.status(404).json({ message: 'Cost not found' });
  }

  await query(
    `INSERT INTO cost_history (cost_id, name, amount, currency, notes, change_type)
     VALUES ($1, $2, $3, $4, $5, 'updated')`,
    [id, name, amount, currency, notes]
  );

  return res.json(updated.rows[0]);
});

app.get('/api/costs/:id/history', async (req, res) => {
  const result = await query(
    'SELECT * FROM cost_history WHERE cost_id = $1 ORDER BY changed_at DESC',
    [req.params.id]
  );

  res.json(result.rows);
});

app.get('/api/groups', async (_req, res) => {
  const groups = await query('SELECT * FROM cost_groups ORDER BY updated_at DESC');

  const mapped = await Promise.all(
    groups.rows.map(async (group) => {
      const items = await query(
        `SELECT gi.id, gi.quantity, c.id AS cost_id, c.name, c.amount, c.currency
         FROM group_items gi
         JOIN costs c ON c.id = gi.cost_id
         WHERE gi.group_id = $1`,
        [group.id]
      );

      const total = items.rows.reduce((sum, item) => sum + Number(item.amount) * Number(item.quantity), 0);
      return { ...group, items: items.rows, total };
    })
  );

  res.json(mapped);
});

app.post('/api/groups', async (req, res) => {
  const { name, description = '' } = req.body;
  const inserted = await query(
    `INSERT INTO cost_groups (name, description)
     VALUES ($1, $2)
     RETURNING *`,
    [name, description]
  );
  res.status(201).json(inserted.rows[0]);
});

app.put('/api/groups/:id', async (req, res) => {
  const { id } = req.params;
  const { name, description = '' } = req.body;

  const updated = await query(
    `UPDATE cost_groups
     SET name = $1,
         description = $2,
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [name, description, id]
  );

  if (!updated.rowCount) {
    return res.status(404).json({ message: 'Group not found' });
  }

  return res.json(updated.rows[0]);
});

app.post('/api/groups/:id/items', async (req, res) => {
  const { id } = req.params;
  const { costId, quantity = 1 } = req.body;

  const inserted = await query(
    `INSERT INTO group_items (group_id, cost_id, quantity)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [id, costId, quantity]
  );

  res.status(201).json(inserted.rows[0]);
});

app.put('/api/groups/:groupId/items/:itemId', async (req, res) => {
  const { groupId, itemId } = req.params;
  const { costId, quantity = 1 } = req.body;

  const updated = await query(
    `UPDATE group_items
     SET cost_id = $1,
         quantity = $2
     WHERE id = $3 AND group_id = $4
     RETURNING *`,
    [costId, quantity, itemId, groupId]
  );

  if (!updated.rowCount) {
    return res.status(404).json({ message: 'Group item not found' });
  }

  return res.json(updated.rows[0]);
});

app.delete('/api/groups/:groupId/items/:itemId', async (req, res) => {
  const { groupId, itemId } = req.params;

  const deleted = await query('DELETE FROM group_items WHERE id = $1 AND group_id = $2 RETURNING *', [itemId, groupId]);

  if (!deleted.rowCount) {
    return res.status(404).json({ message: 'Group item not found' });
  }

  return res.status(204).send();
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error', detail: err.message });
});

app.listen(port, () => {
  console.log(`API listening on ${port}`);
});
