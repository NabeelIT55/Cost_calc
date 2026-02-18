import { useEffect, useMemo, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const blankCost = { name: '', amount: '', currency: 'USD', notes: '' };
const blankGroup = { name: '', description: '' };

async function request(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Request failed');
  }
  if (res.status === 204) return null;
  return res.json();
}

export default function App() {
  const [costs, setCosts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [costForm, setCostForm] = useState(blankCost);
  const [groupForm, setGroupForm] = useState(blankGroup);
  const [editingCostId, setEditingCostId] = useState(null);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [historyByCost, setHistoryByCost] = useState({});
  const [error, setError] = useState('');

  const costLookup = useMemo(() => Object.fromEntries(costs.map((c) => [String(c.id), c])), [costs]);

  async function loadData() {
    setError('');
    try {
      const [costData, groupData] = await Promise.all([request('/costs'), request('/groups')]);
      setCosts(costData);
      setGroups(groupData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function submitCost(e) {
    e.preventDefault();
    const payload = { ...costForm, amount: Number(costForm.amount) };
    try {
      if (editingCostId) {
        await request(`/costs/${editingCostId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await request('/costs', { method: 'POST', body: JSON.stringify(payload) });
      }
      setCostForm(blankCost);
      setEditingCostId(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitGroup(e) {
    e.preventDefault();
    try {
      if (editingGroupId) {
        await request(`/groups/${editingGroupId}`, { method: 'PUT', body: JSON.stringify(groupForm) });
      } else {
        await request('/groups', { method: 'POST', body: JSON.stringify(groupForm) });
      }
      setGroupForm(blankGroup);
      setEditingGroupId(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadHistory(costId) {
    try {
      const data = await request(`/costs/${costId}/history`);
      setHistoryByCost((prev) => ({ ...prev, [costId]: data }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function addItemToGroup(groupId, costId) {
    if (!costId) return;
    try {
      await request(`/groups/${groupId}/items`, {
        method: 'POST',
        body: JSON.stringify({ costId: Number(costId), quantity: 1 }),
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateGroupItem(groupId, item, field, value) {
    try {
      await request(`/groups/${groupId}/items/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          costId: field === 'costId' ? Number(value) : item.cost_id,
          quantity: field === 'quantity' ? Number(value) : Number(item.quantity),
        }),
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteGroupItem(groupId, itemId) {
    try {
      await request(`/groups/${groupId}/items/${itemId}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="page">
      <h1>In-House Cost Calculator</h1>
      {error && <p className="error">{error}</p>}

      <section className="grid two-col">
        <div className="panel">
          <h2>{editingCostId ? 'Edit Cost' : 'Add Cost'}</h2>
          <form onSubmit={submitCost} className="form">
            <input placeholder="Name" value={costForm.name} onChange={(e) => setCostForm({ ...costForm, name: e.target.value })} required />
            <input type="number" step="0.01" min="0" placeholder="Amount" value={costForm.amount} onChange={(e) => setCostForm({ ...costForm, amount: e.target.value })} required />
            <input placeholder="Currency" value={costForm.currency} onChange={(e) => setCostForm({ ...costForm, currency: e.target.value.toUpperCase() })} maxLength={8} required />
            <textarea placeholder="Notes" value={costForm.notes} onChange={(e) => setCostForm({ ...costForm, notes: e.target.value })} />
            <div className="row">
              <button type="submit">{editingCostId ? 'Update Cost' : 'Create Cost'}</button>
              {editingCostId && <button type="button" onClick={() => { setEditingCostId(null); setCostForm(blankCost); }}>Cancel</button>}
            </div>
          </form>
        </div>

        <div className="panel">
          <h2>Cost History</h2>
          <ul className="list">
            {costs.map((cost) => (
              <li key={cost.id}>
                <div className="row between">
                  <strong>{cost.name}</strong>
                  <span>{Number(cost.amount).toFixed(2)} {cost.currency}</span>
                </div>
                <small>Last updated: {new Date(cost.updated_at).toLocaleString()}</small>
                <div className="row">
                  <button type="button" onClick={() => {
                    setEditingCostId(cost.id);
                    setCostForm({ name: cost.name, amount: cost.amount, currency: cost.currency, notes: cost.notes });
                  }}>Edit</button>
                  <button type="button" onClick={() => loadHistory(cost.id)}>View History</button>
                </div>
                {historyByCost[cost.id] && (
                  <ul className="sublist">
                    {historyByCost[cost.id].map((entry) => (
                      <li key={entry.id}>
                        {entry.change_type} • {Number(entry.amount).toFixed(2)} {entry.currency} • {new Date(entry.changed_at).toLocaleString()}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid two-col">
        <div className="panel">
          <h2>{editingGroupId ? 'Edit Group' : 'Create Cost Group'}</h2>
          <form onSubmit={submitGroup} className="form">
            <input placeholder="Group name" value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} required />
            <textarea placeholder="Description" value={groupForm.description} onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} />
            <div className="row">
              <button type="submit">{editingGroupId ? 'Update Group' : 'Create Group'}</button>
              {editingGroupId && <button type="button" onClick={() => { setEditingGroupId(null); setGroupForm(blankGroup); }}>Cancel</button>}
            </div>
          </form>
        </div>

        <div className="panel">
          <h2>Cost Packages (uses latest costs)</h2>
          <ul className="list">
            {groups.map((group) => (
              <li key={group.id}>
                <div className="row between">
                  <strong>{group.name}</strong>
                  <span>Total: {Number(group.total).toFixed(2)}</span>
                </div>
                <small>{group.description}</small>
                <div className="row">
                  <button type="button" onClick={() => {
                    setEditingGroupId(group.id);
                    setGroupForm({ name: group.name, description: group.description });
                  }}>Edit Group</button>
                  <select defaultValue="" onChange={(e) => addItemToGroup(group.id, e.target.value)}>
                    <option value="" disabled>Add cost...</option>
                    {costs.map((cost) => <option key={cost.id} value={cost.id}>{cost.name}</option>)}
                  </select>
                </div>
                <ul className="sublist">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <div className="row between">
                        <select value={item.cost_id} onChange={(e) => updateGroupItem(group.id, item, 'costId', e.target.value)}>
                          {costs.map((cost) => <option key={cost.id} value={cost.id}>{cost.name}</option>)}
                        </select>
                        <input type="number" step="0.01" min="0.01" value={item.quantity} onChange={(e) => updateGroupItem(group.id, item, 'quantity', e.target.value)} />
                        <span>{Number(costLookup[String(item.cost_id)]?.amount || item.amount).toFixed(2)} {item.currency}</span>
                        <button type="button" onClick={() => deleteGroupItem(group.id, item.id)}>Remove</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
