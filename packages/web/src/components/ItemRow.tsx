import { useState } from 'react';
import type { Item } from '../types/lists';
import styles from './ItemRow.module.css';

interface ItemRowProps {
  item: Item;
  onToggle: (id: string, is_completed: boolean) => Promise<void>;
  onUpdate: (id: string, content: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function ItemRow({ item, onToggle, onUpdate, onDelete }: ItemRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(item.content);
  const [showMenu, setShowMenu] = useState(false);

  const handleToggle = async () => {
    await onToggle(item.id, !item.is_completed);
  };

  const handleSaveEdit = async () => {
    if (editContent.trim() && editContent !== item.content) {
      await onUpdate(item.id, editContent.trim());
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      setEditContent(item.content);
      setIsEditing(false);
    }
  };

  return (
    <div className={styles.itemRow}>
      <button
        className={styles.checkbox}
        onClick={handleToggle}
        aria-label={item.is_completed ? 'Mark incomplete' : 'Mark complete'}
      >
        {item.is_completed && <span className={styles.checkmark}>✓</span>}
      </button>

      {isEditing ? (
        <input
          type="text"
          value={editContent}
          onChange={(e) => setEditContent(e.target.value)}
          onBlur={handleSaveEdit}
          onKeyDown={handleKeyDown}
          className={styles.editInput}
          autoFocus
        />
      ) : (
        <span
          className={`${styles.content} ${item.is_completed ? styles.completed : ''}`}
          onClick={() => setIsEditing(true)}
        >
          {item.content}
        </span>
      )}

      <div className={styles.menuContainer}>
        <button
          className={styles.menuButton}
          onClick={() => setShowMenu(!showMenu)}
          aria-label="Item options"
        >
          ⋯
        </button>
        {showMenu && (
          <>
            <div className={styles.menuBackdrop} onClick={() => setShowMenu(false)} />
            <div className={styles.menu}>
              <button
                className={styles.menuItem}
                onClick={() => {
                  setIsEditing(true);
                  setShowMenu(false);
                }}
              >
                Edit
              </button>
              <button
                className={`${styles.menuItem} ${styles.menuItemDanger}`}
                onClick={() => {
                  onDelete(item.id);
                  setShowMenu(false);
                }}
              >
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
