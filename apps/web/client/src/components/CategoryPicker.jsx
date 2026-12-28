import { useEffect, useState } from 'react';
import { api } from '../services/index.js';

/**
 * Cascading category picker: loads the root categories and, when one is chosen,
 * its children (recursively). Returns the id of the deepest category chosen.
 */
export default function CategoryPicker({ value, onChange, required }) {
  // levels: [{ options: [...], selected: '' }, ...]
  const [levels, setLevels] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.rootCategories()
      .then((roots) => setLevels([{ options: roots, selected: '' }]))
      .catch(setError);
  }, []);

  async function choose(levelIndex, id) {
    const trimmed = levels.slice(0, levelIndex + 1).map((l, i) => (i === levelIndex ? { ...l, selected: id } : l));
    if (!id) {
      setLevels(trimmed);
      onChange(levelIndex > 0 ? trimmed[levelIndex - 1].selected : '');
      return;
    }
    onChange(id);
    try {
      const children = await api.childCategories(id);
      setLevels(children.length ? [...trimmed, { options: children, selected: '' }] : trimmed);
    } catch (e) { setError(e); setLevels(trimmed); }
  }

  if (error) return <div className="text-danger small">No se pudieron cargar las categorías.</div>;

  return (
    <div className="d-grid gap-2">
      {levels.map((level, i) => (
        <select key={i} className="form-select" value={level.selected} required={required && i === 0}
          aria-label={i === 0 ? 'Categoría' : `Subcategoría nivel ${i}`}
          onChange={(e) => choose(i, e.target.value)}>
          <option value="">{i === 0 ? 'Selecciona una categoría' : 'Subcategoría (opcional)'}</option>
          {level.options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      ))}
      <input type="hidden" value={value || ''} readOnly />
    </div>
  );
}
