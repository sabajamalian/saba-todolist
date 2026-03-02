import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTemplates, useTemplateItems } from '../hooks/useTemplates';
import { useLists } from '../hooks/useLists';
import TemplateItemRow from './TemplateItemRow';
import styles from './TemplateDetail.module.css';

interface TemplateDetailProps {
  templateId: string;
}

export default function TemplateDetail({ templateId }: TemplateDetailProps) {
  const { user } = useAuth();
  const { templates, update: updateTemplate, remove: removeTemplate, apply } = useTemplates();
  const { items, create, update, remove } = useTemplateItems(templateId);
  const { lists, refetch: refetchLists } = useLists();
  const [newItemContent, setNewItemContent] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [showActions, setShowActions] = useState(false);
  const [showApplyMenu, setShowApplyMenu] = useState(false);
  const [applyMode, setApplyMode] = useState<'new' | 'existing' | null>(null);
  const [selectedListId, setSelectedListId] = useState('');
  const [newListTitle, setNewListTitle] = useState('');

  const template = templates.find((t) => t.id === templateId);
  const isOwner = user?.id === template?.owner_user_id;

  if (!template) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>Template not found</div>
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

  const handleDeleteItem = async (id: string) => {
    try {
      await remove(id);
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  const handleSaveTitle = async () => {
    if (editTitle.trim() && editTitle !== template.title) {
      try {
        await updateTemplate(template.id, { title: editTitle.trim() });
      } catch (err) {
        console.error('Failed to update template:', err);
      }
    }
    setIsEditingTitle(false);
  };

  const handleDeleteTemplate = async () => {
    if (window.confirm(`Are you sure you want to delete "${template.title}"?`)) {
      try {
        await removeTemplate(template.id);
        window.location.href = '/templates';
      } catch (err) {
        console.error('Failed to delete template:', err);
      }
    }
  };

  const handleApplyTemplate = async () => {
    try {
      if (applyMode === 'new') {
        if (!newListTitle.trim()) return;
        await apply(template.id, {
          target: 'new_list',
          title: newListTitle.trim(),
        });
        setNewListTitle('');
        setShowApplyMenu(false);
        setApplyMode(null);
        await refetchLists();
      } else if (applyMode === 'existing') {
        if (!selectedListId) return;
        await apply(template.id, {
          target: 'existing_list',
          list_id: selectedListId,
        });
        setSelectedListId('');
        setShowApplyMenu(false);
        setApplyMode(null);
      }
    } catch (err) {
      console.error('Failed to apply template:', err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveTitle();
    } else if (e.key === 'Escape') {
      setEditTitle(template.title);
      setIsEditingTitle(false);
    }
  };

  return (
    <div className={styles.container}>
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
                  setEditTitle(template.title);
                  setIsEditingTitle(true);
                }
              }}
            >
              {template.title}
            </h1>
          )}
          <div className={styles.headerActions}>
            <div className={styles.applyContainer}>
              <button
                className={styles.applyButton}
                onClick={() => setShowApplyMenu(!showApplyMenu)}
              >
                Apply Template
              </button>
              {showApplyMenu && (
                <>
                  <div
                    className={styles.applyBackdrop}
                    onClick={() => {
                      setShowApplyMenu(false);
                      setApplyMode(null);
                    }}
                  />
                  <div className={styles.applyMenu}>
                    {!applyMode ? (
                      <>
                        <button
                          className={styles.applyMenuItem}
                          onClick={() => setApplyMode('new')}
                        >
                          Create new list
                        </button>
                        <button
                          className={styles.applyMenuItem}
                          onClick={() => setApplyMode('existing')}
                        >
                          Add to existing list
                        </button>
                      </>
                    ) : applyMode === 'new' ? (
                      <div className={styles.applyForm}>
                        <input
                          type="text"
                          value={newListTitle}
                          onChange={(e) => setNewListTitle(e.target.value)}
                          placeholder="New list name"
                          className={styles.applyInput}
                          autoFocus
                        />
                        <button
                          onClick={handleApplyTemplate}
                          className={styles.applySubmit}
                          disabled={!newListTitle.trim()}
                        >
                          Create
                        </button>
                      </div>
                    ) : (
                      <div className={styles.applyForm}>
                        <select
                          value={selectedListId}
                          onChange={(e) => setSelectedListId(e.target.value)}
                          className={styles.applySelect}
                          autoFocus
                        >
                          <option value="">Select a list...</option>
                          {lists.map((list) => (
                            <option key={list.id} value={list.id}>
                              {list.title}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={handleApplyTemplate}
                          className={styles.applySubmit}
                          disabled={!selectedListId}
                        >
                          Add Items
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            {isOwner && (
              <div className={styles.actionsContainer}>
                <button
                  className={styles.actionsButton}
                  onClick={() => setShowActions(!showActions)}
                  aria-label="Template actions"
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
                          setEditTitle(template.title);
                          setIsEditingTitle(true);
                          setShowActions(false);
                        }}
                      >
                        Rename
                      </button>
                      <button
                        className={`${styles.actionItem} ${styles.actionItemDanger}`}
                        onClick={() => {
                          handleDeleteTemplate();
                          setShowActions(false);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={styles.items}>
        {items.map((item) => (
          <TemplateItemRow
            key={item.id}
            item={item}
            onUpdate={handleUpdateItem}
            onDelete={handleDeleteItem}
          />
        ))}
      </div>

      <form onSubmit={handleAddItem} className={styles.addItemForm}>
        <span className={styles.addBullet}>+</span>
        <input
          type="text"
          value={newItemContent}
          onChange={(e) => setNewItemContent(e.target.value)}
          placeholder="Add an item"
          className={styles.addInput}
        />
      </form>
    </div>
  );
}
