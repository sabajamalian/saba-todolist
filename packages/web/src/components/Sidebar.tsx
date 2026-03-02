import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <h1 className={styles.logo}>TodoList</h1>
      </div>

      <nav className={styles.nav}>
        <NavLink
          to="/"
          className={({ isActive }) =>
            `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
          }
        >
          <span className={styles.icon}>📋</span>
          Lists
        </NavLink>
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
