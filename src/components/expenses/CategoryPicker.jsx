import { useState } from 'react'
import { Plus, Check, Loader2 } from 'lucide-react'
import { useCategories, useCreateCategory } from '@/hooks/useExpenses'
import { cn } from '@/lib/utils'

const EMOJI_OPTIONS = ['🍽️','🏨','🚗','⛽','🛍️','🎉','💊','📱','📋','💰','🏷️','🎿','🤿','🏖️','🗺️','🎭','🍺','☕','🚂','✈️','🚢','🏕️','🎪','💈','🧴']
const COLOR_OPTIONS = ['#f97316','#8b5cf6','#3b82f6','#64748b','#ec4899','#f59e0b','#10b981','#06b6d4','#6366f1','#84cc16','#94a3b8','#ef4444']

export function CategoryPicker({ groupId, value, onChange }) {
  const { data: categories = [], isLoading } = useCategories(groupId)
  const { mutateAsync: createCategory } = useCreateCategory(groupId)

  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newIcon, setNewIcon] = useState('🏷️')
  const [newColor, setNewColor] = useState('#94a3b8')
  const [creating, setCreating] = useState(false)

  async function handleCreate() {
    if (!newName.trim()) return
    setCreating(true)
    try {
      const cat = await createCategory({ name: newName, icon: newIcon, color: newColor })
      onChange(cat.id)
      setShowNew(false)
      setNewName('')
      setNewIcon('🏷️')
      setNewColor('#94a3b8')
    } catch {}
    setCreating(false)
  }

  const globalCats = categories.filter((c) => c.group_id === null)
  const customCats = categories.filter((c) => c.group_id !== null)

  if (isLoading) {
    return <div className="skeleton h-10 w-full rounded-btn" />
  }

  return (
    <div className="space-y-2">
      {/* Category grid */}
      <div className="grid grid-cols-4 gap-1.5">
        {globalCats.map((cat) => (
          <CategoryChip
            key={cat.id}
            cat={cat}
            selected={value === cat.id}
            onSelect={() => onChange(cat.id)}
          />
        ))}
      </div>

      {/* Custom categories */}
      {customCats.length > 0 && (
        <div>
          <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 mt-2">
            Custom
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {customCats.map((cat) => (
              <CategoryChip
                key={cat.id}
                cat={cat}
                selected={value === cat.id}
                onSelect={() => onChange(cat.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Add new category */}
      {!showNew ? (
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="flex items-center gap-1.5 text-xs text-brand-500 hover:text-brand-600 font-medium mt-1"
        >
          <Plus size={13} /> Add custom category
        </button>
      ) : (
        <div className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50">
          <p className="text-xs font-medium text-slate-600">New category</p>

          {/* Name input */}
          <input
            type="text"
            placeholder="Category name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="input text-sm py-2"
            autoFocus
            maxLength={30}
          />

          {/* Emoji picker */}
          <div>
            <p className="text-[10px] text-slate-400 mb-1">Icon</p>
            <div className="flex flex-wrap gap-1">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setNewIcon(emoji)}
                  className={cn(
                    'w-7 h-7 text-sm rounded-lg flex items-center justify-center transition-all',
                    newIcon === emoji
                      ? 'bg-brand-100 ring-2 ring-brand-400'
                      : 'hover:bg-slate-200'
                  )}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Color picker */}
          <div>
            <p className="text-[10px] text-slate-400 mb-1">Color</p>
            <div className="flex gap-1.5 flex-wrap">
              {COLOR_OPTIONS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewColor(color)}
                  className={cn(
                    'w-6 h-6 rounded-full transition-all',
                    newColor === color && 'ring-2 ring-offset-1 ring-slate-400'
                  )}
                  style={{ background: color }}
                />
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="btn-secondary text-xs py-1.5 flex-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreate}
              disabled={!newName.trim() || creating}
              className="btn-primary text-xs py-1.5 flex-1"
            >
              {creating ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
              {creating ? 'Creating…' : 'Create'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function CategoryChip({ cat, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex flex-col items-center gap-1 p-2 rounded-xl border text-center transition-all',
        selected
          ? 'border-transparent ring-2 ring-offset-1'
          : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
      )}
      style={selected ? {
        background: cat.color + '18',
        ringColor: cat.color,
        borderColor: cat.color,
        outline: `2px solid ${cat.color}`,
        outlineOffset: '1px',
      } : {}}
    >
      <span className="text-lg leading-none">{cat.icon}</span>
      <span className="text-[10px] text-slate-600 leading-tight line-clamp-1 w-full text-center">
        {cat.name.split(' ')[0]}
      </span>
    </button>
  )
}