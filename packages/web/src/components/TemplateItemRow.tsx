import { useState } from 'react';
import type { TemplateItem } from '../types/lists';
import styles from './TemplateItemRow.module.css';

interface TemplateItemRowProps {
  item: TemplateItem;
  onUpdate: (id: string, content: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function TemplateItemRow({ item, onUpdate, onDelete }: TemplateItemRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(item.content);
  const [showMenu, setShowMenu] = useState(false);

  const handleSave = async () => {
    if (editContent.trim() && editContent !== item.content) {
      try {
        await onUpdate(item.id, editContent.trim());
      } catch (err) {
        console.error('Failed to update item:', err);
      }
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      setEditContent(item.content);
      setIsEditing(false);
    }
  };

  const handleDelete = async () => {
    try {
      await onDelete(item.id);
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  return (
    <div className={styles.row}>
      <span className={styles.bullet}>•</span>
      {isEditing ? (
        <input
          type="text"
          value={editContent}
          onChange={(e) => setEditContent(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className={styles.input}
          autoFocus
        />
      ) : (
        <span className={styles.content} onClick={() => setIsEditing(true)}>
          {item.content}
        </span>
      )}
      <div className={styles.menuContainer}>
        <button
          className={styles.menuButton}
          onClick={() => setShowMenu(!showMenu)}
          aria-label="Item menu"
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
                  handleDelete();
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
