import React, { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import './App.css';

const CATALOG = [
  { name: 'Coffee Mug', weight: 0.5, price: 12.0 },
  { name: 'Desk Lamp', weight: 1.2, price: 35.0 },
  { name: 'Notebook', weight: 0.3, price: 5.5 },
  { name: 'Premium Pen', weight: 0.1, price: 19.99 }
];

function BoxCard({ box, activeDropdown, onToggleDropdown, onDelete, onAddItem, onRemoveItem }) {
  async function handleAdd(product) {
    await onAddItem(box.id, product);
  }

  return (
    <div className="box-card" data-testid={`box-${box.id}`}>
      <div className="header-row">
        <h2>{box.name}</h2>
        <div>
          <span data-testid={`weight-${box.id}`} style={{ marginRight: '20px' }}>
            Weight: {box.currentWeight.toFixed(2)} / {box.weightLimit.toFixed(2)} kg
          </span>
          <span data-testid={`value-${box.id}`} style={{ marginRight: '20px' }}>
            Value: ${box.totalValue.toFixed(2)}
          </span>
          <button className="btn-danger" onClick={() => onDelete(box.id)} data-testid={`del-box-${box.id}`}>
            Delete Box
          </button>
        </div>
      </div>

      <div style={{ marginBottom: '15px' }}>
        {box.items.map((item) => (
          <div key={item.id} className="item-tag" data-testid={`item-${item.id}`}>
            <span>
              {item.name} ({item.weight}kg, ${item.price.toFixed(2)})
            </span>
            <button className="btn-small btn-danger" onClick={() => onRemoveItem(box.id, item.id)}>
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="dropdown-container">
        <button onClick={() => onToggleDropdown(box.id)} data-testid={`toggle-dd-${box.id}`}>
          Add Item...
        </button>

        {activeDropdown === box.id && (
          <div className="dropdown-menu" data-testid={`dd-menu-${box.id}`}>
            {CATALOG.map((prod) => (
              <div key={prod.name} className="product-row">
                <span>
                  {prod.name} ({prod.weight}kg)
                </span>
                <button
                  className="btn-small"
                  onClick={() => handleAdd(prod)}
                  data-testid={`add-${box.id}-${prod.name.replace(' ', '')}`}
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [boxes, setBoxes] = useState([]);
  const [newBoxName, setNewBoxName] = useState('');
  const [newWeightLimit, setNewWeightLimit] = useState('');
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [error, setError] = useState('');

  const fetchBoxes = useCallback(async () => {
    setBoxes(await api.getBoxes());
  }, []);

  useEffect(() => {
    fetchBoxes().catch((e) => setError(e.message));
  }, [fetchBoxes]);

  async function handleCreateBox(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createBox(newBoxName, newWeightLimit);
      setNewBoxName('');
      setNewWeightLimit('');
      await fetchBoxes();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteBox(id) {
    setError('');
    try {
      await api.deleteBox(id);
      await fetchBoxes();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddItem(boxId, product) {
    setError('');
    try {
      await api.addItem(boxId, product);
      setActiveDropdown(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemoveItem(boxId, itemId) {
    setError('');
    try {
      await api.removeItem(boxId, itemId);
      await fetchBoxes();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <h1>Packerr Fulfillment</h1>

      {error && (
        <div className="banner banner--error" data-testid="error-banner">
          {error}
        </div>
      )}

      <form className="form-card" onSubmit={handleCreateBox}>
        <input
          value={newBoxName}
          onChange={(e) => setNewBoxName(e.target.value)}
          placeholder="Box Name"
          required
          style={{ marginRight: '10px', padding: '8px' }}
        />
        <input
          value={newWeightLimit}
          onChange={(e) => setNewWeightLimit(e.target.value)}
          type="number"
          step="0.1"
          placeholder="Max Weight (kg)"
          required
          style={{ marginRight: '10px', padding: '8px' }}
        />
        <button type="submit" data-testid="create-box-btn">
          Create Box
        </button>
      </form>

      {boxes.map((box) => (
        <BoxCard
          key={box.id}
          box={box}
          activeDropdown={activeDropdown}
          onToggleDropdown={(id) => setActiveDropdown(activeDropdown === id ? null : id)}
          onDelete={handleDeleteBox}
          onAddItem={handleAddItem}
          onRemoveItem={handleRemoveItem}
        />
      ))}
    </div>
  );
}
