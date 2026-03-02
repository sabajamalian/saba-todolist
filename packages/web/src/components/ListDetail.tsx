import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLists } from '../hooks/useLists';
import { useItems } from '../hooks/useItems';
import ItemRow from './ItemRow';
import ShareDialog from './ShareDialog';
import styles from './ListDetail.module.css';

interface ListDetailProps {
  listId: string;
}

export default function ListDetail({ listId }: ListDetailProps) {
  const { user } = useAuth();
  const { lists, update: updateList, remove: removeList } = useLists();
  const { items, create, update, remove, toggle } = useItems(listId);
  const [newItemContent, setNewItemContent] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [showActions, setShowActions] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);

  const list = lists.find((l) => l.id === listId);
  const isOwner = user?.id === list?.owner_user_id;

  if (!list) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>List not found</div>
      </div>
    );
  }

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemContent.trim()) return;
    try {
      await create({ content: newItemContent.trim() });
      setNewItemContent('');
    } catch (err) {
      console.error('Failed to create item:', err);
    }
  };

  const handleUpdateItem = async (id: string, content: string) => {
    try {
      await update(id, { content });
    } catch (err) {
      console.error('Failed to update item:', err);
    }
  };

  const handleToggleItem = async (id: string, is_completed: boolean) => {
    try {
      await toggle(id, is_completed);
    } catch (err) {
      console.error('Failed to toggle item:', err);
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await remove(id);
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  const handleSaveTitle = async () => {
    if (editTitle.trim() && editTitle !== list.title) {
      try {
        await updateList(list.id, { title: editTitle.trim() });
      } catch (err) {
        console.error('Failed to update list:', err);
      }
    }
    setIsEditingTitle(false);
  };

  const handleDeleteList = async () => {
    if (window.confirm(`Are you sure you want to delete "${list.title}"?`)) {
      try {
        await removeList(list.id);
        window.location.href = '/';
      } catch (err) {
        console.error('Failed to delete list:', err);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveTitle();
    } else if (e.key === 'Escape') {
      setEditTitle(list.title);
      setIsEditingTitle(false);
    }
  };

  return (
    <div className={styles.container}>
      {showShareDialog && (
        <ShareDialog listId={listId} onClose={() => setShowShareDialog(false)} />
      )}
      <div className={styles.header}>
        <div className={styles.titleRow}>
          {isEditingTitle ? (
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={handleKeyDown}
              className={styles.titleInput}
              autoFocus
            />
          ) : (
            <h1
              className={styles.title}
              onClick={() => {
                if (isOwner) {
                  setEditTitle(list.title);
                  setIsEditingTitle(true);
                }
              }}
            >
              {list.title}
            </h1>
          )}
          {isOwner && (
            <div className={styles.headerActions}>
              <button
                className={styles.shareButton}
                onClick={() => setShowShareDialog(true)}
                title="Share list"
              >
                Share
              </button>
              <div className={styles.actionsContainer}>
                <button
                  className={styles.actionsButton}
                  onClick={() => setShowActions(!showActions)}
                  aria-label="List actions"
                >
                  ⋯
                </button>
                {showActions && (
                  <>
                    <div
                      className={styles.actionsBackdrop}
                      onClick={() => setShowActions(false)}
                    />
                    <div className={styles.actionsMenu}>
                      <button
                        className={styles.actionItem}
                        onClick={() => {
                          setEditTitle(list.title);
                          setIsEditingTitle(true);
                          setShowActions(false);
                        }}
                      >
                        Rename
                      </button>
                      <button
                        className={`${styles.actionItem} ${styles.actionItemDanger}`}
                        onClick={() => {
                          handleDeleteList();
                          setShowActions(false);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={styles.items}>
        {items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            onToggle={handleToggleItem}
            onUpdate={handleUpdateItem}
            onDelete={handleDeleteItem}
          />
        ))}
      </div>

      <form onSubmit={handleAddItem} className={styles.addItemForm}>
        <button type="button" className={styles.addButton} disabled>
          +
        </button>
        <input
          type="text"
          value={newItemContent}
          onChange={(e) => setNewItemContent(e.target.value)}
          placeholder="Add a task"
          className={styles.addInput}
        />
      </form>
    </div>
  );
}
