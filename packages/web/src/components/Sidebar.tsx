import { useState } from 'react';
import { NavLink, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLists } from '../hooks/useLists';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { lists, loading, create } = useLists();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isCreating, setIsCreating] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');

  const selectedListId = searchParams.get('list');

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    try {
      const newList = await create({ title: newListTitle.trim() });
      setNewListTitle('');
      setIsCreating(false);
      setSearchParams({ list: newList.id });
    } catch (err) {
      console.error('Failed to create list:', err);
    }
  };

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <h1 className={styles.logo}>TodoList</h1>
      </div>

      <nav className={styles.nav}>
        <NavLink
          to="/templates"
          className={({ isActive }) =>
            `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
          }
        >
          <span className={styles.icon}>📄</span>
          Templates
        </NavLink>
      </nav>

      <div className={styles.listsSection}>
        <div className={styles.listsHeader}>
          <h2 className={styles.listsTitle}>My Lists</h2>
          <button
            className={styles.newListButton}
            onClick={() => setIsCreating(true)}
            title="New List"
          >
            +
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreateList} className={styles.createForm}>
            <input
              type="text"
              value={newListTitle}
              onChange={(e) => setNewListTitle(e.target.value)}
              placeholder="List name"
              className={styles.createInput}
              autoFocus
              onBlur={() => {
                if (!newListTitle.trim()) setIsCreating(false);
              }}
            />
          </form>
        )}

        {loading && !lists.length ? (
          <div className={styles.loadingText}>Loading...</div>
        ) : (
          <div className={styles.listsList}>
            {lists.map((list) => (
              <button
                key={list.id}
                onClick={() => setSearchParams({ list: list.id })}
                className={`${styles.listItem} ${
                  selectedListId === list.id ? styles.listItemActive : ''
                }`}
              >
                <span className={styles.listIcon}>📋</span>
                <span className={styles.listTitle}>{list.title}</span>
                {list.is_shared && <span className={styles.sharedBadge}>👥</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {user && (
        <div className={styles.userSection}>
          <div className={styles.userInfo}>
            {user.avatar_url && (
              <img
                src={user.avatar_url}
                alt={user.name}
                className={styles.avatar}
              />
            )}
            <div className={styles.userDetails}>
              <div className={styles.userName}>{user.name}</div>
              <div className={styles.userEmail}>{user.email}</div>
            </div>
          </div>
          <button onClick={logout} className={styles.logoutButton}>
            Sign out
          </button>
        </div>
      )}
    </aside>
  );
}
